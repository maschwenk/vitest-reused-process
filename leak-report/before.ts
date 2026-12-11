// List first in `setupFiles`: records the process before any reset or setup
// runs for this file. A no-op unless VITEST_LEAK_REPORT names a directory.
import { leakTracker } from './tracker.ts'

leakTracker()?.beforeReset()
