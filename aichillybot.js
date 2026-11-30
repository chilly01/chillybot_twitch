const _ = require('lodash');
const player = require('play-sound')({});
const tmi = require('tmi.js');

const morals = require('./data/w-morals.json');
const rules = require('./data/rulesofaccu.json');
const jokes = require('./data/jokes.json');
const quotes = require('./data/quotes.json');
const { channel: defaultChannel, username, password } = require('./settings/t-settings.json');

const options = {
  options: { debug: true },
  connection: { reconnect: true, secure: true },
  identity: { username, password },
  channels: [defaultChannel, 'dewinblack']
};

let flips = 0;
let adjustableCode = 'XXXX';
let useMessage = true;
let welcome = options.channels.length === 1;
const seenUsers = new Set();

const client = new tmi.Client(options);
client.connect().catch(console.error);

client.on('connected', () => {
  if (welcome) {
    client.say(defaultChannel, 'Have no fear the ChillyBot is HERE!!!');
  }
});

// Command registry
const commands = {
  // Public chat commands
  '!help': () => 'Help -- commands: !callit, !log, !rigged, !cookie, !exc, !rumgone, !fliptable, !homer, !moral, !saying, !joke, !roa, !code',
  '!callit': () => 'Hello IT ... Have you tried turning it off and on again? ... Is it plugged in??',
  '!log': () => `It's log, log... It's big, it's heavy, it's wood... It's log, log, it's better than bad, it's good. Everyone want a log!`,
  '!rigged': () => "It's not rigged ... you just need to get gud!!",
  '!boost': () => 'You are an incredibly sensitive person, who inspires joy-joy feelings in all those around you!!!',
  '!cookie': () => "Today me will live in the moment unless it's unpleasant in which case me will eat a cookie! -- Cookie Monster",
  '!exc': () => 'Excellence is never an accident. It is always the result of high intention, sincere effort and intelligent execution.',
  '!rumgone': () => 'Because it is a vile drink that turns even the most respectable men into complete scoundrels.',
  '!code': () => `The current room code is: ${adjustableCode}`,

  '!fliptable': (args, user) => {
    flips++;
    return `${user.username} has flipped the table ${flips} time(s)`;
  },

  '!homer': (args, user) => {
    player.play('./sounds/homerl.mp3', { mplayer: [] }, (err) => { if (err) console.error(err); });
    return `${user.username} wants a homer laugh`;
  },

  '!moral': () => {
    const pick = morals.morals[_.random(morals.morals.length - 1)];
    return `Wheel of Morality, turn turn turn, tell us the lessons that we must learn. --- ${pick}`;
  },

  '!saying': () => {
    const qt = quotes[_.random(quotes.length - 1)];
    return `${qt.Quote} - ${qt.Author}`;
  },

  '!joke': () => {
    const jk = jokes.jokes[_.random(jokes.jokes.length - 1)];
    return `Joke #${jk.ID} -- ${jk.Joke}`;
  },

  '!roa': () => {
    const roa = rules.rules[_.random(rules.rules.length - 1)];
    return `Here's one of the Rules of Acquisition --- Rule #${roa.Number} --- ${roa.Rule}`;
  },

  // Broadcaster / Admin only commands
  '!setcode': (args, user) => {
    if (user.username !== 'chillyard01' || !args[0]) return null;
    adjustableCode = args[0].toUpperCase();
    return `The new room code has been set to: ${adjustableCode}`;
  },

  '!chaton': (args, user) => {
    if (user.username !== 'chillyard01') return null;
    useMessage = true;
    return 'Userchat enabled';
  },

  '!chatoff': (args, user) => {
    if (user.username !== 'chillyard01') return null;
    useMessage = false;
    return 'Userchat disabled';
  },

  '!togglew': (args, user) => {
    if (user.username !== 'chillyard01') return null;
    welcome = !welcome;
    return `Welcome messages ${welcome ? 'enabled' : 'disabled'}`;
  },

  '!died': (args, user, targetChannel) => {
    if (targetChannel.replace('#', '') === 'chillyard01') {
      player.play('./sounds/mom_died.mp3', { mplayer: [] }, (err) => { if (err) console.error(err); });
    }
    return null;
  },

  '!play': (args, user, targetChannel) => {
    if (user.username === 'chillyard01') {
      if (targetChannel.replace('#', '') === 'chillyard01' && user.username === 'chillyard01') {
        player.play('./sounds/new_tilt2.mp3', { mplayer: [] }, (err) => { if (err) console.error(err); });
      }
      return '!play 4';
    }
    return null;
  },

  '!reqjob': (args, user) => (user.username === 'chillyard01' ? '!request jobjob' : null),
  '!target': (args, user) => (user.username === 'chillyard01' ? '!target @PixelByPixel_Bot' : null),
  '!plinko': (args, user) => (user.username === 'chillyard01' ? '!plinko' : null),
  '!pit': (args, user) => (user.username === 'chillyard01' ? '!pit' : null),
  'chilly135dra': (args, user) => (user.username === 'chillyard01' ? '!play' : null),
};

// Message Dispatcher
client.on('message', (targetChannel, user, message, self) => {
  if (self) return;

  // Track unique active users in memory
  if (!seenUsers.has(user.username)) {
    seenUsers.add(user.username);
    if (welcome) {
      client.say(targetChannel, `*** WELCOME IN ${user.username} ***`);
    }
  }

  const tokens = _.trim(message).split(/\s+/);
  const commandName = tokens[0].toLowerCase();
  const args = tokens.slice(1);

  if (commands[commandName]) {
    const reply = commands[commandName](args, user, targetChannel);
    if (reply && useMessage) {
      client.say(targetChannel, reply);
    }
  }
});