#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
revision=b8240c94d3507868d48398882c46fd6514d3324b
upstream="${BOARDLOUPE_CHECKOUT:-$PWD/.upstream}"
if [[ ! -f "$upstream/package.json" ]]; then
  mkdir -p "$upstream"
  curl --fail --location --silent --show-error "https://codeload.github.com/Hands-On-Security/BoardLoupe/tar.gz/$revision" |
    tar -xz --strip-components=1 -C "$upstream"
fi
engine_patch="$PWD/scripts/engine-detail.patch"
if patch --directory "$upstream" --strip 1 --batch --forward --dry-run < "$engine_patch" >/dev/null; then
  patch --directory "$upstream" --strip 1 --batch --forward < "$engine_patch"
elif ! patch --directory "$upstream" --strip 1 --batch --reverse --dry-run < "$engine_patch" >/dev/null; then
  printf '%s\n' "BoardLoupe detail patch does not match the pinned revision." >&2
  exit 1
fi
python3 scripts/prepare-engine.py "$upstream"
(
  cd "$upstream"
  if [[ ! -d node_modules ]]; then npm ci --no-audit --no-fund; fi
  npm run typecheck
  npm exec -- vite build
)
mkdir -p dist/data dist/engine
cp -R web/. dist/
rm -f dist/boardloupe.html
cp -R "$upstream/dist/.build/." dist/engine/
cat scripts/engine-mobile.css >> dist/engine/app.css
cp "$upstream/fixtures/real/glasgow/glasgow-kicad10.cad" dist/data/glasgow-demo.cad
cp "$upstream/LICENSE" dist/BOARDLOUPE-LICENSE.txt
cp "$upstream/THIRD_PARTY_NOTICES.md" dist/
cp -R "$upstream/LICENSES" dist/
