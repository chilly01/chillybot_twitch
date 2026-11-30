<?php
// api_core/controllers/TwitchStream.php

require_once __DIR__ . '/BaseController.php';

/**
 * Controller for ChillyBot Twitch Economy & Live Stream Session State.
 * Follows the exact self-healing schema & PDO transaction patterns of ProgramDrafts.php.
 */
class TwitchStream extends BaseController {

    public function __construct(?PDO $db = null)
    {
        parent::__construct($db);
        $this->ensureSchema();
    }

    /**
     * Self-healing idempotent schema check for twitch_players and twitch_stream_state.
     */
    protected function ensureSchema(): void
    {
        try {
            $this->db->exec("
                CREATE TABLE IF NOT EXISTS `twitch_players` (
                  `username` VARCHAR(100) NOT NULL PRIMARY KEY,
                  `chips` INT NOT NULL DEFAULT 1000,
                  `stream` VARCHAR(100) NOT NULL DEFAULT 'chillyard01',
                  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
                  `first_seen_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                  INDEX `idx_chips` (`chips` DESC),
                  INDEX `idx_active` (`is_active`)
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ");

            $this->db->exec("
                CREATE TABLE IF NOT EXISTS `twitch_stream_state` (
                  `id` TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
                  `room_code` VARCHAR(32) NOT NULL DEFAULT 'XXXX',
                  `flips` INT UNSIGNED NOT NULL DEFAULT 0,
                  `active_chatters_json` TEXT NULL,
                  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ");
        } catch (Throwable $e) {
            error_log('[TwitchStream ensureSchema] ' . $e->getMessage());
        }
    }

    /**
     * Public GET endpoint returning the ChillyChips leaderboard and live session state.
     * GET /api/stream/leaderboard.php?limit=50
     */
    public function leaderboard(): void
    {
        try {
            $limit = filter_var($_GET['limit'] ?? 50, FILTER_VALIDATE_INT) ?: 50;
            $limit = max(1, min(250, $limit));

            $stmt = $this->db->prepare("
                SELECT username, chips, stream, is_active, first_seen_at, updated_at
                FROM twitch_players
                ORDER BY chips DESC, updated_at DESC
                LIMIT :limit
            ");
            $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
            $stmt->execute();
            $players = $stmt->fetchAll(PDO::FETCH_ASSOC);

            $stateStmt = $this->db->query("SELECT room_code, flips, active_chatters_json, updated_at FROM twitch_stream_state WHERE id = 1 LIMIT 1");
            $stateRow = $stateStmt ? $stateStmt->fetch(PDO::FETCH_ASSOC) : null;

            $sessionState = [
                'room_code'       => $stateRow['room_code'] ?? 'XXXX',
                'flips'           => (int)($stateRow['flips'] ?? 0),
                'active_chatters' => !empty($stateRow['active_chatters_json'])
                    ? (json_decode($stateRow['active_chatters_json'], true) ?: [])
                    : [],
                'updated_at'      => $stateRow['updated_at'] ?? null,
            ];

            sendJsonResponse('success', [
                'players' => $players,
                'session' => $sessionState,
            ], 200);
        } catch (Throwable $e) {
            $this->handleException($e, 'Failed to fetch stream leaderboard');
        }
    }

    /**
     * Authenticated POST endpoint called by ChillyBot (`ChHubApiClient.js`)
     * to batch-sync player ChillyChips balances and active stream session state.
     * POST /api/stream/sync_players.php
     */
    public function syncPlayers(): void
    {
        try {
            $input = $this->getJsonInput();
            $players = $input['players'] ?? [];
            $session = $input['session'] ?? null;

            if (!is_array($players)) {
                sendJsonResponse('error', "'players' must be an array.", 400);
                return;
            }

            $syncedCount = 0;

            $this->transaction(function (PDO $db) use ($players, $session, &$syncedCount) {
                if (!empty($players)) {
                    $stmt = $db->prepare("
                        INSERT INTO twitch_players (username, chips, stream, is_active)
                        VALUES (:username, :chips, :stream, :is_active)
                        ON DUPLICATE KEY UPDATE
                            chips      = VALUES(chips),
                            stream     = VALUES(stream),
                            is_active  = VALUES(is_active),
                            updated_at = CURRENT_TIMESTAMP
                    ");

                    foreach ($players as $p) {
                        $username = strtolower(trim($p['username'] ?? ''));
                        if ($username === '') {
                            continue;
                        }
                        $chips    = (int)($p['chips'] ?? 1000);
                        $stream   = trim($p['stream'] ?? 'chillyard01');
                        $isActive = !empty($p['is_active']) ? 1 : 0;

                        $stmt->execute([
                            ':username'  => $username,
                            ':chips'     => $chips,
                            ':stream'    => $stream,
                            ':is_active' => $isActive,
                        ]);
                        $syncedCount++;
                    }
                }

                if (is_array($session)) {
                    $roomCode = strtoupper(trim($session['room_code'] ?? 'XXXX'));
                    $flips    = max(0, (int)($session['flips'] ?? 0));
                    $chatters = is_array($session['active_chatters'] ?? null)
                        ? json_encode(array_values($session['active_chatters']), JSON_UNESCAPED_UNICODE)
                        : '[]';

                    $stateStmt = $db->prepare("
                        INSERT INTO twitch_stream_state (id, room_code, flips, active_chatters_json)
                        VALUES (1, :room_code, :flips, :chatters)
                        ON DUPLICATE KEY UPDATE
                            room_code            = VALUES(room_code),
                            flips                = VALUES(flips),
                            active_chatters_json = VALUES(active_chatters_json),
                            updated_at           = CURRENT_TIMESTAMP
                    ");
                    $stateStmt->execute([
                        ':room_code' => $roomCode,
                        ':flips'     => $flips,
                        ':chatters'  => $chatters,
                    ]);
                }
            });

            sendJsonResponse('success', [
                'synced_players' => $syncedCount,
                'session_synced' => is_array($session),
                'message'        => 'ChillyBot economy and session synced successfully.',
            ], 200);
        } catch (Throwable $e) {
            $this->handleException($e, 'Failed to sync ChillyBot player data');
        }
    }
}
