import { describe, expect, it } from 'vitest'

import { execFile } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'

import { type LeakRecord } from '../leak-report/tracker.ts'

const fixture = join(import.meta.dirname, 'fixture')
const vitestCli = join(
  dirname(createRequire(import.meta.url).resolve('vitest/package.json')),
  'vitest.mjs',
)

/** Runs the fixture's six files on two workers and reads the leak report. */
async function fixtureReport(env: Record<string, string> = {}): Promise<LeakRecord[]> {
  const reports = mkdtempSync(join(tmpdir(), 'vitest-leak-report-'))
  await promisify(execFile)(
    process.execPath,
    [vitestCli, 'run', '--root', fixture, '--maxWorkers=2', '--sequence.shuffle.files'],
    { cwd: fixture, env: { ...process.env, ...env, VITEST_LEAK_REPORT: reports } },
  )
  return readdirSync(reports).flatMap((name) =>
    readFileSync(join(reports, name), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as LeakRecord),
  )
}

describe.each([
  ['isolate: false on forks', {}],
  ['the recycling pool', { FIXTURE_RECYCLE: '1' }],
])('with %s', (_, env) => {
  it('reports what each file left for the next file in its process, and what the reset put back', async () => {
    const records = await fixtureReport(env)
    // Six files on two workers: a process runs at least three, so some file
    // starts with nock already loaded and its export recorded.
    const later = records.filter(({ position }) => position > 0)
    expect(later.length).toBeGreaterThan(0)
    for (const { file, next, findings } of later) {
      expect(file).toMatch(/^[a-f]\.leak-spec\.ts$/)
      expect(next).toMatch(/^[a-f]\.leak-spec\.ts$/)
      expect(Object.fromEntries(findings.map(({ path, reset }) => [path, reset]))).toEqual({
        'globalThis.fixtureLeak': false,
        'handles.Timeout': false,
        'node:https.globalAgent.maxSockets': false,
        'npm:nock.back.fixtures': false,
        'process.env.FIXTURE_LEFT_BY': true,
      })
    }
  })
})
