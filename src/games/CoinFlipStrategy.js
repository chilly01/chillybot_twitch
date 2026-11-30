const _ = require('lodash');

/**
 * [Strategy Pattern - Concrete Strategy]
 * Encapsulates a 50/50 double-or-nothing coin flip wager.
 */
class CoinFlipStrategy {
  constructor() {
    this.name = 'coinflip';
    this.defaultBet = 100;
  }

  /**
   * Executes a coin flip wager.
   * @param {number} bet - Wagered amount
   * @returns {{ netChange: number, won: boolean, display: string }}
   */
  play(bet) {
    const isHeads = _.random(1) === 0;
    const won = isHeads;
    const side = isHeads ? 'HEADS' : 'TAILS';
    const netChange = won ? bet : -bet;

    return {
      won,
      netChange,
      display: `[Coin landed on ${side}]`,
    };
  }
}

module.exports = CoinFlipStrategy;
