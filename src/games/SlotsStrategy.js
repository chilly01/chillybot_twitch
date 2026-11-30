const _ = require('lodash');

/**
 * [Strategy Pattern - Concrete Strategy]
 * Encapsulates the 3-reel Twitch emote Slot Machine algorithm.
 * Completely decoupled from MySQL and Twitch chat.
 */
class SlotsStrategy {
  constructor() {
    this.name = 'slots';
    this.defaultBet = 100;
    this.symbols = ['CurseLit', '<3', 'Kappa', 'PogChamp'];
  }

  /**
   * Executes a single spin of the slot machine.
   * @param {number} bet - Wagered amount
   * @returns {{ netChange: number, won: boolean, display: string }}
   */
  play(bet) {
    // Classic 8-outcome reel table inspired by original pointManager.js,
    // upgraded with jackpot and 3-of-a-kind payouts
    const roll = _.random(7);
    let reels = '';
    let multiplier = -1; // Default loss (-1x bet)

    switch (roll) {
      case 0:
        reels = '[ CurseLit | CurseLit | CurseLit ]';
        multiplier = 4;
        break;
      case 1:
        reels = '[ <3 | <3 | <3 ]';
        multiplier = 4;
        break;
      case 2:
        reels = '[ CurseLit | <3 | <3 ]';
        break;
      case 3:
        reels = '[ CurseLit | CurseLit | <3 ]';
        break;
      case 4:
        reels = '[ <3 | CurseLit | CurseLit ]';
        break;
      case 5:
        reels = '[ <3 | <3 | CurseLit ]';
        break;
      case 6:
        reels = '[ <3 | CurseLit | <3 ]';
        break;
      default:
        reels = '[ CurseLit | <3 | CurseLit ]';
        break;
    }

    const won = multiplier > 0;
    const netChange = bet * multiplier;

    return {
      won,
      netChange,
      display: reels,
    };
  }
}

module.exports = SlotsStrategy;
