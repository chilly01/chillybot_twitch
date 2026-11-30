/**
 * [State Pattern - Concrete State: Shadow Mode]
 * Handles incoming chat messages when ChillyBot is shadowing you in other streamers' channels.
 * Features:
 *  - Quiet by default (never sends auto-welcome messages or unprompted spam)
 *  - Executes only commands explicitly marked with 'SHADOW' mode
 *  - Restricts Shadow Mode triggers to the broadcaster (chillyard01) or trusted triggers
 *    so random viewers in another streamer's chat cannot spam your bot
 */
class ShadowMode {
  /**
   * @param {object} deps
   * @param {import('../core/CommandRegistry')} deps.registry
   * @param {object} deps.botState
   */
  constructor({ registry, botState }) {
    this.modeName = 'SHADOW';
    this.registry = registry;
    this.botState = botState;
  }

  /**
   * Handles a chat message in Shadow Mode.
   * @param {object} params
   * @param {string} params.channel
   * @param {object} params.user
   * @param {string} params.message
   * @param {function(string): void} params.say
   */
  async handleMessage({ channel, user, message, say }) {
    const tokens = message.trim().split(/\s+/);
    const commandName = tokens[0].toLowerCase();
    const args = tokens.slice(1);

    const reply = await this.registry.dispatch({
      mode: this.modeName,
      channel,
      user,
      message,
      commandName,
      args,
      say,
      botState: this.botState,
    });

    if (reply && this.botState.useMessage) {
      say(reply);
    }
  }
}

module.exports = ShadowMode;
