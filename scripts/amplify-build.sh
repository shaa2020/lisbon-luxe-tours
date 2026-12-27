#!/usr/bin/env bash
# AWS Amplify (Gen 3) build. Run by "deploy" in amplify.jsonc; the Lovable build
# does not use it. Usage: amplify-build.sh install | build
set -euo pipefail
cd "$(dirname "$0")/.."

# npm/npx refuse this package.json (its "overrides" clash with direct
# dependencies), so bun is installed outside the project.
export PATH="${TMPDIR:-/tmp}/amplify-bun/node_modules/.bin:$PATH"
command -v bun >/dev/null || (
  mkdir -p "${TMPDIR:-/tmp}/amplify-bun" && cd "${TMPDIR:-/tmp}/amplify-bun" &&
    npm install --no-save --no-audit --no-fund --prefix . bun@1.3
)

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
    NITRO_PRESET=node-server bun run build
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
