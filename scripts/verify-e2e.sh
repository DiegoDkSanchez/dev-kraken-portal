#!/usr/bin/env bash
set -euo pipefail
root=$(git rev-parse --show-toplevel)
cd "$root"
command -v docker >/dev/null || { echo 'Docker with Compose is required for E2E verification.' >&2; exit 1; }
docker compose version >/dev/null
run_dir=$(mktemp -d "${TMPDIR:-/tmp}/kraken-e2e.XXXXXXXX")
project="kraken-check-$(basename "$run_dir" | tr '[:upper:].' '[:lower:]-')"
source_dir="$root"
label=working-tree
compose_ready=false
artifacts=''
compose() {
  docker compose --project-name "$project" --project-directory "$source_dir" \
    -f "$source_dir/compose.e2e.yaml" -f "$run_dir/artifacts.json" "$@"
}
cleanup() {
  result=$?
  trap - EXIT
  if [[ "$compose_ready" == true ]]; then
    compose logs --no-color >"$artifacts/services.log" 2>&1 || true
    compose down --volumes --remove-orphans || { [[ "$result" -ne 0 ]] || result=1; }
  fi
  rm -rf -- "$run_dir"
  if [[ -n "$artifacts" ]]; then
    echo "E2E artifacts: $artifacts"
    if [[ "$result" -eq 0 ]]; then
      echo 'E2E verification passed.'
    else
      echo 'E2E verification failed; push blocked when invoked by the hook.' >&2
    fi
  fi
  exit "$result"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
if [[ $# -gt 0 ]]; then
  commit=$(git rev-parse --verify "$1^{commit}")
  label=${commit:0:12}
  source_dir="$run_dir/source"
  mkdir -p "$source_dir"
  git archive "$commit" | tar -x -C "$source_dir"
  echo "Testing committed snapshot $commit (uncommitted edits are excluded)."
fi
if [[ ! -f "$source_dir/compose.e2e.yaml" ]]; then
  echo 'The tested commit must include compose.e2e.yaml and the E2E test files. Commit them before pushing.' >&2
  exit 1
fi
mkdir -p "$root/e2e/artifacts/checks"
artifacts=$(mktemp -d "$root/e2e/artifacts/checks/$(date -u +%Y%m%dT%H%M%SZ)-$label-XXXXXXXX")
# JSON avoids YAML interpolation/quoting issues in paths. Node is already required by the project.
node -e 'const fs=require("node:fs"); fs.writeFileSync(process.argv[1], JSON.stringify({services:{e2e:{environment:{CI:"true"},volumes:[{type:"bind",source:process.argv[2],target:"/artifacts"}]}}}));' "$run_dir/artifacts.json" "$artifacts"
printf 'source=%s\nstarted=%s\n' "${commit:-working-tree}" "$(date -u +%FT%TZ)" >"$artifacts/run.txt"
compose_ready=true
compose up --build -d --wait --wait-timeout 180 web
compose build e2e
compose run --rm --no-deps -T e2e npm run typecheck
compose run --rm --no-deps -T e2e
