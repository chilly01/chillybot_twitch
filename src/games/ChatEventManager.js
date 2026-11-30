const EventEmitter = require('events');
const _ = require('lodash');

/**
 * [Observer + State Pattern for Interactive Chat Events]
 * Runs interactive chat-wide mini-games in Host Mode:
 *  1. Word Scrambler ("Chilly Scramble"): Unscrambles a Twitch/gaming word for a chip bounty!
 *  2. Boss Heist ("Ice Dragon Raid"): Chatters team up with `!join [bet]` during a countdown window!
 */
class ChatEventManager extends EventEmitter {
  /**
   * @param {import('../repositories/PlayerRepository')} playerRepo
   */
  constructor(playerRepo) {
    super();
    this.playerRepo = playerRepo;

    // Active scramble state
    this.activeScramble = null;

    // Active Co-op Boss Heist state
    this.activeHeist = null;

    this.wordBank = [
      { word: 'MARBLES', hint: 'Roll down the track!' },
      { word: 'CHILLYBOT', hint: 'Your favorite robot companion' },
      { word: 'PLINKO', hint: 'Drop it down the pegs' },
      { word: 'TWITCH', hint: 'Where we are streaming right now' },
      { word: 'JACKPOT', hint: 'Big slot machine win' },
      { word: 'FERENGI', hint: 'Authors of the Rules of Acquisition' },
      { word: 'HOMER', hint: 'Dohhhhh!!' },
      { word: 'LEADERBOARD', hint: 'Top 5 Tilt survivors' },
    ];
  }

  /**
   * Starts a Word Scramble challenge in the host channel.
   * @param {string} channel
   * @param {number} reward
   * @returns {string} Announcement message
   */
  startScramble(channel, reward = 500) {
    if (this.activeScramble) {
      return `A Word Scramble is already active! Unscramble "${this.activeScramble.scrambled}" (Hint: ${this.activeScramble.hint}) for ${this.activeScramble.reward} ChillyChips!`;
    }

    const pick = _.sample(this.wordBank);
    let scrambled = _.shuffle(pick.word.split('')).join('');
    if (scrambled === pick.word) {
      scrambled = pick.word.split('').reverse().join('');
    }

    this.activeScramble = {
      channel,
      answer: pick.word,
      scrambled,
      hint: pick.hint,
      reward,
    };

    return `[CHILLY SCRAMBLE] First person to type the unscrambled word in chat wins ${reward} ChillyChips! Word: [ ${scrambled} ] (Hint: ${pick.hint})`;
  }

  /**
   * Inspects every incoming Host Mode chat message to see if someone solved the active scramble.
   * @param {string} username
   * @param {string} messageText
   * @returns {Promise<string|null>} Winner announcement if solved, otherwise null
   */
  async checkScrambleGuess(username, messageText) {
    if (!this.activeScramble) return null;

    const cleanGuess = _.trim(messageText).toUpperCase();
    if (cleanGuess === this.activeScramble.answer) {
      const { answer, reward } = this.activeScramble;
      this.activeScramble = null;
      const newBalance = await this.playerRepo.updateBalance(username, reward);
      return `[WINNER!] @${username} unscrambled "${answer}" and won ${reward} ChillyChips! (Balance: ${newBalance} ChillyChips)`;
    }

    return null;
  }

  /**
   * Starts or joins a multi-player Co-op Boss Heist ("Chilly Heist").
   * @param {string} channel
   * @param {string} username
   * @param {string} [betArg]
   * @param {function(string): void} sayCallback - Callback to announce heist outcome when timer finishes
   * @returns {Promise<string>} Immediate response message
   */
  async joinOrStartHeist(channel, username, betArg, sayCallback) {
    const balance = await this.playerRepo.getBalance(username);
    const bet = betArg ? parseInt(betArg, 10) : 200;

    if (isNaN(bet) || bet <= 0) {
      return `@${username}, enter a valid chip amount to join the heist (e.g., !heist 200).`;
    }
    if (bet > balance) {
      return `@${username}, you only have ${balance} ChillyChips!`;
    }

    const isNewHeist = !this.activeHeist;
    if (isNewHeist) {
      this.activeHeist = {
        channel,
        participants: new Map(),
        timer: setTimeout(async () => {
          const outcomeMsg = await this._resolveHeist();
          if (outcomeMsg && sayCallback) {
            sayCallback(outcomeMsg);
          }
        }, 30000), // 30-second recruitment window
      };
    }

    if (this.activeHeist.participants.has(username.toLowerCase())) {
      return `@${username}, you are already in the heist crew!`;
    }

    // Deduct entry wager up front
    await this.playerRepo.updateBalance(username, -bet);
    this.activeHeist.participants.set(username.toLowerCase(), { username, bet });

    if (isNewHeist) {
      return `[CHILLY HEIST STARTED!] @${username} started a vault heist with ${bet} ChillyChips! Type "!heist [amount]" in the next 30 seconds to join the crew!`;
    }
    return `@${username} joined the heist crew with ${bet} ChillyChips! (${this.activeHeist.participants.size} raiders ready)`;
  }

  async _resolveHeist() {
    if (!this.activeHeist) return null;
    const crew = Array.from(this.activeHeist.participants.values());
    this.activeHeist = null;

    if (crew.length === 0) return null;

    // Base 55% win chance + 5% per extra crew member (capped at 80%)
    const winChance = Math.min(80, 50 + crew.length * 5);
    const roll = _.random(1, 100);
    const success = roll <= winChance;

    if (!success) {
      return `[HEIST FAILED!] The Chilly Vault defenses froze the crew (${crew.map((c) => c.username).join(', ')})! Everyone lost their wager.`;
    }

    const winnersSummary = [];
    for (const member of crew) {
      const payout = member.bet * 2; // 2x return (net +1x profit)
      await this.playerRepo.updateBalance(member.username, payout);
      winnersSummary.push(`${member.username} (+${member.bet})`);
    }

    return `[HEIST SUCCESS!] The crew cracked the Chilly Vault! Payouts: ${winnersSummary.join(', ')} ChillyChips!`;
  }
}

module.exports = ChatEventManager;
