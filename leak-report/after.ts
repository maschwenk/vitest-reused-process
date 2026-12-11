// List last in `setupFiles`: records the process again after your resets and
// setup ran, and writes what the previous file in this process left behind.
import { leakTracker } from './tracker.ts'

leakTracker()?.afterReset()
