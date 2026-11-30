<?php
// htdocs/api/stream/leaderboard.php
require_once __DIR__ . '/../init.php';
require_once CORE_PATH . '/controllers/TwitchStream.php';

(new TwitchStream())->leaderboard();
?>
