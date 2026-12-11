#!/usr/bin/env node
// Summarizes a VITEST_LEAK_REPORT directory (tracker.ts): what
// test files left for the next file in their reused process, ranked by how
// many files left it, split by whether the per-file reset put it back.
//
//   node summary.mjs <report dir>... [--top 40] [--json summary.json]
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    top: { type: 'string', default: '40' },
    json: { type: 'string' },
  },
})
if (positionals.length === 0) {
  console.error(
    'usage: summary.mjs <report dir>... [--top N] [--json out]'
  )
  process.exit(2)
}
const top = Number(values.top)

const reportFiles = positionals.flatMap((path) =>
  statSync(path).isDirectory()
    ? readdirSync(path, { recursive: true })
        .filter((name) => String(name).endsWith('.jsonl'))
        .map((name) => join(path, String(name)))
    : [path]
)

// One report file per worker process.
const records = reportFiles.flatMap((file) =>
  readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => ({ process: file, ...JSON.parse(line) }))
)

const quantile = (sorted, q) =>
  sorted.length === 0
    ? 0
    : sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]

const ms = records.map((record) => record.trackerMs).sort((a, b) => a - b)
const props = records.map((record) => record.props).sort((a, b) => a - b)

// Reports from before findings named their root: the path up to the first
// `.` or `[` after the label (package labels may contain `/`).
const rootOf = (finding) =>
  finding.root ??
  (finding.path.startsWith('npm:')
    ? finding.path.match(/^npm:(?:@[^/.[]+\/)?[^.[]+/)[0]
    : finding.path.match(/^[^.[]+(?:\.prototype)?/)[0])

/** path → what left it, how often, and whether the reset put it back. */
const byPath = new Map()
for (const record of records) {
  for (const finding of record.findings) {
    let entry = byPath.get(finding.path)
    if (!entry) {
      entry = {
        path: finding.path,
        root: rootOf(finding),
        changes: new Set(),
        transitions: 0,
        reset: 0,
        files: new Map(),
        perProcess: new Map(),
        loadedWith: undefined,
        examples: [],
        mock: 0,
        numberUp: 0,
      }
      byPath.set(finding.path, entry)
    }
    entry.transitions++
    if (finding.reset) entry.reset++
    if (finding.mock) entry.mock++
    // A number that only grows: an id counter, a timestamp, a registry's size.
    if (Number(finding.after) > Number(finding.before)) entry.numberUp++
    entry.changes.add(finding.change)
    entry.files.set(record.file, (entry.files.get(record.file) ?? 0) + 1)
    entry.perProcess.set(
      record.process,
      (entry.perProcess.get(record.process) ?? 0) + 1
    )
    // Packages first loaded in every transition that left this.
    const loaded = new Set(record.loaded ?? [])
    entry.loadedWith =
      entry.loadedWith === undefined
        ? loaded
        : new Set([...entry.loadedWith].filter((name) => loaded.has(name)))
    if (entry.examples.length < 3) {
      entry.examples.push({
        file: record.file,
        change:
          finding.keys !== undefined
            ? `${finding.change} ${finding.keys} keys (${finding.sample.join(' ')})`
            : `${finding.before ?? '∅'} → ${finding.after ?? '∅'}`,
      })
    }
  }
}

// Left at nearly every transition: per-file setup (the harness's or the
// app's) that runs after the tracker records a file's start, not one file.
const everyFile = Math.max(10, records.length * 0.9)
const hasLoadInfo = records.some((record) => record.loaded)
const rows = [...byPath.values()].map((entry) => {
  const loadedWith = [...(entry.loadedWith ?? [])]
  return {
    path: entry.path,
    root: entry.root,
    changes: [...entry.changes].join(','),
    transitions: entry.transitions,
    files: entry.files.size,
    fileList: [...entry.files.keys()].sort((a, b) => a.localeCompare(b)),
    reset: entry.reset,
    mock: entry.mock,
    everyFile: entry.transitions >= everyFile,
    counter: entry.root !== 'handles' && entry.numberUp === entry.transitions,
    // Left only when a package first loaded in that process: its import did
    // it, in whichever file loaded it first. Without load info, a change made
    // by several files but never twice in one process.
    atLoad: hasLoadInfo
      ? loadedWith.length > 0
      : entry.files.size > 1 && Math.max(...entry.perProcess.values()) === 1,
    loadedWith: loadedWith.slice(0, 3),
    examples: entry.examples,
  }
})

/**
 * One row per root and set of files: a file that replaced 24 of node:crypto's
 * functions at once is one finding.
 */
function collapse(list) {
  const groups = new Map()
  for (const row of list) {
    const key = `${row.root}\0${row.changes}\0${row.fileList.join('\0')}`
    const group = groups.get(key)
    if (group) group.push(row)
    else groups.set(key, [row])
  }
  return [...groups.values()].map((group) => {
    const [first] = group
    if (group.length === 1) return { ...first, members: [first.path] }
    const names = group.map((row) => row.path.slice(first.root.length))
    return {
      ...first,
      path: `${first.root} {${names.slice(0, 4).join(', ')}${names.length > 4 ? `, … ${names.length} in all` : ''}}`,
      members: group.map((row) => row.path),
      transitions: Math.max(...group.map((row) => row.transitions)),
      reset: Math.min(...group.map((row) => row.reset)),
    }
  })
}

const rank = (a, b) => b.files - a.files || a.path.localeCompare(b.path)
const perFile = collapse(rows.filter((row) => row.everyFile)).sort(rank)
const rest = rows.filter((row) => !row.everyFile)
const notReset = rest.filter((row) => row.reset < row.transitions)
const kept = collapse(
  notReset.filter((row) => !row.atLoad && !row.counter)
).sort(rank)
const atLoad = collapse(
  notReset.filter((row) => row.atLoad && !row.counter)
).sort(rank)
const counters = collapse(notReset.filter((row) => row.counter)).sort(rank)
const putBack = collapse(
  rest.filter((row) => row.reset === row.transitions)
).sort(rank)

const keptPaths = new Set(kept.flatMap((row) => row.members))
const filesLeavingState = new Set(
  records
    .filter((record) =>
      record.findings.some(
        (finding) => !finding.reset && keptPaths.has(finding.path)
      )
    )
    .map((record) => record.file)
)
const summary = {
  processes: reportFiles.length,
  transitions: records.length,
  files: new Set(records.map((record) => record.file)).size,
  filesLeavingState: filesLeavingState.size,
  trackerMs: {
    median: quantile(ms, 0.5),
    p95: quantile(ms, 0.95),
    max: ms.at(-1) ?? 0,
    total: ms.reduce((sum, value) => sum + value, 0),
  },
  propsMedian: quantile(props, 0.5),
  truncated: records.filter((record) => record.truncated).length,
  kept,
  atLoad,
  counters,
  putBack,
  perFile,
}

const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
const table = (title, list, withLoad = false) => {
  console.log(`\n## ${title} (${list.length})\n`)
  if (list.length === 0) return
  console.log(
    `| path | change | files | not reset |${withLoad ? ' first loaded with |' : ''} example |`
  )
  console.log(`| --- | --- | --- | --- |${withLoad ? ' --- |' : ''} --- |`)
  for (const row of list.slice(0, top)) {
    const [example] = row.examples
    const load = withLoad ? ` ${row.loadedWith.join(', ') || '?'} |` : ''
    console.log(
      `| \`${row.path}\` | ${row.changes}${row.mock ? ' (mock)' : ''} | ${row.files} | ${row.transitions - row.reset} |${load} ${example.file}: ${example.change.replaceAll('|', '\\|')} |`
    )
  }
  if (list.length > top) console.log(`\n…and ${list.length - top} more`)
}

console.log(
  `${summary.files} files measured in ${summary.processes} processes (${summary.transitions} file-to-file transitions); ${summary.filesLeavingState} left something in the first table.`
)
console.log(
  `Tracker cost per file: median ${fmt(summary.trackerMs.median)} ms, p95 ${fmt(summary.trackerMs.p95)} ms, max ${fmt(summary.trackerMs.max)} ms, total ${fmt(summary.trackerMs.total / 1000)} s; median ${summary.propsMedian} properties recorded; ${summary.truncated} snapshots hit the property limit.`
)
table('Left for the next file, not put back by the reset', kept)
table(
  "Left when a package first loaded in the process (its import's doing, in whichever file loaded it)",
  atLoad,
  true
)
table('Numbers that only grew (counters, timestamps, registry sizes)', counters)
table('Put back by the reset', putBack)
table(
  'Changed at nearly every transition (per-file setup, the harness or the app)',
  perFile
)

if (values.json) writeFileSync(values.json, JSON.stringify(summary, null, 2))
