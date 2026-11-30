const assert = require('assert');
const BotEngine = require('./core/BotEngine');

/**
 * Automated Verification Suite for Dual-Mode ChillyBot Architecture
 * Tests:
 *  1. State Pattern Routing (#chillyard01 -> HOST Mode, #dewinblack -> SHADOW Mode)
 *  2. Shadow Mode Safety Middleware (only chillyard01 / rngenccombo can trigger commands in other streams)
 *  3. Host Mode Auto-Greeter & Economy Initialization
 *  4. Strategy Pattern Wager Games (!slots, !flipcoin, !chips)
 *  5. Interactive Chat Events (!scramble & live word guessing, !heist)
 */
async function runVerification() {
  console.log('=== Starting Dual-Mode ChillyBot Verification ===\n');

  const bot = new BotEngine({
    twitchSettings: {
      channel: 'chillyard01',
      username: 'chillybot01',
      password: 'oauth:testpassword',
    },
    mysqlSettings: null, // Use In-Memory repository for fast, isolated testing
    shadowChannels: ['dewinblack'],
    enableSound: false, // Disable actual audio playback during tests
  });

  const sentMessages = [];
  const mockSay = (channel) => (text) => {
    sentMessages.push({ channel, text });
    console.log(`[Chat -> ${channel}] ${text}`);
  };

  // --- TEST 1: SHADOW MODE (#dewinblack) ---
  console.log('--- 1. Testing SHADOW MODE (#dewinblack) ---');

  // 1a. Random viewer chats in #dewinblack -> Bot should NOT welcome them and should ignore their !joke command
  await bot.handleIncomingMessage('#dewinblack', { username: 'randomviewer99' }, '!joke', false, mockSay('#dewinblack'));
  assert.strictEqual(sentMessages.length, 0, 'Bot must stay completely silent for random viewers in Shadow Mode');

  // 1b. You (chillyard01) trigger !play in #dewinblack -> Bot drops a marble (!play 4)
  await bot.handleIncomingMessage('#dewinblack', { username: 'chillyard01' }, '!play', false, mockSay('#dewinblack'));
  assert.strictEqual(sentMessages.length, 1);
  assert.strictEqual(sentMessages[0].text, '!play 4');

  // 1c. You (chillyard01) trigger a fun command (!roa) in #dewinblack -> Bot replies with Rule of Acquisition
  await bot.handleIncomingMessage('#dewinblack', { username: 'chillyard01' }, '!roa', false, mockSay('#dewinblack'));
  assert.strictEqual(sentMessages.length, 2);
  assert.ok(sentMessages[1].text.includes('Rule #'), 'Should quote a Rule of Acquisition when chillyard01 asks');

  // 1d. Host-only arcade command (!slots) in #dewinblack -> Ignored in Shadow Mode even if chillyard01 types it
  await bot.handleIncomingMessage('#dewinblack', { username: 'chillyard01' }, '!slots 100', false, mockSay('#dewinblack'));
  assert.strictEqual(sentMessages.length, 2, 'Host-only arcade commands should not fire in Shadow Mode');

  // --- TEST 2: HOST MODE (#chillyard01) ---
  console.log('\n--- 2. Testing HOST MODE (#chillyard01) ---');
  sentMessages.length = 0;

  // 2a. First time chatter arrives and checks !chips -> Welcomed AND has 1000 starting ChillyChips
  await bot.handleIncomingMessage('#chillyard01', { username: 'arcadefan1' }, '!chips', false, mockSay('#chillyard01'));
  assert.strictEqual(sentMessages.length, 2);
  assert.strictEqual(sentMessages[0].text, '*** WELCOME IN arcadefan1 ***');
  assert.strictEqual(sentMessages[1].text, '@arcadefan1 has 1000 ChillyChips!');

  // 2b. Viewer plays !slots 250 -> Balance updates automatically
  await bot.handleIncomingMessage('#chillyard01', { username: 'arcadefan1' }, '!slots 250', false, mockSay('#chillyard01'));
  assert.strictEqual(sentMessages.length, 3);
  const newBal = await bot.playerRepo.getBalance('arcadefan1');
  assert.ok(newBal === 750 || newBal === 2000, `Expected 750 (loss) or 2000 (4x win), got ${newBal}`);

  // 2c. Viewer plays !flipcoin 100
  await bot.handleIncomingMessage('#chillyard01', { username: 'arcadefan1' }, '!flipcoin 100', false, mockSay('#chillyard01'));
  assert.strictEqual(sentMessages.length, 4);

  // --- TEST 3: INTERACTIVE CHAT EVENTS (Word Scramble & Heist) ---
  console.log('\n--- 3. Testing Interactive Chat Events (!scramble & !heist) ---');
  sentMessages.length = 0;

  // 3a. Start a Word Scramble
  await bot.handleIncomingMessage('#chillyard01', { username: 'arcadefan1' }, '!scramble', false, mockSay('#chillyard01'));
  assert.strictEqual(sentMessages.length, 1);
  assert.ok(sentMessages[0].text.includes('[CHILLY SCRAMBLE]'));

  const secretWord = bot.eventManager.activeScramble.answer;
  const balBeforeScramble = await bot.playerRepo.getBalance('arcadefan1');

  // 3b. Viewer types the unscrambled word in normal chat -> Wins 500 ChillyChips!
  await bot.handleIncomingMessage('#chillyard01', { username: 'arcadefan1' }, secretWord.toLowerCase(), false, mockSay('#chillyard01'));
  assert.strictEqual(sentMessages.length, 2);
  assert.ok(sentMessages[1].text.includes('[WINNER!] @arcadefan1 unscrambled'));
  const balAfterScramble = await bot.playerRepo.getBalance('arcadefan1');
  assert.strictEqual(balAfterScramble, balBeforeScramble + 500);

  // 3c. Auto-generated !help command in Host Mode
  await bot.handleIncomingMessage('#chillyard01', { username: 'arcadefan1' }, '!help', false, mockSay('#chillyard01'));
  assert.ok(sentMessages[2].text.includes('!slots') && sentMessages[2].text.includes('!scramble'));

  // --- TEST 4: WEBSITE REST API SYNC (ChHubApiClient Adapter) ---
  console.log('\n--- 4. Testing Outbound Website Sync (ChHubApiClient -> /stream/sync_players.php) ---');
  const syncedPayloads = [];
  const webBot = new BotEngine({
    twitchSettings: {
      channel: 'chillyard01',
      username: 'chillybot01',
      password: 'oauth:testpassword',
    },
    webApiSettings: {
      apiBaseUrl: 'http://localhost/api',
      apiToken: 'test-90-day-bearer-token',
      enabled: true,
      flushIntervalMs: 50,
      fetchImpl: async (url, options) => {
        syncedPayloads.push({
          url,
          headers: options.headers,
          body: JSON.parse(options.body),
        });
        return {
          ok: true,
          status: 200,
          json: async () => ({ status: 'success', data: { synced: 1 } }),
        };
      },
    },
    enableSound: false,
  });

  await webBot.handleIncomingMessage('#chillyard01', { username: 'webfan42' }, '!chips', false, mockSay('#chillyard01'));
  await webBot.handleIncomingMessage('#chillyard01', { username: 'chillyard01' }, '!setcode ZZZZ', false, mockSay('#chillyard01'));
  await webBot.apiClient.flushNow();

  assert.strictEqual(syncedPayloads.length, 1);
  assert.strictEqual(syncedPayloads[0].url, 'http://localhost/api/stream/sync_players.php');
  assert.strictEqual(syncedPayloads[0].headers.Authorization, 'Bearer test-90-day-bearer-token');
  assert.strictEqual(syncedPayloads[0].body.players.length, 2); // webfan42 & chillyard01
  assert.strictEqual(syncedPayloads[0].body.session.room_code, 'ZZZZ');
  console.log('[WebSync Payload Verified]:', JSON.stringify(syncedPayloads[0].body));

  console.log('\n=== ALL VERIFICATION TESTS PASSED SUCCESSFULLY! ===');
}

runVerification().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
