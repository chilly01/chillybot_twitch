/**
 * [Command + Chain of Responsibility / Middleware Pattern]
 * Stores command objects with rich metadata (modes, permissions, aliases, description)
 * and runs a middleware pipeline before executing any command.
 */
class CommandRegistry {
  constructor() {
    this.commands = new Map(); // commandName -> CommandObject
    this.middlewares = [];
  }

  /**
   * Registers a middleware function: `async (ctx, next) => { ... }`
   * @param {function} middlewareFn
   */
  use(middlewareFn) {
    this.middlewares.push(middlewareFn);
  }

  /**
   * Registers a command definition.
   * @param {object} commandDef
   * @param {string} commandDef.name - Primary trigger (e.g. '!slots')
   * @param {string[]} [commandDef.aliases] - Additional triggers (e.g. ['!slot'])
   * @param {string[]} [commandDef.modes] - Allowed modes: ['HOST', 'SHADOW']
   * @param {boolean} [commandDef.adminOnly] - True if restricted to broadcaster/admin
   * @param {string[]} [commandDef.allowedUsers] - Specific allowed usernames
   * @param {string} [commandDef.description] - Used to auto-build !help
   * @param {function} commandDef.execute - Handler `async (ctx) => string|null`
   */
  register(commandDef) {
    const primary = commandDef.name.toLowerCase();
    const normalized = {
      aliases: [],
      modes: ['HOST'],
      adminOnly: false,
      allowedUsers: null,
      description: '',
      ...commandDef,
      name: primary,
    };

    this.commands.set(primary, normalized);
    for (const alias of normalized.aliases) {
      this.commands.set(alias.toLowerCase(), normalized);
    }
  }

  /**
   * Retrieves a command by trigger name or alias in O(1) time.
   * @param {string} trigger
   * @returns {object| undefined}
   */
  get(trigger) {
    return this.commands.get(trigger.toLowerCase());
  }

  /**
   * Returns a deduplicated list of registered commands available in a given mode.
   * @param {'HOST'|'SHADOW'} mode
   * @param {boolean} includeAdmin
   * @returns {object[]}
   */
  listCommandsForMode(mode, includeAdmin = false) {
    const unique = new Set(this.commands.values());
    return Array.from(unique).filter((cmd) => {
      if (!cmd.modes.includes(mode)) return false;
      if (!includeAdmin && cmd.adminOnly) return false;
      return true;
    });
  }

  /**
   * Executes a command through the registered Middleware Pipeline.
   * @param {object} context
   * @returns {Promise<string|null>}
   */
  async dispatch(context) {
    const command = this.get(context.commandName);
    if (!command) return null;

    context.command = command;

    let index = -1;
    const runner = async (i) => {
      if (i <= index) throw new Error('next() called multiple times');
      index = i;
      if (i < this.middlewares.length) {
        return this.middlewares[i](context, () => runner(i + 1));
      }
      return command.execute(context);
    };

    return runner(0);
  }
}

module.exports = CommandRegistry;
