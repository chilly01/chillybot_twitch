# ChillyBot User Guide & Developer Interface Reference

This document provides a complete guide on **how to run and use ChillyBot** across Twitch and your website (`ch-hub` / `api_core`), followed by a **Developer API & Interface Method Reference** for every module in `src/`.

---

## Part 1: How to Configure & Run ChillyBot

### 1. Configuration (`settings/t-settings.json` & `settings/mysql.json`)
ChillyBot reads its configuration from `chillybot_twitch/settings/`:

* **`settings/t-settings.json`:**
  ```json
  {
    "channel": "chillyard01",
    "username": "chillybot01",
    "password": "oauth:your_twitch_oauth_token",
    "filepath": "C:\\Users\\codyh\\AppData\\Local\\MarblesOnStream\\Saved\\SaveGames\\LastSeasonRace.csv",
    "filepathb": "",
    "apiBaseUrl": "http://localhost/api",
    "apiToken": "your_90_day_admin_bearer_token"
  }
  ```
  * `channel`: Your primary Host channel (`chillyard01`).
  * `username` / `password`: Bot Twitch account and OAuth token.
  * `apiBaseUrl` *(Optional)*: Points to your local XAMPP (`http://localhost/api`) or production website (`https://codyhillyard.com/api`).
  * `apiToken` *(Optional)*: The 90-day Bearer token generated when you log into `ch-hub` (`/api/auth/login.php`). When provided, ChillyBot automatically syncs ChillyChips balances and session state to your website.

* **`settings/mysql.json` *(Optional)*:**
  * Local MySQL credentials (`host`, `user`, `password`). If local MySQL is not running, [`PlayerRepository`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/repositories/PlayerRepository.js) automatically falls back to its In-Memory `Map` cache + Website REST API sync without crashing.

### 2. Starting & Testing the Bot
Run these commands from `C:\Work\Twitch\chillybot\chillybot_twitch`:
* **Start the live bot:**
  ```powershell
  npm start
  ```
  *(Executes `node src/index.js`)*
* **Run the offline verification test suite:**
  ```powershell
  npm test
  ```
  *(Executes `node src/verifyBot.js` — tests Shadow Mode, Host Mode, Arcade games, Word Scrambles, and Website API sync without needing a live Twitch connection).*

---

## Part 2: Chat Commands & Mode Behavior

ChillyBot automatically switches modes per channel using the **State Pattern**:
* **Host Mode (`#chillyard01`):** Welcomes new chatters, gives them `1,000` starting ChillyChips, runs the Chat Arcade & interactive events, plays sound alerts, and syncs activity to `ch-hub`.
* **Shadow Mode (Other Streams, e.g., `#dewinblack`):** Stays completely silent for other chatters (no welcomes, no spam). Only responds when **you (`chillyard01`)** or a trusted marble trigger (`rngenccombo`) invokes a Shadow-enabled command.

### 1. Shadow & Marble Companion Commands (`modes: ['HOST', 'SHADOW']`)
| Command | Allowed Users | Behavior |
| :--- | :--- | :--- |
| `!play` | `chillyard01`, `rngenccombo` | Outputs `!play 4` in chat to drop a marble. If triggered by `chillyard01` in `#chillyard01`, also plays `new_tilt2.mp3`. |
| `chilly135dra` | `chillyard01` | Emote trigger that outputs `!play` in chat. |
| `!plinko` | `chillyard01` | Outputs `!plinko` in chat. |
| `!pit` | `chillyard01` | Outputs `!pit` in chat. |
| `!target [user]` | `chillyard01` | Outputs `!target @PixelByPixel_Bot` (or custom `[user]` if provided). |
| `!reqjob` | `chillyard01` | Outputs `!request jobjob` in chat. |
| `!moral` | Everyone in `HOST` / `chillyard01` in `SHADOW` | Spins the *Animaniacs* Wheel of Morality (`data/w-morals.json`). |
| `!roa` | Everyone in `HOST` / `chillyard01` in `SHADOW` | Quotes a random Ferengi Rule of Acquisition (`data/rulesofaccu.json`). |
| `!joke` | Everyone in `HOST` / `chillyard01` in `SHADOW` | Tells a random joke (`data/jokes.json`). |
| `!saying` | Everyone in `HOST` / `chillyard01` in `SHADOW` | Shares an inspirational quote (`data/quotes.json`). |

### 2. Host Mode Arcade & Interactive Event Commands (`modes: ['HOST']`)
| Command | Aliases | Behavior |
| :--- | :--- | :--- |
| `!chips` | `!points`, `!balance` | Displays the user's current ChillyChips balance. |
| `!slots [bet\|all]` | `!slot` | Spins the 3-reel slot machine (default bet: `100`). Matching 3 symbols pays `4x`! |
| `!flipcoin [bet\|all]` | `!flip`, `!coinflip` | Flips a 50/50 coin for double-or-nothing (default bet: `100`). |
| `!scramble` | — | Launches a **Chilly Scramble** word challenge worth `500` ChillyChips. Any chatter who types the unscrambled word in normal chat wins automatically! |
| `!heist [bet]` | `!raid` | Starts or joins a 30-second co-op **Chilly Vault Heist** (default bet: `200`). More crew members increase the survival & payout odds! |

### 3. Host Mode Fun & Soundboard Commands (`modes: ['HOST']`)
| Command | Behavior |
| :--- | :--- |
| `!help` / `!commands` | Dynamically lists all public commands registered for the current mode. |
| `!homer` | Plays `homerl.mp3` locally and announces `<user> wants a homer laugh`. |
| `!died` | Plays `mom_died.mp3` locally on the stream machine. |
| `!fliptable` | Increments the session table-flip counter, announces the count, and syncs to the website. |
| `!code` | Displays the current room code (`adjustableCode`). |
| `!callit`, `!log`, `!rigged`, `!boost`, `!cookie`, `!exc`, `!rumgone` | Classic chat quote responses. |

### 4. Broadcaster / Admin Commands (`chillyard01` Only)
| Command | Modes | Behavior |
| :--- | :--- | :--- |
| `!setcode <CODE>` | `HOST` | Updates the room code (`adjustableCode`) and syncs it to the website's `/stream` page. |
| `!addchips <user> [amt]` | `HOST` | Grants `[amt]` (default `1000`) ChillyChips to `<user>` and syncs to the website. |
| `!chaton` / `!chatoff` | `HOST`, `SHADOW` | Enables or mutes ChillyBot chat output globally. |
| `!togglew` | `HOST` | Toggles automatic `*** WELCOME IN <user> ***` greetings on or off. |

---

## Part 3: Developer Interface & Method Reference

Below is the technical interface documentation for every class across ChillyBot, `api_core`, and `ch-hub`.

```mermaid
classDiagram
    class BotEngine {
        +SoundAdapter soundAdapter
        +ChHubApiClient apiClient
        +PlayerRepository playerRepo
        +ArcadeService arcadeService
        +ChatEventManager eventManager
        +CommandRegistry registry
        +HostMode hostMode
        +ShadowMode shadowMode
        +getModeForChannel(targetChannel) HostMode|ShadowMode
        +handleIncomingMessage(channel, user, message, self, customSay) Promise~void~
        +start() Promise~void~
    }

    class CommandRegistry {
        +use(middlewareFn) void
        +register(commandDef) void
        +get(trigger) CommandObject
        +listCommandsForMode(mode, includeAdmin) CommandObject[]
        +dispatch(context) Promise~string|null~
    }

    class PlayerRepository {
        +loadAllPlayers() Promise~number~
        +ensurePlayer(username, stream) Promise~number~
        +getBalance(username) Promise~number~
        +updateBalance(username, delta, stream) Promise~number~
    }

    class ChHubApiClient {
        +queuePlayerSync(playerUpdate) void
        +queueSessionSync(sessionState) void
        +flushNow() Promise~object|null~
        +fetchLeaderboard(limit) Promise~object|null~
    }

    class ArcadeService {
        +registerGame(gameKey, strategy) void
        +parseBet(betArg, currentBalance, defaultBet) number|null
        +playWagerGame(gameKey, username, betArg) Promise~string~
    }

    class ChatEventManager {
        +startScramble(channel, reward) string
        +checkScrambleGuess(username, messageText) Promise~string|null~
        +joinOrStartHeist(channel, username, betArg, sayCallback) Promise~string~
    }

    BotEngine --> CommandRegistry
    BotEngine --> PlayerRepository
    BotEngine --> ArcadeService
    BotEngine --> ChatEventManager
    PlayerRepository --> ChHubApiClient
```

---

### 1. [`BotEngine`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/core/BotEngine.js) (`src/core/BotEngine.js`)
The central **Facade** and **State Context** that wires dependencies together and routes messages by channel.

* **`new BotEngine({ twitchSettings, mysqlSettings, webApiSettings, shadowChannels, enableSound })`**
  * Initializes `SoundAdapter`, `ChHubApiClient`, `PlayerRepository`, `ArcadeService`, `ChatEventManager`, `CommandRegistry`, `HostMode`, and `ShadowMode`.
* **`getModeForChannel(targetChannel): HostMode | ShadowMode`**
  * Normalizes `targetChannel` (strips `#`, lowercases) and returns `this.hostMode` if it matches `this.hostChannelName` (`chillyard01`), otherwise returns `this.shadowMode`.
* **`async handleIncomingMessage(targetChannel, user, message, self = false, customSay = null): Promise<void>`**
  * Entrypoint for processing any chat message. Can be called directly by `tmi.js` in production or with a `customSay` callback in unit tests ([`verifyBot.js`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/verifyBot.js)).
* **`async start(): Promise<void>`**
  * Instantiates `tmi.Client`, binds `connected` and `message` listeners, and connects to Twitch IRC.

---

### 2. [`CommandRegistry`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/core/CommandRegistry.js) (`src/core/CommandRegistry.js`)
Implements the **Command Pattern** and **Chain of Responsibility (Middleware) Pattern**.

* **`use(middlewareFn): void`**
  * Adds an async middleware function `async (ctx, next) => { ... }` to the execution pipeline.
* **`register(commandDef): void`**
  * Registers a command object in $O(1)$ `Map` storage along with any `aliases`.
  * **Command Definition Contract:**
    ```javascript
    {
      name: '!slots',              // Primary command trigger
      aliases: ['!slot'],          // Optional alias triggers
      modes: ['HOST'],             // Allowed modes: ['HOST'], ['SHADOW'], or ['HOST', 'SHADOW']
      adminOnly: false,            // If true, restricted to chillyard01
      allowedUsers: null,          // Optional array of allowed usernames (e.g. ['chillyard01', 'rngenccombo'])
      description: '...',          // Used to generate !help
      execute: async (ctx) => '...'// Handler returning reply string or null
    }
    ```
* **`get(trigger): CommandObject | undefined`**
  * Performs case-insensitive $O(1)$ lookup by command name or alias.
* **`listCommandsForMode(mode, includeAdmin = false): CommandObject[]`**
  * Returns a deduplicated array of commands enabled for `HOST` or `SHADOW` mode.
* **`async dispatch(context): Promise<string | null>`**
  * Runs the middleware chain (`Mode Guard -> Shadow Safety Guard -> Admin Guard`) and, if permitted, invokes `command.execute(context)`.

---

### 3. [`HostMode`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/modes/HostMode.js) & [`ShadowMode`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/modes/ShadowMode.js) (`src/modes/`)
Concrete state handlers implementing the **State Pattern**.

* **`async handleMessage({ channel, user, message, say }): Promise<void>`**
  * **In [`HostMode`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/modes/HostMode.js):**
    1. Checks `this.seenUsers` (`Set`); if new, registers the player in `PlayerRepository`, queues a website session sync, and sends `*** WELCOME IN <username> ***`.
    2. Calls `eventManager.checkScrambleGuess(user.username, message)` to see if the chat message solves an active Word Scramble.
    3. Tokenizes the message and dispatches to `CommandRegistry` with `mode: 'HOST'`.
    4. Syncs room code / table flips to the website when `!setcode` or `!fliptable` is executed.
  * **In [`ShadowMode`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/modes/ShadowMode.js):**
    1. Skips greeter and scramble checks completely.
    2. Tokenizes the message and dispatches to `CommandRegistry` with `mode: 'SHADOW'`.

---

### 4. [`ArcadeService`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/games/ArcadeService.js) & Game Strategies (`src/games/`)
Implements the **Strategy Pattern** for solo wager games.

* **`ArcadeService.registerGame(gameKey, strategy): void`**
  * Registers a game strategy object (such as [`SlotsStrategy`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/games/SlotsStrategy.js) or [`CoinFlipStrategy`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/games/CoinFlipStrategy.js)).
  * **Strategy Interface Contract:** Any strategy registered must implement:
    ```javascript
    {
      name: string,
      defaultBet: number,
      play(bet: number): { won: boolean, netChange: number, display: string }
    }
    ```
* **`ArcadeService.parseBet(betArg, currentBalance, defaultBet = 100): number | null`**
  * Parses numeric bets (`250`), `'all'` (wagers full balance), or `undefined` (uses `defaultBet` capped at `currentBalance`).
* **`async ArcadeService.playWagerGame(gameKey, username, betArg): Promise<string>`**
  * Validates the user's ChillyChips balance, runs `strategy.play(bet)`, persists the net delta via `playerRepo.updateBalance()`, and returns the formatted chat outcome.

---

### 5. [`ChatEventManager`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/games/ChatEventManager.js) (`src/games/ChatEventManager.js`)
Manages multi-user interactive chat events in Host Mode.

* **`startScramble(channel, reward = 500): string`**
  * Picks a random word and hint from `this.wordBank`, scrambles the letters, stores it in `this.activeScramble`, and returns the chat announcement.
* **`async checkScrambleGuess(username, messageText): Promise<string | null>`**
  * Compares every Host Mode chat message against `this.activeScramble.answer`. If matched, clears the active scramble, awards `reward` ChillyChips via `playerRepo.updateBalance(username, reward)`, and returns the winner banner.
* **`async joinOrStartHeist(channel, username, betArg, sayCallback): Promise<string>`**
  * Starts a 30-second co-op recruitment window (`this.activeHeist`) or adds a raider to the crew, deducting their wager upfront. When the timer expires, `_resolveHeist()` calculates crew survival odds (`50% + 5% per member`, up to `80%`), pays `2x` to winners, and announces the result via `sayCallback`.

---

### 6. [`PlayerRepository`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/repositories/PlayerRepository.js) & [`ChHubApiClient`](file:///c:/Work/Twitch/chillybot/chillybot_twitch/src/services/ChHubApiClient.js)
Implements the **Repository** and **Adapter** patterns for local and remote website persistence.

* **`async PlayerRepository.ensurePlayer(username, stream = 'chillyard01'): Promise<number>`**
  * Returns the user's balance if already in `this.cache`; otherwise initializes them to `1000` ChillyChips, inserts into local MySQL (if connected), and queues a website sync via `apiClient.queuePlayerSync()`.
* **`async PlayerRepository.getBalance(username): Promise<number>`**
  * Returns the user's current ChillyChips balance.
* **`async PlayerRepository.updateBalance(username, delta, stream = 'chillyard01'): Promise<number>`**
  * Adds `delta` (positive or negative, floored at `0`) to the user's balance, updates local MySQL, queues a website sync via `apiClient.queuePlayerSync()`, and returns the new balance.
* **`ChHubApiClient.queuePlayerSync({ username, chips, stream, isActive }): void`**
  * Adds/updates a player in `this.pendingPlayers` and starts a 2-second debounce timer (`_scheduleFlush()`) so bursts of chat activity are sent in a single HTTP request.
* **`ChHubApiClient.queueSessionSync({ roomCode, flips, activeChatters }): void`**
  * Queues current stream session metadata (`room_code`, `flips`, `active_chatters`) for the next flush.
* **`async ChHubApiClient.flushNow(): Promise<object | null>`**
  * Immediately sends `POST /stream/sync_players.php` with `Authorization: Bearer <apiToken>` containing `{ players: [...], session: {...} }`.
* **`async ChHubApiClient.fetchLeaderboard(limit = 100): Promise<object | null>`**
  * Calls `GET /stream/leaderboard.php?limit=<limit>` to retrieve the current website leaderboard and session state.

---

### 7. Website Backend (`api_core`) & Frontend (`ch-hub`) Interfaces

* **PHP Controller: [`TwitchStream.php`](file:///C:/xampp/api_core/controllers/TwitchStream.php) (`C:\xampp\api_core\controllers\TwitchStream.php`)**
  * `leaderboard()` (`GET /api/stream/leaderboard.php?limit=50`): Public endpoint returning `{ status: "success", data: { players: [...], session: { room_code, flips, active_chatters, updated_at } } }`.
  * `syncPlayers()` (`POST /api/stream/sync_players.php`): Protected by `auth_check.php` (Bearer token or admin session). Upserts `twitch_players` and `twitch_stream_state` inside a PDO database transaction.
* **React Service: [`streamService.js`](file:///C:/Work/projects/ch-hub/src/services/streamService.js) (`C:\Work\projects\ch-hub\src\services\streamService.js`)**
  * `streamService.getLeaderboard(limit = 50)`: Calls `/stream/leaderboard.php` via `apiClient.request()` and returns `{ players, session }` for [`Stream.jsx`](file:///C:/Work/projects/ch-hub/src/pages/Stream.jsx).
