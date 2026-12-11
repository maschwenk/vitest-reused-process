// A small per-file reset: puts back process.env as the process's first file
// found it, so the report can show a leak the reset handles.
const key = Symbol.for('fixture.env-baseline')
const state = globalThis as unknown as Record<symbol, Record<string, string | undefined> | undefined>
const baseline = state[key]
if (!baseline) {
  state[key] = { ...process.env }
} else {
  for (const name of Object.keys(process.env)) {
    if (!(name in baseline) && !name.startsWith('VITEST')) delete process.env[name]
  }
  for (const [name, value] of Object.entries(baseline)) {
    if (value !== undefined) process.env[name] = value
  }
}
