/**
 * [State Pattern - Concrete State: Host Mode]
 * Handles incoming chat messages in your own channel (#chillyard01).
 * Features:
 *  - Auto-greets first-time chatters in the session & initializes their ChillyChips
 *  - Checks if regular chat messages solve an active Word Scramble event
 *  - Dispatches full Host Mode command suite (Arcade, Fun, Soundboard, Admin)
 */
class HostMode {
  /**
   * @param {object} deps
   * @param {import('../core/CommandRegistry')} deps.registry
   * @param {import('../repositories/PlayerRepository')} deps.playerRepo
   * @param {import('../games/ChatEventManager')} deps.eventManager
   * @param {object} deps.botState
   */
  constructor({ registry, playerRepo, eventManager, botState }) {
    this.modeName = 'HOST';
    this.registry = registry;
    this.playerRepo = playerRepo;
    this.eventManager = eventManager;
    this.botState = botState;
    this.seenUsers = new Set();
  }

  /**
   * Handles a chat message in Host Mode.
   * @param {object} params
   * @param {string} params.channel
   * @param {object} params.user
   * @param {string} params.message
   * @param {function(string): void} params.say
   */
  async handleMessage({ channel, user, message, say }) {
    const username = user.username.toLowerCase();

    // 1. Track unique active chatters & send welcome if enabled
    if (!this.seenUsers.has(username)) {
      this.seenUsers.add(username);
      await this.playerRepo.ensurePlayer(username, channel);
      if (this.playerRepo.apiClient) {
        this.playerRepo.apiClient.queueSessionSync({
          roomCode: this.botState.adjustableCode,
          flips: this.botState.flips,
          activeChatters: Array.from(this.seenUsers),
        });
      }
      if (this.botState.welcome && this.botState.useMessage) {
        say(`*** WELCOME IN ${user.username} ***`);
      }
    }

    // 2. Check if the message solves an active Word Scramble mini-game
    const scrambleWinMsg = await this.eventManager.checkScrambleGuess(user.username, message);
    if (scrambleWinMsg && this.botState.useMessage) {
      say(scrambleWinMsg);
    }

    // 3. Parse command tokens and dispatch through CommandRegistry
    const tokens = message.trim().split(/\s+/);
    const commandName = tokens[0].toLowerCase();
    const args = tokens.slice(1);

    const reply = await this.registry.dispatch({
      mode: this.modeName,
      channel,
      user,
      message,
      commandName,
      args,
      say,
      botState: this.botState,
    });

    if (reply && this.botState.useMessage) {
      say(reply);
    }

    // If room code or flips changed, sync session state to website
    if (['!setcode', '!fliptable'].includes(commandName) && this.playerRepo.apiClient) {
      this.playerRepo.apiClient.queueSessionSync({
        roomCode: this.botState.adjustableCode,
        flips: this.botState.flips,
        activeChatters: Array.from(this.seenUsers),
      });
    }
  }
}

module.exports = HostMode;
