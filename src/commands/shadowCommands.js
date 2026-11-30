/**
 * [Command Pattern - Shadow & Marble Companion Commands]
 * Active in both SHADOW Mode (other streams) and HOST Mode (your stream).
 * Triggered by you (chillyard01) or trusted marble triggers (rngenccombo)
 * to drop marbles, pick targets, or request games.
 */
function registerShadowCommands(registry, soundAdapter) {
  registry.register({
    name: '!play',
    modes: ['HOST', 'SHADOW'],
    allowedUsers: ['chillyard01', 'rngenccombo'],
    description: 'Drops a marble into the race (!play 4)',
    execute: ({ user, channel }) => {
      const cleanChan = channel.replace('#', '').toLowerCase();
      if (cleanChan === 'chillyard01' && user.username.toLowerCase() === 'chillyard01') {
        soundAdapter.play('tilt');
      }
      return '!play 4';
    },
  });

  registry.register({
    name: 'chilly135dra',
    modes: ['HOST', 'SHADOW'],
    adminOnly: true,
    description: 'Emote trigger to drop a marble (!play)',
    execute: () => '!play',
  });

  registry.register({
    name: '!plinko',
    modes: ['HOST', 'SHADOW'],
    adminOnly: true,
    description: 'Echoes !plinko in chat',
    execute: () => '!plinko',
  });

  registry.register({
    name: '!pit',
    modes: ['HOST', 'SHADOW'],
    adminOnly: true,
    description: 'Echoes !pit in chat',
    execute: () => '!pit',
  });

  registry.register({
    name: '!target',
    modes: ['HOST', 'SHADOW'],
    adminOnly: true,
    description: 'Targets @PixelByPixel_Bot (or custom target arg)',
    execute: ({ args }) => {
      const targetName = args[0] || '@PixelByPixel_Bot';
      return `!target ${targetName}`;
    },
  });

  registry.register({
    name: '!reqjob',
    modes: ['HOST', 'SHADOW'],
    adminOnly: true,
    description: 'Requests JobJob game',
    execute: () => '!request jobjob',
  });
}

module.exports = registerShadowCommands;
