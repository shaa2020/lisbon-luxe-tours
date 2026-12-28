#!/usr/bin/env bash
# AWS Amplify (Gen 3) build. Run by "deploy" in amplify.jsonc; the Lovable build
# does not use it. Usage: amplify-build.sh install | build
set -euo pipefail
cd "$(dirname "$0")/.."

# The build opens many files; use the highest limit this machine allows.
ulimit -n "$(ulimit -Hn)" 2>/dev/null || true

# Use one fixed bun version, so builds do not change when Amplify updates its own.
# It goes outside the project because npm refuses this package.json (its
# "overrides" clash with direct dependencies).
BUN_VERSION=1.4.5
BUN_DIR="${TMPDIR:-/tmp}/amplify-bun-$BUN_VERSION"
if [ ! -x "$BUN_DIR/node_modules/.bin/bun" ]; then
  mkdir -p "$BUN_DIR"
  (cd "$BUN_DIR" && npm install --no-save --no-audit --no-fund --prefix . "bun@$BUN_VERSION")
fi
export PATH="$BUN_DIR/node_modules/.bin:$PATH"
echo "bun $(bun --version)"

case "${1:-}" in
  install)
    # bun.lock points at Lovable's npm mirror. Install the same versions from the
    # public registry; bun still checks each package's hash from the lockfile.
    cp bun.lock bun.lock.orig
    trap 'mv -f bun.lock.orig bun.lock' EXIT
    sed -i.tmp -E 's#https://[a-z0-9-]+-npm\.pkg\.dev/[^/]+/[^/]+/#https://registry.npmjs.org/#g' bun.lock
    rm -f bun.lock.tmp
    bun install --frozen-lockfile
    ;;
  build)
    # The build needs about 2.7 GB. Node allows itself about 2 GB on this machine.
    NODE_OPTIONS="--max-old-space-size=3072" NITRO_PRESET=node-server bun run build
    # .output is self-contained, so it is packaged whole (--no-trace).
    rm -rf .amplify
    bunx @aws-amplifygen3/adapter-nodejs@1.0.1 build .output \
      --entrypoint server/index.mjs --no-trace
    mv .output/.amplify .amplify
    ;;
  *)
    echo "usage: $0 install|build" >&2
    exit 2
    ;;
esac
