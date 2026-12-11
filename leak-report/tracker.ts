/**
 * Report-only tracking of the process state a test file leaves for the next
 * file in a reused worker process. Off unless VITEST_LEAK_REPORT names a
 * directory; then every worker appends one JSON line per file to a file there,
 * and `summary.mjs` reads them.
 *
 * Each file's setup records the process twice: before the harness puts the
 * process back (`beforeReset`) and after (`afterReset`). Comparing the first
 * with the previous file's second gives what the previous file left behind;
 * comparing it with this file's second says which of those the reset put back.
 *
 * What it records, by own property descriptor (values by identity; no getter
 * runs), so a replaced function or object counts and an edited one does not:
 * - globals and the shared built-ins (`Date.now`, `console.error`);
 * - `process` and `process.env`, and listeners per process event;
 * - Node's built-in modules (`node:http.globalAgent.keepAlive`);
 * - what each npm package loaded through Node exports, three levels deep
 *   (`axios.defaults.adapter`, moment's `defaultZone`, `mongoose.models`):
 *   these load once per process, so every file shares them;
 * - the sizes of arrays, maps and sets among those, and how many of each kind
 *   of handle keeps the event loop alive (`process.getActiveResourcesInfo()`).
 *
 * State held only in a package's closures is invisible to it.
 */
import { vi } from 'vitest'

import { appendFileSync, mkdirSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { types } from 'node:util'

export const LEAK_REPORT_ENV = 'VITEST_LEAK_REPORT'

/** One property as the tracker read it: by identity, or per-event counts. */
type Entry =
  | { value: unknown }
  | { get: unknown; set: unknown }
  | { listeners: string }

/** What the previous file left that differs at this file's start. */
export interface LeakFinding {
  path: string
  /** The object the path starts from: `globalThis`, `node:http`, `npm:axios`. */
  root: string
  change: 'replaced' | 'added' | 'removed' | 'resized' | 'listeners'
  /** For added or removed keys grouped under `path`: how many. */
  keys?: number
  /** For grouped keys: the first few. */
  sample?: string[]
  before?: string
  after?: string
  /** The new value is a Vitest mock or spy. */
  mock?: boolean
  /** The reset put it back before this file's own setup ran. */
  reset: boolean
}

export interface LeakRecord {
  /** The file that left the findings. */
  file: string
  /** The file that started after it in the same process. */
  next: string
  /** How many files ran before `file` in this process. */
  position: number
  pid: number
  findings: LeakFinding[]
  /** Packages Node first loaded while `file` ran, whose import may explain findings. */
  loaded: string[]
  /** Time the tracker took at `next`'s start, before and after the reset. */
  trackerMs: number
  /** Properties it compared before the reset. */
  props: number
  roots: number
  /** In each process's first record: the roots with the most properties. */
  rootProps?: Array<[string, number]>
}

interface PackageEntry {
  name: string
  dir: string
  /** The file within the package. */
  file: string
  /** `npm:<name>` for the package's main file, else with the file's path. */
  label?: string
  path: string
  /** `module` once Node loaded it as ESM; CommonJS is read from the cache. */
  format?: string
  namespace?: object
  /** Failed reads of its namespace; it is skipped after a few. */
  misses: number
}

interface TrackerState {
  out: string
  root: string
  now: () => number
  depth: number
  packages: Map<string, PackageEntry>
  labels: Set<string>
  /** `beforeReset` ran for the current file and `afterReset` hasn't. */
  started: boolean
}

// A registered symbol, so every file's copy of this module finds the same
// tracker when Vitest evaluates it again per file.
const stateKey = Symbol.for('vitest-reused-process:leak-tracker')
const holder = globalThis as typeof globalThis & { [stateKey]?: TrackerState }

const MAX_KEYS = 2_000

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/
const segment = (key: PropertyKey): string =>
  typeof key === 'symbol'
    ? `[${key.toString()}]`
    : IDENTIFIER.test(String(key))
      ? `.${String(key)}`
      : `[${JSON.stringify(String(key))}]`

// Vitest's and the tracker's own per-file state.
const ownedByHarness = (key: PropertyKey): boolean =>
  typeof key === 'symbol'
    ? key === stateKey ||
      /^(?:\$\$jest|vitest|tinyspy)/.test(
        key.description ?? ''
      )
    : /^__vitest|^VITEST_/.test(String(key))

// Vitest's own dependencies load before any file and change as it runs them.
const VITEST_PACKAGE =
  /^(?:vitest|vite|@vitest\/.+|chai|tinyspy|tinyrainbow|tinybench|tinypool|tinyexec|tinyglobby|loupe|pathval|assertion-error|deep-eql|check-error|magic-string|es-module-lexer|std-env|expect-type|pathe|picomatch|obug|birpc|flatted|@jridgewell\/.+|estree-walker|@sinonjs\/.+|@swc\/.+|unplugin|unplugin-swc|buildkite-test-collector)$/

const NODE_MODULES = '/node_modules/'

/** The package a file under node_modules belongs to: its name and directory. */
function packageOf(
  path: string
): { name: string; dir: string; file: string } | undefined {
  const at = path.lastIndexOf(NODE_MODULES)
  if (at < 0) return undefined
  const rest = path.slice(at + NODE_MODULES.length).split('/')
  const nameParts = rest[0]?.startsWith('@') ? 2 : 1
  const name = rest.slice(0, nameParts).join('/')
  return {
    name,
    dir: path.slice(0, at + NODE_MODULES.length) + name,
    file: rest.slice(nameParts).join('/'),
  }
}

const BUILTINS = [
  'node:http',
  'node:https',
  'node:net',
  'node:tls',
  'node:dns',
  'node:fs',
  'node:child_process',
  'node:events',
  'node:util',
  'node:crypto',
  'node:stream',
  'node:timers',
  'node:url',
  'node:zlib',
  'node:os',
  'node:async_hooks',
  'node:diagnostics_channel',
  'node:worker_threads',
  'node:perf_hooks',
  'node:buffer',
]

const CONSTRUCTORS: ReadonlyArray<[string, { prototype: object }]> = [
  ['Object', Object],
  ['Function', Function],
  ['Array', Array],
  ['String', String],
  ['Number', Number],
  ['Boolean', Boolean],
  ['Symbol', Symbol],
  ['BigInt', BigInt],
  ['Promise', Promise],
  ['Map', Map],
  ['Set', Set],
  ['WeakMap', WeakMap],
  ['WeakSet', WeakSet],
  ['WeakRef', WeakRef],
  ['RegExp', RegExp],
  ['Date', Date],
  ['Error', Error],
  ['TypeError', TypeError],
  ['URL', URL],
  ['URLSearchParams', URLSearchParams],
  ['Buffer', Buffer],
]
const INTRINSICS: ReadonlyArray<[string, object]> = [
  ...CONSTRUCTORS.flatMap(([name, constructor]): Array<[string, object]> => [
    [name, constructor],
    [`${name}.prototype`, constructor.prototype],
  ]),
  ['Math', Math],
  ['JSON', JSON],
  ['Reflect', Reflect],
  ['Intl', Intl],
  ['console', console],
]

// Function own properties every function has and no test replaces.
const FUNCTION_KEYS = new Set<PropertyKey>([
  'length',
  'name',
  'arguments',
  'caller',
])

const objectLike = (value: unknown): value is object =>
  (typeof value === 'object' && value !== null) || typeof value === 'function'

// Opaque to the walk: their contents are not properties, or reading them
// costs more than it tells.
const opaque = (value: object): boolean =>
  types.isProxy(value) ||
  types.isPromise(value) ||
  types.isRegExp(value) ||
  types.isDate(value) ||
  types.isAnyArrayBuffer(value) ||
  ArrayBuffer.isView(value) ||
  types.isWeakMap(value) ||
  types.isWeakSet(value) ||
  types.isModuleNamespaceObject(value) ||
  value instanceof WeakRef

const sizeOf = (value: unknown): number | undefined =>
  Array.isArray(value)
    ? value.length
    : types.isMap(value) || types.isSet(value)
      ? value.size
      : undefined

/** Per event, how many listeners an emitter's `_events` holds. */
function listenerCounts(events: object): string {
  const counts: string[] = []
  for (const key of Reflect.ownKeys(events)) {
    const listeners: unknown = Reflect.getOwnPropertyDescriptor(
      events,
      key
    )?.value
    const count = Array.isArray(listeners)
      ? listeners.length
      : listeners
        ? 1
        : 0
    if (count) counts.push(`${String(key)}:${count}`)
  }
  return counts.sort().join(',')
}

const requireHere = createRequire(import.meta.url)

/** Records which packages a module outside each one loads. */
function trackPackages(state: TrackerState): void {
  const note = (url: string, parentURL: string | undefined): void => {
    if (state.packages.has(url) || !url.startsWith('file:')) return
    const path = fileURLToPath(url)
    const pkg = packageOf(path)
    if (!pkg || VITEST_PACKAGE.test(pkg.name)) return
    // A package's own files importing each other.
    if (parentURL?.startsWith('file:')) {
      const parent = fileURLToPath(parentURL)
      if (parent.startsWith(`${pkg.dir}/`)) return
    }
    state.packages.set(url, { ...pkg, path, misses: 0 })
  }

  // CommonJS packages that loaded before this: a package's main file.
  for (const path of Object.keys(requireHere.cache)) {
    const pkg = packageOf(path)
    if (!pkg || VITEST_PACKAGE.test(pkg.name)) continue
    try {
      const main = createRequire(join(pkg.dir, 'package.json')).resolve(
        pkg.name
      )
      if (main === path) note(pathToFileURL(path).href, undefined)
    } catch {
      // A package that can't resolve itself by name.
    }
  }

  registerHooks({
    resolve(specifier, context, nextResolve) {
      const result = nextResolve(specifier, context)
      note(result.url, context.parentURL)
      return result
    },
    load(url, context, nextLoad) {
      const result = nextLoad(url, context)
      const entry = state.packages.get(url)
      if (entry && !entry.format) entry.format = String(result.format)
      return result
    },
  })
}

// Outside the resolve hook: resolving there would run the hook again.
function labelFor(state: TrackerState, entry: PackageEntry): string {
  let main: string | undefined
  try {
    main = createRequire(join(entry.dir, 'package.json')).resolve(entry.name)
  } catch {
    // ESM-only, or a package that can't resolve itself by name.
  }
  const base =
    main === join(entry.dir, entry.file)
      ? `npm:${entry.name}`
      : `npm:${entry.name}/${entry.file}`
  let label = base
  for (let copy = 2; state.labels.has(label); copy++) label = `${base}#${copy}`
  state.labels.add(label)
  return label
}

// Node's own bookkeeping on `process`: its IPC channel's buffers (symbol
// keys) and the builtins it has loaded so far. `env` is a root of its own.
const processInternal = (key: PropertyKey): boolean =>
  typeof key === 'symbol' ||
  key === 'env' ||
  key === 'mainModule' ||
  key === 'moduleLoadList'

/** One own property as it was read, and the record of the object it held. */
interface Slot {
  entry: Entry
  /** The array's, map's or set's size, when the value is one. */
  size?: number
  child?: ObjectRecord
}

/** One object the tracker read: its own properties as they were. */
interface ObjectRecord {
  target: object
  /** From the root: '' for the root itself, else like `.defaults.adapter`. */
  path: string
  /** Levels read from here down, this object's own properties included. */
  depth: number
  parent?: ObjectRecord
  skipKey?: (key: PropertyKey) => boolean
  /** Set instead of keys and slots for an object with over MAX_KEYS keys. */
  count?: number
  keys: PropertyKey[]
  slots: Slot[]
}

interface RootRecord {
  label: string
  object: ObjectRecord
  /** The package whose exports this root is, which Node may load afresh. */
  pkg?: PackageEntry
}

/** A property that differs from its record. */
interface Change {
  root: RootRecord
  record: ObjectRecord
  /** `undefined` for the count of an object with over MAX_KEYS keys. */
  key: PropertyKey | undefined
  change: LeakFinding['change']
  before?: Entry
  after?: Entry
  beforeSize?: number
  afterSize?: number
}

const entryOf = (key: PropertyKey, descriptor: PropertyDescriptor): Entry => {
  if (!('value' in descriptor)) {
    // Kept for their identity only; never called.
    return {
      get: Reflect.get(descriptor, 'get'),
      set: Reflect.get(descriptor, 'set'),
    }
  }
  const { value } = descriptor as { value: unknown }
  return key === '_events' && objectLike(value)
    ? { listeners: listenerCounts(value) }
    : { value }
}

const sameEntry = (a: Entry | undefined, b: Entry | undefined): boolean => {
  if (!a || !b) return a === b
  if ('value' in a) return 'value' in b && Object.is(a.value, b.value)
  if ('listeners' in a) return 'listeners' in b && a.listeners === b.listeners
  return 'get' in b && Object.is(a.get, b.get) && Object.is(a.set, b.set)
}

const descriptorOf = (
  target: object,
  key: PropertyKey
): PropertyDescriptor | undefined => {
  try {
    return Reflect.getOwnPropertyDescriptor(target, key)
  } catch {
    // A namespace's binding still in its temporal dead zone.
    return undefined
  }
}

/** The own keys the tracker reads, or undefined when they can't be listed. */
function ownKeys(record: ObjectRecord): PropertyKey[] | undefined {
  let keys: PropertyKey[]
  try {
    keys = Reflect.ownKeys(record.target)
  } catch {
    return undefined
  }
  const isFunction = typeof record.target === 'function'
  return keys.filter(
    (key) =>
      !(isFunction && FUNCTION_KEYS.has(key)) &&
      key !== '_eventsCount' &&
      !record.skipKey?.(key)
  )
}

class Reader {
  constructor(
    /** Objects some record already reads, so each is read under one path. */
    readonly visited: WeakSet<object>,
    private readonly prototypes: boolean
  ) {}

  object(
    target: object,
    path: string,
    depth: number,
    parent?: ObjectRecord,
    skipKey?: (key: PropertyKey) => boolean
  ): ObjectRecord {
    const record: ObjectRecord = {
      target,
      path,
      depth,
      parent,
      skipKey,
      keys: [],
      slots: [],
    }
    this.fill(record)
    return record
  }

  /** Reads `record.target`'s own properties into `record`. */
  fill(record: ObjectRecord): void {
    record.keys = []
    record.slots = []
    record.count = undefined
    const keys = ownKeys(record)
    if (!keys) return
    if (keys.length > MAX_KEYS) {
      record.count = keys.length
      return
    }
    const isFunction = typeof record.target === 'function'
    for (const key of keys) {
      const descriptor = descriptorOf(record.target, key)
      if (!descriptor) continue
      const entry = entryOf(key, descriptor)
      const slot: Slot = { entry }
      record.keys.push(key)
      record.slots.push(slot)
      if (!('value' in entry)) continue
      const { value } = entry
      slot.size = sizeOf(value)
      if (
        slot.size !== undefined ||
        record.depth <= 1 ||
        !objectLike(value) ||
        this.visited.has(value) ||
        (key === 'prototype' && isFunction && !this.prototypes) ||
        opaque(value)
      ) {
        continue
      }
      this.visited.add(value)
      slot.child = this.object(
        value,
        record.path + segment(key),
        record.depth - 1,
        record
      )
    }
  }

  /** Forgets what `record` read below it, before reading it again. */
  forget(record: ObjectRecord): void {
    for (const slot of record.slots) {
      if (!slot.child) continue
      this.visited.delete(slot.child.target)
      this.forget(slot.child)
    }
  }
}

/**
 * Compares `record` with the live object it read, depth first, and returns
 * how many properties it compared. Doesn't look below a replaced value.
 */
function check(root: RootRecord, record: ObjectRecord, out: Change[]): number {
  const keys = ownKeys(record)
  if (!keys) return 0
  if (record.count !== undefined) {
    if (keys.length !== record.count) {
      out.push({
        root,
        record,
        key: undefined,
        change: 'resized',
        beforeSize: record.count,
        afterSize: keys.length,
      })
    }
    return 1
  }
  let compared = 0
  let index: Map<PropertyKey, number> | undefined
  const seen = new Uint8Array(record.keys.length)
  for (const [i, key] of keys.entries()) {
    const at =
      record.keys[i] === key
        ? i
        : ((index ??= new Map(record.keys.map((k, n) => [k, n]))).get(key) ??
          -1)
    const descriptor = descriptorOf(record.target, key)
    if (!descriptor) continue
    compared++
    if (at < 0) {
      out.push({
        root,
        record,
        key,
        change: 'added',
        after: entryOf(key, descriptor),
      })
      continue
    }
    seen[at] = 1
    const slot = record.slots[at] as Slot
    const live = entryOf(key, descriptor)
    if (!sameEntry(slot.entry, live)) {
      out.push({
        root,
        record,
        key,
        change: 'listeners' in slot.entry ? 'listeners' : 'replaced',
        before: slot.entry,
        after: live,
      })
      continue
    }
    if (slot.size !== undefined && 'value' in live) {
      const size = sizeOf(live.value)
      if (size !== slot.size) {
        out.push({
          root,
          record,
          key,
          change: 'resized',
          beforeSize: slot.size,
          afterSize: size,
        })
      }
    }
    if (slot.child) compared += check(root, slot.child, out)
  }
  for (const [at, key] of record.keys.entries()) {
    if (seen[at]) continue
    out.push({
      root,
      record,
      key,
      change: 'removed',
      before: (record.slots[at] as Slot).entry,
    })
  }
  return compared
}

const pathOf = (change: Change): string =>
  change.root.label +
  change.record.path +
  (change.key === undefined
    ? '.[[keys]]'
    : segment(change.key) +
      (change.change === 'resized' && change.beforeSize !== undefined
        ? '.[[size]]'
        : ''))

const constructorName = (value: object): string => {
  try {
    const name: unknown = Reflect.getPrototypeOf(value)?.constructor?.name
    return typeof name === 'string' ? name : 'null'
  } catch {
    return 'unknown'
  }
}

const describeValue = (value: unknown): string => {
  if (typeof value === 'function') {
    return `[function ${value.name || 'anonymous'}]`
  }
  if (objectLike(value)) return `[object ${constructorName(value)}]`
  const text = typeof value === 'string' ? JSON.stringify(value) : String(value)
  return text.length > 80 ? `${text.slice(0, 77)}...` : text
}

const describeEntry = (entry: Entry | undefined): string | undefined => {
  if (!entry) return undefined
  if ('value' in entry) return describeValue(entry.value)
  if ('listeners' in entry) return entry.listeners
  return `[accessor get=${describeValue(entry.get)} set=${describeValue(entry.set)}]`
}

const HANDLES = 'handles'

const countHandles = (): Map<string, number> => {
  const counts = new Map<string, number>()
  for (const type of process.getActiveResourcesInfo()) {
    counts.set(type, (counts.get(type) ?? 0) + 1)
  }
  return counts
}

// Each new global and variable is a finding of its own.
const UNGROUPED = new Set(['globalThis', 'process.env'])

/**
 * The findings for what changed since the previous file's start (`changes`,
 * read before the reset), each marked as reset when the process after the
 * reset (`afterReset`) holds the previous value again, or a value the
 * harness wrote: either way the next file doesn't see what this one left.
 */
function findings(changes: Change[], afterReset: Change[]): LeakFinding[] {
  const still = new Map<ObjectRecord, Map<PropertyKey | undefined, Change>>()
  for (const change of afterReset) {
    let byKey = still.get(change.record)
    if (!byKey) still.set(change.record, (byKey = new Map()))
    byKey.set(change.key, change)
  }
  const isReset = (change: Change): boolean => {
    const left = still.get(change.record)?.get(change.key)
    if (!left) return true
    return change.change === 'resized'
      ? left.afterSize !== change.afterSize
      : !sameEntry(left.after, change.after)
  }

  const out: LeakFinding[] = []
  const groups = new Map<string, Change[]>()
  const ids = new Map<ObjectRecord, number>()
  for (const change of changes) {
    if (
      (change.change === 'added' || change.change === 'removed') &&
      !UNGROUPED.has(change.root.label)
    ) {
      if (!ids.has(change.record)) ids.set(change.record, ids.size)
      const key = `${change.change}\0${ids.get(change.record)}`
      const group = groups.get(key)
      if (group) group.push(change)
      else groups.set(key, [change])
      continue
    }
    const after =
      change.after && 'value' in change.after ? change.after.value : undefined
    out.push({
      path: pathOf(change),
      root: change.root.label,
      change: change.change,
      before:
        change.beforeSize !== undefined
          ? String(change.beforeSize)
          : describeEntry(change.before),
      after:
        change.afterSize !== undefined
          ? String(change.afterSize)
          : describeEntry(change.after),
      ...(typeof after === 'function' && vi.isMockFunction(after)
        ? { mock: true }
        : {}),
      reset: isReset(change),
    })
  }
  for (const group of groups.values()) {
    const [first] = group
    if (!first) continue
    if (group.length === 1) {
      out.push({
        path: pathOf(first),
        root: first.root.label,
        change: first.change,
        before: describeEntry(first.before),
        after: describeEntry(first.after),
        reset: isReset(first),
      })
      continue
    }
    out.push({
      path: first.root.label + first.record.path,
      root: first.root.label,
      change: first.change,
      keys: group.length,
      sample: group
        .slice(0, 3)
        .map(({ key }) => (key === undefined ? '' : segment(key))),
      reset: group.every(isReset),
    })
  }
  return out.sort((a, b) => a.path.localeCompare(b.path))
}

/** Handle types that more of keep the event loop alive than before. */
function handleGrowth(
  before: Map<string, number>,
  after: Map<string, number>,
  afterReset: Map<string, number>
): LeakFinding[] {
  const out: LeakFinding[] = []
  for (const [type, now] of after) {
    const was = before.get(type) ?? 0
    if (now <= was) continue
    out.push({
      path: `${HANDLES}.${type}`,
      root: HANDLES,
      change: 'resized',
      before: String(was),
      after: String(now),
      reset: (afterReset.get(type) ?? 0) <= was,
    })
  }
  return out
}

/** A package's exports as Node holds them now, when it has loaded them. */
function exportsOf(entry: PackageEntry): object | undefined {
  const cached = requireHere.cache[entry.path]
  if (cached?.loaded) {
    return objectLike(cached.exports) ? cached.exports : undefined
  }
  if (entry.format !== 'module' || entry.misses >= 3) return undefined
  // Node's own require, which Vitest doesn't rewrite as it does import(),
  // gives the namespace Node already evaluated. It throws for a module still
  // evaluating or with top-level await.
  try {
    entry.namespace ??= requireHere(entry.path) as object
  } catch {
    entry.misses++
  }
  return entry.namespace
}

/** The roots that never change identity: globals, built-ins, Node's modules. */
function fixedRoots(reader: Reader): RootRecord[] {
  const roots: Array<[string, object, number, (key: PropertyKey) => boolean]> =
    [
      ['globalThis', globalThis, 1, ownedByHarness],
      ...INTRINSICS.map(
        ([label, value]): [string, object, number, () => boolean] => [
          label,
          value,
          1,
          () => false,
        ]
      ),
      ['process', process, 2, processInternal],
      ['process.env', process.env, 1, ownedByHarness],
    ]
  for (const name of BUILTINS) {
    const loaded: unknown = process.getBuiltinModule(name)
    if (objectLike(loaded)) roots.push([name, loaded, 2, () => false])
  }
  return roots.map(([label, target, depth, skipKey]) => ({
    label,
    object: reader.object(target, '', depth, undefined, skipKey),
  }))
}

interface Pending {
  changes: Change[]
  handles: Map<string, number>
  compared: number
  ms: number
}

/** The process as the current file started, once the harness had reset it. */
interface Recorded {
  file: string
  position: number
  roots: Map<string, RootRecord>
  handles: Map<string, number>
}

function checkAll(recorded: Recorded): { changes: Change[]; compared: number } {
  const changes: Change[] = []
  let compared = 0
  for (const root of recorded.roots.values()) {
    // A package Node evaluated again is a fresh copy: nothing it held was
    // left behind. It is read again after the reset.
    if (root.pkg && exportsOf(root.pkg) !== root.object.target) continue
    compared += check(root, root.object, changes)
  }
  return { changes, compared }
}

export interface LeakTracker {
  /**
   * Records the process before the harness puts it back for this file. Call
   * it first in the first setup file.
   */
  beforeReset(): void
  /**
   * Records it again once the harness has reset and set up the process for
   * this file, and reports what the previous file in this process left
   * behind. Does nothing unless `beforeReset` ran for this file, as in a
   * process that runs one file.
   */
  afterReset(file?: string): void
}

const runningFile = (): string =>
  (globalThis as { __vitest_worker__?: { filepath?: string } })
    .__vitest_worker__?.filepath ?? 'unknown'

interface TrackerRuntime extends TrackerState {
  reader: Reader
  recorded?: Recorded
  pending?: Pending
}

/**
 * The tracker for this process, when VITEST_LEAK_REPORT names a
 * directory. Call it from the first setup file of every test file.
 */
export function leakTracker(): LeakTracker | undefined {
  const dir = process.env[LEAK_REPORT_ENV]
  if (!dir) return undefined
  let state = holder[stateKey] as TrackerRuntime | undefined
  if (!state) {
    mkdirSync(dir, { recursive: true })
    // Captured from the first file, before any file can fake timers.
    const { performance: clock } = process.getBuiltinModule('node:perf_hooks')
    const depth = Number(process.env.VITEST_LEAK_DEPTH ?? 3)
    const prototypes = process.env.VITEST_LEAK_PROTOTYPES === '1'
    const visited = new WeakSet<object>([
      globalThis,
      process,
      process.env,
      ...INTRINSICS.map(([, value]) => value),
    ])
    state = {
      out: join(
        dir,
        `leaks-${process.pid}-${Math.random().toString(36).slice(2, 8)}.jsonl`
      ),
      root: process.cwd(),
      now: clock.now.bind(clock),
      depth: Number.isInteger(depth) && depth > 0 ? depth : 3,
      packages: new Map(),
      labels: new Set(),
      started: false,
      reader: new Reader(visited, prototypes),
    }
    holder[stateKey] = state
    trackPackages(state)
  }
  const tracker = state
  const fixed = new Set<unknown>([
    globalThis,
    process,
    process.env,
    ...INTRINSICS.map(([, value]) => value),
    ...BUILTINS.map((name) => process.getBuiltinModule(name)),
  ])

  /** Packages loaded since the roots were last read, read as new roots. */
  const addPackages = (roots: Map<string, RootRecord>): string[] => {
    const added: string[] = []
    for (const pkg of tracker.packages.values()) {
      const exported = exportsOf(pkg)
      // A package whose export is a root already read, as
      // process-nextick-args exports `process`.
      if (!exported || fixed.has(exported)) continue
      pkg.label ??= labelFor(tracker, pkg)
      const known = roots.get(pkg.label)
      if (known && known.object.target === exported) continue
      if (known) tracker.reader.forget(known.object)
      else added.push(pkg.label)
      roots.set(pkg.label, {
        label: pkg.label,
        pkg,
        object: tracker.reader.object(exported, '', tracker.depth),
      })
    }
    return added
  }

  return {
    beforeReset() {
      tracker.started = true
      if (!tracker.recorded) return
      const start = tracker.now()
      const { changes, compared } = checkAll(tracker.recorded)
      tracker.pending = {
        changes,
        compared,
        handles: countHandles(),
        ms: tracker.now() - start,
      }
    },
    afterReset(file = runningFile()) {
      if (!tracker.started) return
      tracker.started = false
      const start = tracker.now()
      const { recorded, pending } = tracker
      if (!recorded) {
        const roots = new Map(
          fixedRoots(tracker.reader).map((root) => [root.label, root])
        )
        addPackages(roots)
        tracker.recorded = {
          file,
          position: 0,
          roots,
          handles: countHandles(),
        }
        return
      }
      if (!pending) return
      const after = checkAll(recorded)
      const handles = countHandles()
      const record: LeakRecord = {
        file: relative(tracker.root, recorded.file),
        next: relative(tracker.root, file),
        position: recorded.position,
        pid: process.pid,
        findings: [
          ...findings(pending.changes, after.changes),
          ...handleGrowth(recorded.handles, pending.handles, handles),
        ],
        loaded: [],
        trackerMs: 0,
        props: pending.compared,
        roots: recorded.roots.size,
      }
      // Read again only what changed: the objects holding a changed property.
      const stale = new Set(after.changes.map((change) => change.record))
      const hasStaleAncestor = (object: ObjectRecord): boolean => {
        for (let up = object.parent; up; up = up.parent) {
          if (stale.has(up)) return true
        }
        return false
      }
      for (const object of stale) {
        if (hasStaleAncestor(object)) continue
        tracker.reader.forget(object)
        tracker.reader.fill(object)
      }
      record.loaded = addPackages(recorded.roots)
      record.trackerMs = pending.ms + (tracker.now() - start)
      if (recorded.position === 0) {
        record.rootProps = [...recorded.roots.values()]
          .map((root): [string, number] => [
            root.label,
            countSlots(root.object),
          ])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 25)
      }
      appendFileSync(tracker.out, `${JSON.stringify(record)}\n`)
      tracker.pending = undefined
      tracker.recorded = {
        file,
        position: recorded.position + 1,
        roots: recorded.roots,
        handles,
      }
    },
  }
}

const countSlots = (record: ObjectRecord): number =>
  record.slots.reduce(
    (sum, slot) => sum + 1 + (slot.child ? countSlots(slot.child) : 0),
    0
  )
