<?php
// htdocs/api/stream/sync_players.php
require_once __DIR__ . '/../init.php';
require_once CORE_PATH . '/middleware/auth_check.php';
require_once CORE_PATH . '/controllers/TwitchStream.php';

(new TwitchStream())->syncPlayers();
?>
