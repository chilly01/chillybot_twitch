// src/pages/Stream.jsx
import React, { useEffect, useState } from 'react';
import { streamService } from '../services/streamService';

export default function Stream() {
  const [players, setPlayers] = useState([]);
  const [session, setSession] = useState({
    room_code: 'XXXX',
    flips: 0,
    active_chatters: [],
    updated_at: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStreamData = async () => {
    try {
      setError(null);
      const data = await streamService.getLeaderboard(50);
      if (data) {
        setPlayers(Array.isArray(data.players) ? data.players : []);
        if (data.session) {
          setSession(data.session);
        }
      }
    } catch (err) {
      setError(err.message || 'Could not load ChillyBot stream data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStreamData();
    const timer = setInterval(loadStreamData, 15000); // Refresh every 15s
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h1 className="mb-1">ChillyBot Stream &amp; Arcade Hub</h1>
          <p className="text-muted mb-0">
            Live ChillyChips leaderboard, active chatters, and interactive Twitch commands for{' '}
            <a href="https://twitch.tv/chillyard01" target="_blank" rel="noreferrer">
              twitch.tv/chillyard01
            </a>
          </p>
        </div>
        <button className="btn btn-outline-primary btn-sm mt-2 mt-sm-0" onClick={loadStreamData}>
          Refresh Leaderboard
        </button>
      </div>

      {/* Live Stream Session Status Cards */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card shadow-sm h-100 border-primary">
            <div className="card-body text-center">
              <div className="text-uppercase text-muted small fw-bold">Current Room Code (!code)</div>
              <div className="display-6 fw-bold text-primary my-1">{session.room_code || 'XXXX'}</div>
              <div className="small text-muted">Updated live from Twitch chat</div>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card shadow-sm h-100">
            <div className="card-body text-center">
              <div className="text-uppercase text-muted small fw-bold">Active Session Chatters</div>
              <div className="display-6 fw-bold my-1">{session.active_chatters?.length || 0}</div>
              <div className="small text-muted text-truncate">
                {session.active_chatters?.length
                  ? session.active_chatters.join(', ')
                  : 'Waiting for chat activity...'}
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-4">
          <div className="card shadow-sm h-100">
            <div className="card-body text-center">
              <div className="text-uppercase text-muted small fw-bold">Tables Flipped (!fliptable)</div>
              <div className="display-6 fw-bold my-1">{session.flips || 0}</div>
              <div className="small text-muted">(╯°□°)╯︵ ┻━┻</div>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-4">
        {/* ChillyChips Leaderboard */}
        <div className="col-lg-8">
          <div className="card shadow-sm">
            <div className="card-header bg-dark text-white d-flex justify-content-between align-items-center">
              <span className="fw-bold">ChillyChips Leaderboard</span>
              <span className="badge bg-secondary">{players.length} Players</span>
            </div>
            <div className="card-body p-0">
              {loading ? (
                <div className="p-4 text-center text-muted">Loading ChillyChips standings...</div>
              ) : error ? (
                <div className="p-4 text-center text-danger">{error}</div>
              ) : players.length === 0 ? (
                <div className="p-4 text-center text-muted">
                  No players synced yet. Chat in stream to earn your starting 1,000 ChillyChips!
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover table-striped mb-0 align-middle">
                    <thead className="table-light">
                      <tr>
                        <th style={{ width: '70px' }}>Rank</th>
                        <th>Chatter</th>
                        <th className="text-end">ChillyChips</th>
                        <th className="text-end">Last Active</th>
                      </tr>
                    </thead>
                    <tbody>
                      {players.map((p, idx) => (
                        <tr key={p.username}>
                          <td className="fw-bold">#{idx + 1}</td>
                          <td>
                            <span className="fw-semibold">{p.username}</span>
                            {Number(p.is_active) === 1 && (
                              <span className="badge bg-success ms-2 small">Active</span>
                            )}
                          </td>
                          <td className="text-end fw-bold text-primary">
                            {Number(p.chips).toLocaleString()}
                          </td>
                          <td className="text-end text-muted small">{p.updated_at || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Arcade Guide */}
        <div className="col-lg-4">
          <div className="card shadow-sm">
            <div className="card-header bg-secondary text-white fw-bold">
              Chat Arcade &amp; Bot Commands
            </div>
            <ul className="list-group list-group-flush small">
              <li className="list-group-item">
                <code>!chips</code> — Check your ChillyChips balance
              </li>
              <li className="list-group-item">
                <code>!slots [bet|all]</code> — Spin the 3-reel slot machine (4x payout!)
              </li>
              <li className="list-group-item">
                <code>!flipcoin [bet|all]</code> — 50/50 double-or-nothing coin flip
              </li>
              <li className="list-group-item">
                <code>!scramble</code> — Start a Word Scramble bounty (500 chips)
              </li>
              <li className="list-group-item">
                <code>!heist [bet]</code> — Team up with chat to raid the Chilly Vault
              </li>
              <li className="list-group-item">
                <code>!joke</code> / <code>!moral</code> / <code>!roa</code> — Random jokes, Wheel of Morality, &amp; Rules of Acquisition
              </li>
              <li className="list-group-item">
                <code>!homer</code> — Trigger Homer laugh alert on stream
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
