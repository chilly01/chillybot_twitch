const playSound = require('play-sound');
const path = require('path');

/**
 * [Adapter Pattern]
 * Wraps the third-party `play-sound` library so the rest of the application
 * doesn't depend on file paths, mplayer flags, or callback signatures.
 */
class SoundAdapter {
  constructor(soundsDir = path.join(__dirname, '../../sounds'), enabled = true) {
    this.player = playSound({});
    this.soundsDir = soundsDir;
    this.enabled = enabled;

    // Registry of logical sound keys to MP3 filenames
    this.soundMap = {
      homer: 'homerl.mp3',
      died: 'mom_died.mp3',
      tilt: 'new_tilt2.mp3',
      tilt1: 'new_tilt1.mp3',
      roll: '45secstoroll.mp3',
      cold: 'cold.mp3',
      memories: 'new_memories.mp3',
    };
  }

  /**
   * Plays a sound effect by key or filename.
   * @param {string} soundKey - Key in soundMap (e.g. 'homer') or filename
   */
  play(soundKey) {
    if (!this.enabled) return;

    const fileName = this.soundMap[soundKey] || soundKey;
    const fullPath = path.join(this.soundsDir, fileName);

    this.player.play(fullPath, { mplayer: [] }, (err) => {
      if (err) {
        console.error(`[SoundAdapter] Failed to play "${fileName}":`, err.message || err);
      }
    });
  }
}

module.exports = SoundAdapter;
