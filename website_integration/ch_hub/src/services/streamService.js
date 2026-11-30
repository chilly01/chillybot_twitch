// src/services/streamService.js
import { apiClient } from './apiClient';

export const streamService = {
  /**
   * Fetches the ChillyChips leaderboard & live ChillyBot session status.
   * @param {number} [limit=50]
   */
  async getLeaderboard(limit = 50) {
    return apiClient.request(`/stream/leaderboard.php?limit=${encodeURIComponent(limit)}`);
  },
};
