import script from './list-script.js?raw'

/** Written only in the script, which is copied as text and can import nothing. */
export const SCRIPT_VERSION = Number(/const VERSION = (\d+)/.exec(script)?.[1])
