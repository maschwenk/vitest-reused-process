import nock from 'nock'
import { it } from 'vitest'

import https from 'node:https'

declare global {
  // eslint-disable-next-line no-var
  var fixtureLeak: { file: string } | undefined
}

/**
 * A test that leaves one of each kind of state the tracker records, with
 * values of its own, so whichever file runs next sees them changed: a Node
 * module's object, a package's export, a global, `process.env` (which
 * reset-env.ts puts back) and a timer.
 */
export const leaveStateTest = (file: string): void => {
  it(`leaves state behind from ${file}`, () => {
    https.globalAgent.maxSockets = 1000 + file.charCodeAt(0)
    nock.back.fixtures = `/fixtures/${file}`
    globalThis.fixtureLeak = { file }
    process.env.FIXTURE_LEFT_BY = file
    setInterval(() => undefined, 3_600_000)
  })
}
