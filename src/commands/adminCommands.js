/**
 * [Command Pattern - Broadcaster / Admin Control Commands]
 */
function registerAdminCommands(registry) {
  registry.register({
    name: '!setcode',
    modes: ['HOST'],
    adminOnly: true,
    description: 'Sets the active room code (!setcode ABCD)',
    execute: ({ args, botState }) => {
      if (!args[0]) return null;
      botState.adjustableCode = args[0].toUpperCase();
      return `The new room code has been set to: ${botState.adjustableCode}`;
    },
  });

  registry.register({
    name: '!chaton',
    modes: ['HOST', 'SHADOW'],
    adminOnly: true,
    description: 'Enables bot chat output',
    execute: ({ botState }) => {
      botState.useMessage = true;
      return 'Userchat enabled';
    },
  });

  registry.register({
    name: '!chatoff',
    modes: ['HOST', 'SHADOW'],
    adminOnly: true,
    description: 'Mutes bot chat output',
    execute: ({ botState }) => {
      botState.useMessage = false;
      return null;
    },
  });

  registry.register({
    name: '!togglew',
    modes: ['HOST'],
    adminOnly: true,
    description: 'Toggles automatic chatter welcome messages',
    execute: ({ botState }) => {
      botState.welcome = !botState.welcome;
      return `Welcome messages ${botState.welcome ? 'enabled' : 'disabled'}`;
    },
  });
}

module.exports = registerAdminCommands;
