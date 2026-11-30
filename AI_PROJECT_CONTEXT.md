I am building a Node.js Twitch chat bot using `tmi.js` (called ChillyBot).

### Current Tech Stack & Architecture:
- **Core Libraries:** `tmi.js`, `lodash`, `play-sound`
- **Dispatcher Pattern:** Fast O(1) command lookup object (`commands[commandName]`), parsing `tokens[0].toLowerCase()` with `args` passed into handler functions.
- **Active State:** In-memory `Set` for tracking active chatters, session counters, and toggleable bot flags (`useMessage`, `welcome`).
- **Connected Systems:** Working on syncing chatter/economy data with an external database/REST API (local dev environment + remote production API).

### Context & Rules:
- Broadcaster username: `chillyard01`
- Admin-restricted commands check `user.username === 'chillyard01'`.

### What I need help with today:
