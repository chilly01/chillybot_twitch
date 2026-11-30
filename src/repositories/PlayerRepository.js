const moment = require('moment');

/**
 * [Repository Pattern]
 * Defines a clean, Promise-based data access layer for player ChillyChips.
 * Supports:
 *  1. Local In-Memory Map cache (for instant O(1) reads during chat games)
 *  2. Local MySQL persistence (when mysqlConfig is provided and connected)
 *  3. Outbound REST API sync via ChHubApiClient (pushing balances & active chatters to ch-hub / api_core)
 */
class PlayerRepository {
  /**
   * @param {object|null} mysqlConfig - MySQL credentials from settings/mysql.json
   * @param {number} defaultStartingChips - Default balance for new chatters
   * @param {import('../services/ChHubApiClient')|null} apiClient - Outbound website REST sync adapter
   */
  constructor(mysqlConfig = null, defaultStartingChips = 1000, apiClient = null) {
    this.defaultStartingChips = defaultStartingChips;
    this.apiClient = apiClient;
    this.cache = new Map(); // username (lowercase) -> points
    this.dbConnected = false;
    this.con = null;

    if (mysqlConfig) {
      this._initMySql(mysqlConfig);
    }
  }

  _initMySql(mysqlConfig) {
    try {
      const mysql = require('mysql');
      this.con = mysql.createConnection(mysqlConfig);
      this.con.connect((err) => {
        if (err) {
          console.warn('[PlayerRepository] MySQL unavailable, running in In-Memory / REST mode:', err.message);
          this.dbConnected = false;
          return;
        }
        this.dbConnected = true;
        console.log('[PlayerRepository] Connected to MySQL database.');
        this.loadAllPlayers().catch((e) => console.error('[PlayerRepository] Initial load failed:', e.message));
      });
    } catch (err) {
      console.warn('[PlayerRepository] Fallback to In-Memory / REST mode:', err.message);
    }
  }

  _formatDate() {
    return moment().format('YYYY/MM/DD HH:mm:ss');
  }

  /**
   * Loads all existing player balances from MySQL (or remote API if configured).
   */
  async loadAllPlayers() {
    if (this.dbConnected && this.con) {
      return new Promise((resolve, reject) => {
        this.con.query('SELECT name, points FROM twitchpoints.players', (err, results) => {
          if (err) return reject(err);
          if (Array.isArray(results)) {
            for (const row of results) {
              this.cache.set(row.name.toLowerCase(), Number(row.points));
            }
          }
          resolve(this.cache.size);
        });
      });
    }

    if (this.apiClient && this.apiClient.enabled) {
      const data = await this.apiClient.fetchLeaderboard(250);
      if (data && Array.isArray(data.players)) {
        for (const row of data.players) {
          this.cache.set(row.username.toLowerCase(), Number(row.chips));
        }
      }
      return this.cache.size;
    }

    return 0;
  }

  /**
   * Ensures a player exists in memory, persists to MySQL if new, and queues website REST sync.
   * @param {string} username
   * @param {string} stream
   * @returns {Promise<number>} Current chip balance
   */
  async ensurePlayer(username, stream = 'chillyard01') {
    const key = username.toLowerCase();
    if (this.cache.has(key)) {
      const existingBalance = this.cache.get(key);
      if (this.apiClient) {
        this.apiClient.queuePlayerSync({ username: key, chips: existingBalance, stream, isActive: true });
      }
      return existingBalance;
    }

    this.cache.set(key, this.defaultStartingChips);

    if (this.dbConnected && this.con) {
      const now = this._formatDate();
      const sql =
        'INSERT IGNORE INTO twitchpoints.players (name, points, stream, start_time, curr_time) VALUES (?, ?, ?, ?, ?)';
      this.con.query(sql, [key, this.defaultStartingChips, stream, now, now], (err) => {
        if (err) console.error('[PlayerRepository] Error inserting player:', err.message);
      });
    }

    if (this.apiClient) {
      this.apiClient.queuePlayerSync({
        username: key,
        chips: this.defaultStartingChips,
        stream,
        isActive: true,
      });
    }

    return this.defaultStartingChips;
  }

  /**
   * Gets a player's current ChillyChips balance.
   * @param {string} username
   * @returns {Promise<number>}
   */
  async getBalance(username) {
    return this.ensurePlayer(username);
  }

  /**
   * Adds or subtracts chips from a player's balance, persists to MySQL, and queues website REST sync.
   * @param {string} username
   * @param {number} delta - Positive to add, negative to deduct
   * @param {string} [stream='chillyard01']
   * @returns {Promise<number>} New balance
   */
  async updateBalance(username, delta, stream = 'chillyard01') {
    const key = username.toLowerCase();
    const current = await this.ensurePlayer(key, stream);
    const updated = Math.max(0, current + delta);
    this.cache.set(key, updated);

    if (this.dbConnected && this.con) {
      const now = this._formatDate();
      const sql = 'UPDATE twitchpoints.players SET points = ?, curr_time = ? WHERE name = ?';
      this.con.query(sql, [updated, now, key], (err) => {
        if (err) console.error('[PlayerRepository] Error updating balance:', err.message);
      });
    }

    if (this.apiClient) {
      this.apiClient.queuePlayerSync({
        username: key,
        chips: updated,
        stream,
        isActive: true,
      });
    }

    return updated;
  }
}

module.exports = PlayerRepository;
