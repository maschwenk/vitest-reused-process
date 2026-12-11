# vitest-reused-process

a leak report for Vitest test files that share worker processes (`isolate: false`), for [vitest#11716](https://github.com/vitest-dev/vitest/issues/11716) and [vitest#12236](https://github.com/vitest-dev/vitest/pull/12236).

with `isolate: false`, files share a worker and don't reload their dependencies. typescript-eslint's unit tests run in 28.9s instead of 56.4s with every file isolated ([vitest-reused-process-tseslint](https://github.com/maschwenk/vitest-reused-process-tseslint)), and n8n's `packages/nodes-base` runs in 40.1s instead of 171.6s ([vitest-reused-process-n8n](https://github.com/maschwenk/vitest-reused-process-n8n)). the setup:

- `isolate: false` on `forks`
- `reset-modules.ts` first in `setupFiles`. it only calls `vi.resetModules()`, so each file gets a fresh module graph. Vitest resets mocks after each file on its own
- your own reset files, for state outside the module graph
- optionally, `recyclingForksPool.ts` instead of `forks`. it replaces a worker once its heap after a file passes `maxHeapUsed`. on n8n, 12 workers never replaced peak at 29.5 GiB, vs 13.0 GiB with the pool

packages Vitest externalizes stay loaded until a worker exits, along with globals, built-ins and process listeners, so their state carries between files. n8n needed a reset file for five things before its results matched. `leak-report/` finds what to reset. it only reports and changes nothing.

## leak report

copy `leak-report/` into your repo. it needs Node 22.15+ (`module.registerHooks`) and Vitest 5. list `before.ts` first and `after.ts` last in `setupFiles`, with your resets and setup between them.

```ts
setupFiles: ['./leak-report/before.ts', './reset-modules.ts', './test/reset.ts', './test/setup.ts', './leak-report/after.ts'],
```

```sh
VITEST_LEAK_REPORT=/tmp/leaks vitest run --sequence.shuffle.files
node leak-report/summary.mjs /tmp/leaks
```

without `VITEST_LEAK_REPORT`, both setup files do nothing. the leak report works on `forks` and with the pool (`pnpm test` checks both).

at each file's start, `before.ts` compares the process with how the previous file started, and `after.ts` checks which of those changes your setup files put back. it compares own property descriptors by identity and never calls a getter. it reads globals, built-ins, `process`, `process.env`, listener counts per process event, 20 `node:` modules, and npm package exports 3 levels deep. it also checks array, map and set sizes in those objects, plus how many handles keep the event loop alive. a change is blamed on the file that ran before. a change made while a package first loaded is blamed on that import. each worker writes one JSON line per file. `summary.mjs` ranks paths by how many files left them, in five tables:

- left for the next file, not put back by the reset
- left when a package first loaded in the process
- numbers that only grew
- put back by the reset
- changed at nearly every file (your setup files' own work)

it can't see closure state, module variables behind a getter like `luxon` `Settings.defaultZone`, `unref()`ed timers, or properties added below a built-in's methods like `Object.prototype.toString.call`. on n8n it cost a median 30-32 ms per file.

## n8n

`examples/n8n/run.sh` runs n8n's `packages/nodes-base` (1,880 files) with the setup above and the leak report on, 12 workers, shuffled with seed 101. without n8n's reset file, 503 files fail. `examples/n8n/reset-shared-state.ts` fixes five things. from `results/n8n-forks-seed101/summary.md`:

| what the reset file fixes | in the report |
|---|---|
| `nock.restore()` un-patching `node:http` and `fetch` for the whole process | `node:http {.ClientRequest, .get, .request}`, blamed on 9 files that call it. after the first one in a worker, nock stays off there |
| fake timers left on | `globalThis.Date` replaced by `ClockDate`, blamed on the 12 files that call `vi.useFakeTimers()` and never switch back |
| `snowflake-sdk`'s `moment-timezone` 0.5.48 replacing `moment.tz` | `npm:moment {.tz, .updateOffset}`, under "left when a package first loaded", blamed on the Snowflake tests |
| the `@n8n/di` container | only the `exit` listener its SSH client manager adds each time it's built (`process._events`, 29 files). the container's own map is private |
| `luxon` `Settings.defaultZone` | not found (behind a getter) |

the report also found two leaks the reset file misses. `credentials/common/aws/system-credentials-sdk.test.ts` and `system-credentials-utils.test.ts` set `global.fetch = vi.fn()` at the top of the file and never put it back.

with `--with-reset`, all 1,880 files pass, and the rows the reset file covers move to "put back by the reset". the first table still has the two `fetch` mocks, `handles.Timeout` (mostly short-lived timers active when the report reads the process), lazy caches for `iconv-lite` encodings and `moment-timezone` zones, and `nock` interceptor state the reset file rebuilds. with `--recycle`, that run took 46.3s with the report on vs 42.9s with `--no-report`.

```sh
examples/n8n/run.sh                                        # what n8n's files leave behind
examples/n8n/run.sh --with-reset                           # plus the reset file: what it puts back
examples/n8n/run.sh --with-reset --recycle                 # replace workers by heap
examples/n8n/run.sh --with-reset --recycle --no-report     # the same run without the report, to time it
```

needs `git`, Node 26+, `pnpm` 12.4+ (Node 26 no longer bundles corepack), and ~32 GiB memory at 12 workers, or ~16 GiB with `--recycle`. results from a fresh AWS m8g.4xlarge (Ubuntu 24.04, Node 26.13.0) are in `results/`.
