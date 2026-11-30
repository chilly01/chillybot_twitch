const _ = require('lodash');
const morals = require('../../data/w-morals.json');
const rules = require('../../data/rulesofaccu.json');
const jokes = require('../../data/jokes.json');
const quotes = require('../../data/quotes.json');

/**
 * [Command Pattern - Fun & Soundboard Commands]
 * Selected fun commands (!joke, !roa, !moral, !saying) work in BOTH Host and Shadow mode
 * (in Shadow mode, middleware restricts them to chillyard01 so random chatters can't spam).
 * Soundboard & stream-specific commands stay in Host mode.
 */
function registerFunCommands(registry, soundAdapter) {
  // Available in BOTH Host Mode (for everyone) and Shadow Mode (when triggered by chillyard01)
  registry.register({
    name: '!moral',
    modes: ['HOST', 'SHADOW'],
    description: 'Spins the Wheel of Morality',
    execute: () => {
      const pick = _.sample(morals.morals);
      return `Wheel of Morality, turn turn turn, tell us the lessons that we must learn. --- ${pick}`;
    },
  });

  registry.register({
    name: '!roa',
    modes: ['HOST', 'SHADOW'],
    description: 'Quotes a Ferengi Rule of Acquisition',
    execute: () => {
      const roa = _.sample(rules.rules);
      return `Here's one of the Rules of Acquisition --- Rule #${roa.Number} --- ${roa.Rule}`;
    },
  });

  registry.register({
    name: '!joke',
    modes: ['HOST', 'SHADOW'],
    description: 'Tells a random joke',
    execute: () => {
      const jk = _.sample(jokes.jokes);
      return `Joke #${jk.ID} -- ${jk.Joke}`;
    },
  });

  registry.register({
    name: '!saying',
    modes: ['HOST', 'SHADOW'],
    description: 'Shares an inspirational quote',
    execute: () => {
      const qt = _.sample(quotes);
      return `${qt.Quote} - ${qt.Author}`;
    },
  });

  // Host Mode Only Fun & Soundboard Commands
  registry.register({
    name: '!help',
    aliases: ['!commands'],
    modes: ['HOST'],
    description: 'Lists available chat commands',
    execute: ({ mode }) => {
      const available = registry.listCommandsForMode(mode, false).map((c) => c.name);
      return `ChillyBot Commands: ${available.join(', ')}`;
    },
  });

  registry.register({
    name: '!callit',
    modes: ['HOST'],
    description: 'IT Crowd tech support response',
    execute: () => 'Hello IT ... Have you tried turning it off and on again? ... Is it plugged in??',
  });

  registry.register({
    name: '!log',
    modes: ['HOST'],
    description: 'Ren & Stimpy Log song',
    execute: () =>
      `It's log, log... It's big, it's heavy, it's wood... It's log, log, it's better than bad, it's good. Everyone want a log!`,
  });

  registry.register({
    name: '!rigged',
    modes: ['HOST'],
    description: 'Reminds chat to git gud',
    execute: () => "It's not rigged ... you just need to get gud!!",
  });

  registry.register({
    name: '!boost',
    modes: ['HOST'],
    description: 'Gives a positive affirmation',
    execute: () => 'You are an incredibly sensitive person, who inspires joy-joy feelings in all those around you!!!',
  });

  registry.register({
    name: '!cookie',
    modes: ['HOST'],
    description: 'Cookie Monster wisdom',
    execute: () =>
      "Today me will live in the moment unless it's unpleasant in which case me will eat a cookie! -- Cookie Monster",
  });

  registry.register({
    name: '!exc',
    modes: ['HOST'],
    description: 'Excellence quote',
    execute: () =>
      'Excellence is never an accident. It is always the result of high intention, sincere effort and intelligent execution.',
  });

  registry.register({
    name: '!rumgone',
    modes: ['HOST'],
    description: 'Why is the rum gone?',
    execute: () => 'Because it is a vile drink that turns even the most respectable men into complete scoundrels.',
  });

  registry.register({
    name: '!fliptable',
    modes: ['HOST'],
    description: 'Flips the table and increments session counter',
    execute: ({ user, botState }) => {
      botState.flips++;
      return `${user.username} has flipped the table ${botState.flips} time(s)`;
    },
  });

  registry.register({
    name: '!homer',
    modes: ['HOST'],
    description: 'Plays Homer laugh sound effect',
    execute: ({ user }) => {
      soundAdapter.play('homer');
      return `${user.username} wants a homer laugh`;
    },
  });

  registry.register({
    name: '!died',
    modes: ['HOST'],
    description: 'Plays mom_died sound alert on Host stream',
    execute: () => {
      soundAdapter.play('died');
      return null;
    },
  });

  registry.register({
    name: '!code',
    modes: ['HOST'],
    description: 'Displays the current room code',
    execute: ({ botState }) => `The current room code is: ${botState.adjustableCode}`,
  });
}

module.exports = registerFunCommands;
