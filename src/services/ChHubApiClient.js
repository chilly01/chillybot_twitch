/**
 * [Adapter Pattern - Outbound REST API Client]
 * Connects ChillyBot to the decoupled PHP REST API (`api_core` / `htdocs/api`)
 * powering `ch-hub` (both local XAMPP `http://localhost/api` and production `https://codyhillyard.com/api`).
 *
 * Features:
 *  - Uses the 90-day SHA-256 Bearer token system (`Authorization: Bearer <token>`)
 *    already built into `api_core/utils/auth.php` (`resolveAuthenticatedAdmin()`).
 *  - Batches/debounces rapid player balance & active chatter updates so chat games
 *    never block or flood the web server with HTTP requests.
 */
class ChHubApiClient {
  /**
   * @param {object} config
   * @param {string} [config.apiBaseUrl] - e.g. 'http://localhost/api' or 'https://codyhillyard.com/api'
   * @param {string} [config.apiToken] - Bearer token from `admin_tokens` (returned on `/api/auth/login.php`)
   * @param {boolean} [config.enabled] - Whether outbound web sync is active
   * @param {number} [config.flushIntervalMs] - Debounce window for batching player updates
   * @param {function} [config.fetchImpl] - Custom fetch implementation (for offline unit tests)
   */
  constructor({
    apiBaseUrl = 'http://localhost/api',
    apiToken = '',
    enabled = false,
    flushIntervalMs = 2000,
    fetchImpl = global.fetch,
  } = {}) {
    this.apiBaseUrl = apiBaseUrl.replace(/\/+$/, '');
    this.apiToken = apiToken;
    this.enabled = Boolean(enabled && apiBaseUrl);
    this.flushIntervalMs = flushIntervalMs;
    this.fetchImpl = fetchImpl;

    // Pending player updates keyed by lowercase username:
    // username -> { username, chips, stream, is_active }
    this.pendingPlayers = new Map();
    this.pendingSessionState = null;
    this.flushTimer = null;
  }

  /**
   * Queues a player's ChillyChips balance & active chatter status to be synced to the website.
   * @param {object} playerUpdate
   * @param {string} playerUpdate.username
   * @param {number} playerUpdate.chips
   * @param {string} [playerUpdate.stream]
   * @param {boolean} [playerUpdate.isActive]
   */
  queuePlayerSync({ username, chips, stream = 'chillyard01', isActive = true }) {
    if (!this.enabled) return;

    const key = username.toLowerCase();
    this.pendingPlayers.set(key, {
      username: key,
      chips: Number(chips),
      stream: stream.replace('#', ''),
      is_active: isActive ? 1 : 0,
    });

    this._scheduleFlush();
  }

  /**
   * Queues current Host Mode session metadata (room code, flips, active chatters count).
   * @param {object} sessionState
   * @param {string} [sessionState.roomCode]
   * @param {number} [sessionState.flips]
   * @param {string[]} [sessionState.activeChatters]
   */
  queueSessionSync({ roomCode, flips, activeChatters }) {
    if (!this.enabled) return;

    this.pendingSessionState = {
      room_code: roomCode,
      flips: Number(flips || 0),
      active_chatters: Array.isArray(activeChatters) ? activeChatters : [],
    };

    this._scheduleFlush();
  }

  _scheduleFlush() {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.flushNow().catch((err) => {
        console.error('[ChHubApiClient] Background sync error:', err.message);
      });
    }, this.flushIntervalMs);
  }

  /**
   * Immediately flushes all queued player balances and session state to `/stream/sync_players.php`.
   * @returns {Promise<object|null>} Server response data or null if nothing queued
   */
  async flushNow() {
    if (!this.enabled) return null;
    if (this.pendingPlayers.size === 0 && !this.pendingSessionState) return null;

    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    const payload = {
      players: Array.from(this.pendingPlayers.values()),
      session: this.pendingSessionState,
    };

    this.pendingPlayers.clear();
    this.pendingSessionState = null;

    return this._post('/stream/sync_players.php', payload);
  }

  /**
   * Fetches the current leaderboard & player balances from `/stream/leaderboard.php`.
   * Can be used on bot startup to hydrate initial balances from the remote website!
   * @param {number} [limit=100]
   * @returns {Promise<object|null>}
   */
  async fetchLeaderboard(limit = 100) {
    if (!this.enabled || !this.fetchImpl) return null;

    try {
      const response = await this.fetchImpl(`${this.apiBaseUrl}/stream/leaderboard.php?limit=${limit}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      });
      const json = await response.json();
      if (!response.ok || json.status !== 'success') {
        throw new Error(json.message || `HTTP ${response.status}`);
      }
      return json.data;
    } catch (err) {
      console.warn('[ChHubApiClient] Could not fetch leaderboard from website:', err.message);
      return null;
    }
  }

  async _post(endpoint, bodyObj) {
    if (!this.fetchImpl) {
      throw new Error('Global fetch is not available in this Node.js runtime.');
    }

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    if (this.apiToken) {
      headers.Authorization = `Bearer ${this.apiToken}`;
    }

    const response = await this.fetchImpl(`${this.apiBaseUrl}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyObj),
    });

    let json = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }

    if (!response.ok || (json && json.status !== 'success')) {
      throw new Error(json?.message || `HTTP Error ${response.status}`);
    }

    return json?.data !== undefined ? json.data : json;
  }
}

module.exports = ChHubApiClient;
