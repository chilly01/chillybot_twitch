# Website Integration Plan: ChillyBot ↔ `api_core` ↔ `ch-hub`

## 1. Discovery Summary of Your Existing Ecosystem

After reviewing both **`ch-hub`** (`C:\Work\projects\ch-hub`) and **`api_core` / `htdocs/api`** (`C:\xampp\api_core` and `C:\xampp\htdocs\api`), here is how your three systems fit together:

1. **`api_core` (PHP 8+ / PDO / MariaDB `chdb`):**
   * Uses a **Decoupled Gateway Pattern**: lightweight public endpoints in `C:\xampp\htdocs\api\` delegate to domain controllers in `C:\xampp\api_core\controllers\` extending [`BaseController.php`](file:///c:/xampp/api_core/controllers/BaseController.php).
   * **Built-in Headless Auth:** [`utils/auth.php`](file:///c:/xampp/api_core/utils/auth.php#L53-L110) (`resolveAuthenticatedAdmin()`) *already* supports **90-day SHA-256 Bearer Tokens** via `Authorization: Bearer <token>` stored in the `admin_tokens` table! This means **ChillyBot can authenticate with your local XAMPP API (`http://localhost/api`) and production GoDaddy API (`https://codyhillyard.com/api`) right out of the box** using a Bearer token.
   * **Self-Healing Schema Pattern:** Controllers like [`ProgramDrafts.php`](file:///c:/xampp/api_core/controllers/ProgramDrafts.php#L17-L55) use `ensureSchema()` with `CREATE TABLE IF NOT EXISTS` so tables are created automatically on both local XAMPP and GoDaddy production without manual SQL steps.

2. **`ch-hub` (React 19 + Vite SPA):**
   * Already has a placeholder **[`src/pages/Stream.jsx`](file:///c:/Work/projects/ch-hub/src/pages/Stream.jsx)** (*"Streaming Hobby Hub — Check Twitch live status and upcoming stream schedules"*) and an empty `src/elements/stream/` folder waiting to be built!
   * Uses a clean **Services Layer** (`src/services/apiClient.js`) where all API requests return `{ status: "success", data: ... }`.

---

## 2. End-to-End Integration Architecture

```mermaid
flowchart LR
    subgraph Twitch ["ChillyBot (Node.js)"]
        Bot["BotEngine (HostMode)"]
        Repo["CompositePlayerRepository"]
        ApiSync["ChHubApiClient (Adapter)"]
        Bot --> Repo
        Repo -->|"Local Cache / MySQL"| LocalDB[("Local Cache")]
        Repo -->|"POST /api/stream/sync_players.php\n(Bearer Token)"| ApiSync
    end

    subgraph Backend ["api_core & htdocs/api (PHP 8 / MariaDB)"]
        Entry["htdocs/api/stream/*.php"]
        Auth["middleware/auth_check.php"]
        Ctrl["controllers/TwitchStream.php\n(extends BaseController)"]
        DB[("chdb.twitch_players\nchdb.twitch_stream_state")]
        ApiSync --> Entry
        Entry --> Auth
        Entry --> Ctrl
        Ctrl --> DB
    end

    subgraph Frontend ["ch-hub (React 19 SPA)"]
        StreamSvc["src/services/streamService.js"]
        StreamPage["src/pages/Stream.jsx"]
        Leaderboard["ChillyChips Leaderboard & Active Chatters"]
        StreamPage --> Leaderboard
        Leaderboard --> StreamSvc
        StreamSvc -->|"GET /api/stream/leaderboard.php"| Entry
    end
```

---

## 3. Step-by-Step Implementation Breakdown

### Phase A: Backend (`api_core` & `htdocs/api`)
1. **Controller: `C:\xampp\api_core\controllers\TwitchStream.php` (extends `BaseController`)**
   * **`ensureSchema()`:** Automatically creates two tables in `chdb`:
     * `twitch_players`: `username` (VARCHAR PRIMARY KEY), `display_name`, `chips` (INT DEFAULT 1000), `stream_channel`, `is_active_session` (TINYINT), `first_seen_at`, `last_seen_at`.
     * `twitch_stream_state`: Key-value/row state for `is_live`, `room_code`, `active_chatters_json`, `flips_count`, `updated_at`.
   * **`leaderboard()` (`GET /api/stream/leaderboard.php` - Public):**
     * Returns top ChillyChips holders, total active chatters in the current stream session, current room code (`adjustableCode`), and table flip count for `Stream.jsx`.
   * **`syncPlayers()` (`POST /api/stream/sync_players.php` - Protected by `auth_check.php` Bearer Token):**
     * Accepts a single player update or a batch array of `{ username, chips, stream, active }` from ChillyBot and performs an atomic `INSERT ... ON DUPLICATE KEY UPDATE` inside `$this->transaction()`.

2. **Public Gateway Scripts (`C:\xampp\htdocs\api\stream\`):**
   * `leaderboard.php` (`GET` — public for visitors on `codyhillyard.com/stream`)
   * `sync_players.php` (`POST` — protected by `auth_check.php` using Bearer token)

---

### Phase B: ChillyBot (`chillybot_twitch`)
1. **Outbound REST Adapter: `src/services/ChHubApiClient.js` (Adapter Pattern)**
   * Uses Node's built-in `fetch` to send authenticated requests (`Authorization: Bearer <apiToken>`) to your configured `apiUrl` (e.g. `http://localhost/api` in dev, `https://codyhillyard.com/api` in prod).
   * Includes non-blocking error handling and a debounced batch queue so rapid chat commands (`!slots`, `!flipcoin`, new chatters joining) don't lag Twitch chat or spam HTTP requests.
2. **Repository Upgrade: `src/repositories/PlayerRepository.js`**
   * Whenever `ensurePlayer()` (new active chatter) or `updateBalance()` (ChillyChips won/lost) runs, it automatically queues a sync to `ChHubApiClient`, keeping your website's database updated in near real-time!

---

### Phase C: Frontend (`ch-hub`)
1. **Service: `src/services/streamService.js`**
   * Encapsulates `getLeaderboard(limit)` calling `/stream/leaderboard.php` via `apiClient.js` and exported in `src/services/index.js`.
2. **Stream Page UI: `src/pages/Stream.jsx`**
   * Transforms the placeholder page into an interactive **Streaming Hobby Hub** featuring:
     * **Live Session Banner:** Current Room Code (`!code`), Active Chatters in stream, and Session Table Flips (`!fliptable`).
     * **ChillyChips Leaderboard Table:** Top players and their live ChillyChips balances synced from ChillyBot.
     * **Bot Commands & Arcade Guide:** Quick reference showing viewers how to play `!slots`, `!flipcoin`, `!scramble`, and `!heist` in chat.
