const tmi = require('tmi.js');
const SoundAdapter = require('./SoundAdapter');
const CommandRegistry = require('./CommandRegistry');
const PlayerRepository = require('../repositories/PlayerRepository');
const ChHubApiClient = require('../services/ChHubApiClient');
const ArcadeService = require('../games/ArcadeService');
const SlotsStrategy = require('../games/SlotsStrategy');
const CoinFlipStrategy = require('../games/CoinFlipStrategy');
const ChatEventManager = require('../games/ChatEventManager');
const HostMode = require('../modes/HostMode');
const ShadowMode = require('../modes/ShadowMode');

const registerShadowCommands = require('../commands/shadowCommands');
const registerFunCommands = require('../commands/funCommands');
const registerArcadeCommands = require('../commands/arcadeCommands');
const registerAdminCommands = require('../commands/adminCommands');

/**
 * [Facade + State Context]
 * Coordinates the Twitch connection, Dependency Injection container,
 * Middleware Pipeline, Outbound Website API Sync, and automatic per-channel State routing
 * (Host Mode in #chillyard01 vs Shadow Mode in other streams).
 */
class BotEngine {
  /**
   * @param {object} config
   * @param {object} config.twitchSettings - From settings/t-settings.json
   * @param {object} [config.mysqlSettings] - From settings/mysql.json
   * @param {object} [config.webApiSettings] - Optional { apiBaseUrl, apiToken, enabled } for ch-hub sync
   * @param {string[]} [config.shadowChannels] - Additional channels to shadow (e.g. ['dewinblack'])
   * @param {boolean} [config.enableSound] - True to play MP3s
   */
  constructor({
    twitchSettings,
    mysqlSettings = null,
    webApiSettings = null,
    shadowChannels = ['dewinblack'],
    enableSound = true,
  }) {
    this.hostChannelName = twitchSettings.channel.replace('#', '').toLowerCase();
    this.broadcasterUsername = this.hostChannelName;

    // Shared mutable bot state
    this.botState = {
      flips: 0,
      adjustableCode: 'XXXX',
      useMessage: true,
      welcome: true,
    };

    // 1. Initialize Adapters, Outbound Website Client, & Player Repository (Dependency Injection)
    this.soundAdapter = new SoundAdapter(undefined, enableSound);
    this.apiClient = new ChHubApiClient(
      webApiSettings || {
        apiBaseUrl: twitchSettings.apiBaseUrl || 'http://localhost/api',
        apiToken: twitchSettings.apiToken || '',
        enabled: Boolean(twitchSettings.apiBaseUrl || twitchSettings.apiToken),
      }
    );
    this.playerRepo = new PlayerRepository(mysqlSettings, 1000, this.apiClient);

    // 2. Initialize Arcade & Register Wager Game Strategies
    this.arcadeService = new ArcadeService(this.playerRepo);
    this.arcadeService.registerGame('slots', new SlotsStrategy());
    this.arcadeService.registerGame('coinflip', new CoinFlipStrategy());

    // 3. Initialize Interactive Chat Event Manager
    this.eventManager = new ChatEventManager(this.playerRepo);

    // 4. Initialize Command Registry & Middleware Pipeline
    this.registry = new CommandRegistry();
    this._setupMiddlewares();
    this._registerAllCommands();

    // 5. Initialize Channel Modes (State Pattern)
    this.hostMode = new HostMode({
      registry: this.registry,
      playerRepo: this.playerRepo,
      eventManager: this.eventManager,
      botState: this.botState,
    });

    this.shadowMode = new ShadowMode({
      registry: this.registry,
      botState: this.botState,
    });

    // Build channel list for tmi.js
    const allChannels = Array.from(new Set([this.hostChannelName, ...shadowChannels.map((c) => c.replace('#', ''))]));
    this.tmiOptions = {
      options: { debug: true },
      connection: { reconnect: true, secure: true },
      identity: {
        username: twitchSettings.username,
        password: twitchSettings.password,
      },
      channels: allChannels,
    };

    this.client = null;
  }

  /**
   * [Chain of Responsibility Pattern]
   * Configures the middleware pipeline that inspects every command invocation.
   */
  _setupMiddlewares() {
    // Middleware 1: Mode Guard (Ensures command is allowed in current channel mode)
    this.registry.use(async (ctx, next) => {
      if (!ctx.command.modes.includes(ctx.mode)) {
        return null;
      }
      return next();
    });

    // Middleware 2: Shadow Mode Safety Guard
    // When shadowing other streamers' channels, ONLY chillyard01 (or explicit allowedUsers like rngenccombo)
    // can trigger ChillyBot commands so random viewers in other streams can't spam your bot.
    this.registry.use(async (ctx, next) => {
      const sender = ctx.user.username.toLowerCase();
      if (ctx.mode === 'SHADOW') {
        const allowed = ctx.command.allowedUsers || [this.broadcasterUsername];
        if (!allowed.includes(sender)) {
          return null;
        }
      }
      return next();
    });

    // Middleware 3: Broadcaster / Admin Guard
    this.registry.use(async (ctx, next) => {
      const sender = ctx.user.username.toLowerCase();
      if (ctx.command.adminOnly && sender !== this.broadcasterUsername) {
        return null;
      }
      if (ctx.command.allowedUsers && !ctx.command.allowedUsers.includes(sender)) {
        return null;
      }
      return next();
    });
  }

  _registerAllCommands() {
    registerShadowCommands(this.registry, this.soundAdapter);
    registerFunCommands(this.registry, this.soundAdapter);
    registerArcadeCommands(this.registry, {
      playerRepo: this.playerRepo,
      arcadeService: this.arcadeService,
      eventManager: this.eventManager,
    });
    registerAdminCommands(this.registry);
  }

  /**
   * Selects the active Mode State based on the target channel.
   * @param {string} targetChannel
   * @returns {HostMode|ShadowMode}
   */
  getModeForChannel(targetChannel) {
    const normalized = targetChannel.replace('#', '').toLowerCase();
    return normalized === this.hostChannelName ? this.hostMode : this.shadowMode;
  }

  /**
   * Processes an incoming message (usable by both tmi.js and offline tests).
   * @param {string} targetChannel
   * @param {object} user
   * @param {string} message
   * @param {boolean} self
   * @param {function(string): void} [customSay]
   */
  async handleIncomingMessage(targetChannel, user, message, self = false, customSay = null) {
    if (self || !user || !user.username) return;

    const modeHandler = this.getModeForChannel(targetChannel);
    const sayFn =
      customSay ||
      ((replyText) => {
        if (this.client) {
          this.client.say(targetChannel, replyText);
        }
      });

    await modeHandler.handleMessage({
      channel: targetChannel,
      user,
      message,
      say: sayFn,
    });
  }

  /**
   * Connects to Twitch IRC via tmi.js and begins listening.
   */
  async start() {
    this.client = new tmi.Client(this.tmiOptions);

    this.client.on('connected', () => {
      console.log(`[BotEngine] Connected! Host Channel: #${this.hostChannelName} (HOST Mode)`);
      if (this.botState.welcome && this.botState.useMessage) {
        this.client.say(this.hostChannelName, 'Have no fear the ChillyBot is HERE!!!');
      }
    });

    this.client.on('message', (targetChannel, user, message, self) => {
      this.handleIncomingMessage(targetChannel, user, message, self).catch((err) => {
        console.error('[BotEngine] Error handling message:', err);
      });
    });

    await this.client.connect();
  }
}

module.exports = BotEngine;
