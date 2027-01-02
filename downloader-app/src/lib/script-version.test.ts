import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import source from './list-script.js?raw'
import { SCRIPT_VERSION } from './script-version'

/** Of the script as it is in the current version. */
const FINGERPRINT = '08d615c120f70a06'

// Who keeps a copy of the script only knows that it is old by its number.
it('should have a new number whenever the script changes', () => {
  const text = source.replace(/\r\n/g, '\n')
  const fingerprint = createHash('sha256').update(text).digest('hex').slice(0, 16)

  expect(
    { version: SCRIPT_VERSION, fingerprint },
    'The script changed: raise its VERSION, then update both values here.',
  ).toEqual({ version: 3, fingerprint: FINGERPRINT })
})
