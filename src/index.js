const BotEngine = require('./core/BotEngine');
const twitchSettings = require('../settings/t-settings.json');

let mysqlSettings = null;
try {
  mysqlSettings = require('../settings/mysql.json');
} catch (err) {
  console.warn('[Bootstrap] No settings/mysql.json found, starting with In-Memory economy repository.');
}

// Create and start the Dual-Mode ChillyBot Engine
const bot = new BotEngine({
  twitchSettings,
  mysqlSettings,
  shadowChannels: ['dewinblack'],
  enableSound: true,
});

bot.start().catch((err) => {
  console.error('[Bootstrap] Failed to start ChillyBot:', err);
});
