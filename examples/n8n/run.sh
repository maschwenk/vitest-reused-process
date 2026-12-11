#!/usr/bin/env bash
set -euo pipefail

# Runs n8n's packages/nodes-base tests in reused processes (isolate: false on
# forks, reset-modules.ts first in setupFiles) with the leak report on, in
# shuffled order, then writes the summary. Needs git, Node 26+ and pnpm 12.4+
# (n8n's requirements); the full suite wants about 32 GiB of memory at 12
# workers, or about 16 GiB with --recycle.
#
#   examples/n8n/run.sh                 # what n8n's files leave behind
#   examples/n8n/run.sh --with-reset    # plus reset-shared-state.ts: what it puts back
#   examples/n8n/run.sh --with-reset --no-report   # same run with the report off, to time it
#   examples/n8n/run.sh --with-reset --recycle     # replace a worker once its heap passes 1 GiB
#   examples/n8n/run.sh --seed 202 --max-workers 8

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
N8N_SHA="edb2c67da02478eae95830a6df0592435b1c0355"
WORK_DIR="${WORK_DIR:-$ROOT/.work}"
N8N="$WORK_DIR/n8n"
PKG="$N8N/packages/nodes-base"

SEED="101"
MAX_WORKERS="12"
WITH_RESET="0"
REPORT="1"
RECYCLE="0"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --seed) SEED="$2"; shift 2 ;;
    --max-workers) MAX_WORKERS="$2"; shift 2 ;;
    --with-reset) WITH_RESET="1"; shift ;;
    --no-report) REPORT="0"; shift ;;
    --recycle) RECYCLE="1"; shift ;;
    -h|--help) sed -n '4,15p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown argument: $1" >&2; exit 2 ;;
  esac
done

mkdir -p "$WORK_DIR"
if [[ ! -d "$N8N/.git" ]]; then
  echo "Cloning n8n at $N8N_SHA..."
  git init -q "$N8N"
  git -C "$N8N" remote add origin https://github.com/n8n-io/n8n.git
  git -C "$N8N" fetch --depth 1 origin "$N8N_SHA"
  git -C "$N8N" -c advice.detachedHead=false checkout FETCH_HEAD
fi
if [[ ! -f "$WORK_DIR/.built-$N8N_SHA" ]]; then
  echo "Installing n8n and building nodes-base's dependencies..."
  (
    cd "$N8N"
    CI=true pnpm install --frozen-lockfile
    # MistralAi.node.test.ts loads @n8n/n8n-nodes-langchain's dist at runtime
    CI=true pnpm turbo run build build:test-tooling \
      --filter='n8n-nodes-base...' \
      --filter='@n8n/n8n-nodes-langchain...' \
      --filter='@n8n/vitest-config'
  )
  touch "$WORK_DIR/.built-$N8N_SHA"
fi

restore() {
  git -C "$N8N" checkout -- packages/nodes-base/vite.config.ts
  rm -rf "$PKG/test/leak-report" "$PKG/test/reset-modules.ts" "$PKG/test/reset-shared-state.ts" "$N8N/.repro-pool"
}
restore
trap restore EXIT

# Copied into n8n's tree so they load n8n's own vitest.
mkdir -p "$PKG/test/leak-report" "$N8N/.repro-pool"
cp "$ROOT/leak-report/tracker.ts" "$ROOT/leak-report/before.ts" "$ROOT/leak-report/after.ts" "$PKG/test/leak-report/"
cp "$ROOT/recyclingForksPool.ts" "$N8N/.repro-pool/"
cp "$ROOT/reset-modules.ts" "$PKG/test/reset-modules.ts"
RESETS="'./test/reset-modules.ts'"
MODE="forks"
[[ "$RECYCLE" == "1" ]] && MODE="recycle"
if [[ "$WITH_RESET" == "1" ]]; then
  cp "$HERE/reset-shared-state.ts" "$PKG/test/reset-shared-state.ts"
  RESETS="$RESETS, './test/reset-shared-state.ts'"
  MODE="$MODE-reset"
fi
SETUP="'./test/leak-report/before.ts', $RESETS, './test/setup.ts', './test/leak-report/after.ts'"

SETUP="$SETUP" RECYCLE="$RECYCLE" node -e '
const fs = require("fs")
const file = process.argv[1]
let src = fs.readFileSync(file, "utf8")
const swap = (from, to) => {
  if (!src.includes(from)) throw new Error(`n8n config changed: ${from}`)
  src = src.replace(from, to)
}
swap("pool: \x27threads\x27,", process.env.RECYCLE === "1"
  ? "isolate: false,\n\t\tpool: recyclingForksPool({ maxHeapUsed: 1024 ** 3, Worker: ForksPoolWorker }),"
  : "isolate: false,\n\t\tpool: \x27forks\x27,")
swap("setupFiles: [\x27./test/setup.ts\x27],", `setupFiles: [${process.env.SETUP}],`)
fs.writeFileSync(file,
  "import { ForksPoolWorker } from \x27vitest/node\x27;\n" +
  "import { recyclingForksPool } from \x27../../.repro-pool/recyclingForksPool.ts\x27;\n" + src)
' "$PKG/vite.config.ts"

[[ "$REPORT" == "1" ]] || MODE="$MODE-no-report"
OUT="$ROOT/results/n8n-$MODE-seed$SEED"
rm -rf "$OUT" && mkdir -p "$OUT"
echo "Running nodes-base ($MODE, seed $SEED, $MAX_WORKERS workers)..."
START=$(node -p 'Date.now()')
(
  cd "$PKG"
  if [[ "$REPORT" == "1" ]]; then export VITEST_LEAK_REPORT="$OUT/report"; else unset VITEST_LEAK_REPORT; fi
  CI=true NO_COLOR=1 ./node_modules/.bin/vitest run \
    --maxWorkers="$MAX_WORKERS" --sequence.shuffle.files --sequence.seed="$SEED" --reporter=dot
) > "$OUT/vitest.log" 2>&1 || true
WALL=$(node -p "((Date.now() - $START) / 1000).toFixed(1)")
grep -E '^\s*(Test Files|Tests)\s' "$OUT/vitest.log" | tee "$OUT/result.txt" || true
echo "Wall: ${WALL}s" | tee -a "$OUT/result.txt"
if [[ "$REPORT" == "1" ]]; then
  node "$ROOT/leak-report/summary.mjs" "$OUT/report" --top 40 > "$OUT/summary.md"
  echo "Summary: $OUT/summary.md"
fi
