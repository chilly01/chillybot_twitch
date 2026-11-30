/**
 * [Strategy Pattern - Context + Service]
 * Manages player balance validation, executes any injected Wager Strategy
 * (Slots, CoinFlip, etc.), updates the Repository, and formats the result.
 */
class ArcadeService {
  /**
   * @param {import('../repositories/PlayerRepository')} playerRepo
   */
  constructor(playerRepo) {
    this.playerRepo = playerRepo;
    this.strategies = new Map();
  }

  /**
   * Registers a wager game strategy (e.g. SlotsStrategy, CoinFlipStrategy).
   * @param {string} gameKey
   * @param {object} strategy
   */
  registerGame(gameKey, strategy) {
    this.strategies.set(gameKey.toLowerCase(), strategy);
  }

  /**
   * Parses a user's bet argument (number, 'all', or default).
   * @param {string|undefined} betArg
   * @param {number} currentBalance
   * @param {number} defaultBet
   * @returns {number|null}
   */
  parseBet(betArg, currentBalance, defaultBet = 100) {
    if (!betArg) return Math.min(defaultBet, currentBalance);
    if (String(betArg).toLowerCase() === 'all') return currentBalance;

    const parsed = parseInt(betArg, 10);
    if (isNaN(parsed) || parsed <= 0) return null;
    return parsed;
  }

  /**
   * Plays a registered wager game using the Strategy Pattern.
   * @param {string} gameKey
   * @param {string} username
   * @param {string} [betArg]
   * @returns {Promise<string>} Formatted chat response
   */
  async playWagerGame(gameKey, username, betArg) {
    const strategy = this.strategies.get(gameKey.toLowerCase());
    if (!strategy) {
      throw new Error(`Unknown arcade game: ${gameKey}`);
    }

    const balance = await this.playerRepo.getBalance(username);
    if (balance <= 0) {
      return `@${username}, you are out of ChillyChips! Participate in a chat event or ask chillyard01 for a bailout!`;
    }

    const bet = this.parseBet(betArg, balance, strategy.defaultBet);
    if (bet === null) {
      return `@${username}, please enter a valid positive bet amount (or "all").`;
    }

    if (bet > balance) {
      return `@${username}, you only have ${balance} ChillyChips! You can't bet ${bet}.`;
    }

    const outcome = strategy.play(bet);
    const newBalance = await this.playerRepo.updateBalance(username, outcome.netChange);

    if (outcome.won) {
      return `${outcome.display} @${username} WON ${outcome.netChange} ChillyChips! Balance: ${newBalance} ChillyChips!`;
    }
    return `${outcome.display} @${username} lost ${Math.abs(outcome.netChange)} ChillyChips. Balance: ${newBalance} ChillyChips.`;
  }
}

module.exports = ArcadeService;
