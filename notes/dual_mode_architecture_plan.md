# Dual-Mode Interactive Architecture: Shadow Mode & Host Mode

## 1. Architectural Vision: The Two Modes

Your bot has two distinct operational personas depending on where it is running and what you are doing:

1. **Shadow Mode (Companion in Other Streams):**
   * **Goal:** Act as your personal sidekick while you hang out in other streamers' channels (e.g., `#dewinblack`, `#broncomomma`).
   * **Capabilities:**
     * Listens for your cues (or specific game triggers) to drop marbles (`!play`, `!play 4`, `!plinko`, `!pit`, `!target`).
     * Plays local audio alerts on *your* machine (`45secstoroll.mp3`, `new_tilt2.mp3`) so you never miss a marble roll when tabbed out.
     * Responds only to authorized commands or specific fun triggers without spamming the other streamer's chat (no auto-welcome messages, no unprompted economy spam).

2. **Host Mode (Interactive Game Show in `#chillyard01`):**
   * **Goal:** Run a full-featured interactive Twitch arcade and stream companion in your own channel.
   * **Capabilities:**
     * **Auto-Greeter & ChillyChips Economy:** Welcomes chatters as they arrive, awards starting/loyalty ChillyChips, and syncs balances with MySQL / REST API.
     * **Interactive Chat Arcade:** Viewers spend and win ChillyChips playing `!slots`, `!flipcoin`, and multi-player/interactive `!poker` ([poker.js](file:///c:/Work/Twitch/chillybot/chillybot_twitch/poker.js)).
     * **Live Telemetry Integration:** Watches *Marbles on Stream* CSV files ([scoreWatcher.js](file:///c:/Work/Twitch/chillybot/chillybot_twitch/scoreWatcher.js), [tiltReporter.js](file:///c:/Work/Twitch/chillybot/chillybot_twitch/tiltReporter.js)) to automatically announce race/tilt survivors, update `leaderboard.txt` for OBS, and award ChillyChips or seasonal points to winners!
     * **Soundboard & Fun Commands:** Full access to `!homer`, `!died`, `!joke`, `!moral`, `!roa`, `!saying`, and room code management (`!code`, `!setcode`).

---

## 2. How SOLID & Design Patterns Power This

This dual-mode requirement is a textbook use case for the **State Pattern** (or **Channel Context Strategy**) combined with the patterns from our review:

```mermaid
flowchart TD
    Twitch["tmi.js Message / Event"] --> Router["Channel Context Router"]
    
    Router -->|"#chillyard01"| HostMode["HostModeState (Your Stream)"]
    Router -->|"#dewinblack, etc."| ShadowMode["ShadowModeState (Other Streams)"]
    
    subgraph Shadow Mode Capabilities
        ShadowMode --> MarbleDropper["Marble Companion (!play, !pit, !plinko, !target)"]
        ShadowMode --> LocalAlerts["Local Sound Alerts (45secstoroll.mp3)"]
        ShadowMode --> QuietChat["Strict Command Filter (No Welcomes / No Spam)"]
    end
    
    subgraph Host Mode Capabilities
        HostMode --> Greeter["Auto-Greeter & Session Tracker"]
        HostMode --> Arcade["Interactive Game Engine (Slots, CoinFlip, Poker)"]
        HostMode --> Soundboard["Chat Soundboard (!homer, !died)"]
        HostMode --> Telemetry["Live Game Telemetry (Race & Tilt Watchers)"]
        Arcade --> Economy["PlayerRepository (MySQL / REST API)"]
        Telemetry --> Economy
    end
```

### Key Design Patterns in Action:

1. **State Pattern (`BotModeState`):**
   * Instead of scattering `if (welcome)` or `if (targetChannel.replace('#', '') === 'chillyard01')` across every command ([aichillybot.js](file:///c:/Work/Twitch/chillybot/chillybot_twitch/aichillybot.js#L21-L115)), the bot delegates message handling to a **Mode State** object:
     * `HostChannelMode`: Enables the Greeter middleware, unlocks the Arcade/Economy commands, enables soundboard commands, and attaches the Race/Tilt CSV watchers.
     * `ShadowChannelMode`: Disables the Greeter, restricts chat output unless explicitly triggered by `chillyard01` (or a marble cue), and routes audio alerts locally so you hear when a race starts.
   * You can even switch modes live from chat (e.g., `!mode shadow #somechannel` or `!mode host`)!

2. **Strategy Pattern (`IGameStrategy` for the Chat Arcade):**
   * Every game in your Host Mode arcade implements a common interface:
     * `SlotsGame`
     * `CoinFlipGame`
     * `PokerGame` (expanding [poker.js](file:///c:/Work/Twitch/chillybot/chillybot_twitch/poker.js) into a chat-driven card game!)
     * `TriviaOrBossGame` (bot-initiated mini-games where chat plays against ChillyBot)
   * An `ArcadeManager` handles deducting the entry fee from `PointManager`, running the game strategy, and paying out winnings.

3. **Observer Pattern (Connecting Marbles on Stream to Your Economy):**
   * When your `TiltTelemetryWatcher` or `RaceTelemetryWatcher` detects that a race finished in Host Mode, it emits a `race_finished` event.
   * Both the `ChatBroadcaster` (announcing winners) and the `EconomyService` (awarding bonus ChillyChips to 1st/2nd/3rd place!) react automatically.

4. **Command + Middleware Pattern:**
   * Commands declare which mode(s) they belong to (`allowedModes: ['HOST', 'SHADOW']` vs `allowedModes: ['HOST']`) and who can run them (`permissions: ['BROADCASTER']` vs `['EVERYONE']`).

---

## 3. Proposed Modular Directory Structure

To keep your existing scripts safe while building this out cleanly, we can organize the new architecture inside `src/`:

```text
chillybot_twitch/
├── src/
│   ├── core/
│   │   ├── BotEngine.js          # Main coordinator & tmi.js connection
│   │   ├── CommandRegistry.js    # O(1) lookup + Middleware pipeline
│   │   └── SoundAdapter.js       # Wrapper around play-sound
│   ├── modes/                    # [State Pattern]
│   │   ├── HostMode.js           # Full interactive game & greeter mode
│   │   └── ShadowMode.js         # Companion marble-dropper & local alert mode
│   ├── repositories/             # [Repository Pattern]
│   │   ├── MySqlPlayerRepo.js    # Clean async/await MySQL queries
│   │   └── MemoryPlayerRepo.js   # Fallback / local testing repo
│   ├── games/                    # [Strategy Pattern]
│   │   ├── ArcadeService.js      # Manages bets, payouts, and active games
│   │   ├── SlotsStrategy.js      # Slot machine logic
│   │   ├── CoinFlipStrategy.js   # 50/50 double-or-nothing
│   │   └── PokerGame.js          # Interactive chat poker
│   ├── commands/                 # [Command Pattern]
│   │   ├── shadowCommands.js     # !play, !plinko, !pit, !target, !reqjob
│   │   ├── arcadeCommands.js     # !chips, !slots, !flipcoin, !poker
│   │   ├── funCommands.js        # !joke, !moral, !roa, !saying, !fliptable
│   │   └── adminCommands.js      # !setcode, !chaton, !chatoff, !togglew
│   └── watchers/                 # [Observer + Template Method Pattern]
│       ├── BaseCsvWatcher.js     # Shared fs.watchFile + chardet logic
│       ├── RaceWatcher.js        # Replaces scoreWatcher.js
│       └── TiltWatcher.js        # Replaces tiltReporter.js
├── data/                         # Existing JSON datasets & SQL schema
├── settings/                     # Existing credentials
├── sounds/                       # Existing MP3s
└── notes/                        # Architecture & design documentation
```
