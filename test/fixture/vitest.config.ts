import { ForksPoolWorker } from 'vitest/node'
import { defineConfig } from 'vitest/config'

import { recyclingForksPool } from '../../recyclingForksPool.ts'

export default defineConfig({
  test: {
    root: import.meta.dirname,
    include: ['*.leak-spec.ts'],
    isolate: false,
    // FIXTURE_RECYCLE=1: the pool that replaces a worker by heap; else forks.
    pool:
      process.env.FIXTURE_RECYCLE === '1'
        ? recyclingForksPool({ maxHeapUsed: 1024 ** 3, Worker: ForksPoolWorker })
        : 'forks',
    setupFiles: [
      '../../leak-report/before.ts',
      '../../reset-modules.ts',
      './reset-env.ts',
      '../../leak-report/after.ts',
    ],
  },
})
