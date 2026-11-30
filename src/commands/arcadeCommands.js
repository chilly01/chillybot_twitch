/**
 * [Command Pattern - Host Mode Interactive Arcade & Event Commands]
 * Connects chat commands to the ArcadeService (Slots, CoinFlip)
 * and ChatEventManager (Word Scramble, Co-op Boss Heist).
 */
function registerArcadeCommands(registry, { playerRepo, arcadeService, eventManager }) {
  registry.register({
    name: '!chips',
    aliases: ['!points', '!balance'],
    modes: ['HOST'],
    description: 'Checks your ChillyChips balance',
    execute: async ({ user }) => {
      const balance = await playerRepo.getBalance(user.username);
      return `@${user.username} has ${balance} ChillyChips!`;
    },
  });

  registry.register({
    name: '!slots',
    aliases: ['!slot'],
    modes: ['HOST'],
    description: 'Spins the ChillyBot slot machine (!slots [bet|all])',
    execute: async ({ user, args }) => {
      return arcadeService.playWagerGame('slots', user.username, args[0]);
    },
  });

  registry.register({
    name: '!flipcoin',
    aliases: ['!flip', '!coinflip'],
    modes: ['HOST'],
    description: 'Flips a 50/50 coin for ChillyChips (!flipcoin [bet|all])',
    execute: async ({ user, args }) => {
      return arcadeService.playWagerGame('coinflip', user.username, args[0]);
    },
  });

  registry.register({
    name: '!scramble',
    modes: ['HOST'],
    description: 'Starts or checks a Word Scramble chat challenge for ChillyChips',
    execute: ({ channel }) => {
      return eventManager.startScramble(channel, 500);
    },
  });

  registry.register({
    name: '!heist',
    aliases: ['!raid'],
    modes: ['HOST'],
    description: 'Starts or joins a co-op Chilly Vault Heist (!heist [bet])',
    execute: async ({ channel, user, args, say }) => {
      return eventManager.joinOrStartHeist(channel, user.username, args[0], say);
    },
  });

  registry.register({
    name: '!addchips',
    aliases: ['!add'],
    modes: ['HOST'],
    adminOnly: true,
    description: 'Admin command to grant ChillyChips (!addchips <user> [amount])',
    execute: async ({ args }) => {
      const targetUser = args[0] ? args[0].replace('@', '') : null;
      const amount = args[1] ? parseInt(args[1], 10) : 1000;
      if (!targetUser || isNaN(amount)) {
        return 'Usage: !addchips <username> [amount]';
      }
      const newBal = await playerRepo.updateBalance(targetUser, amount);
      return `@${targetUser} received ${amount} ChillyChips! New balance: ${newBal} ChillyChips.`;
    },
  });
}

module.exports = registerArcadeCommands;
