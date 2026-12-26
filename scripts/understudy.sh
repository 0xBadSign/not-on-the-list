#!/usr/bin/env bash
# Builds the understudy: the same page without a computer behind it, for any place that serves plain files.
#
#   scripts/understudy.sh OUT OWNER ADDRESS_OF_THE_REAL_ONE [ADDRESS_OF_THIS_ONE]
set -euo pipefail
OUT=$(realpath -m "$1") OWNER=$2 ORIGINAL=${3%/} HERE=${4:-}
cd "$(dirname "$0")/.."

[ ! -e "$OUT" ] || { echo "$OUT is already there, I will not overwrite it" >&2; exit 1; }
mkdir -p "$OUT/src"
cp -r public/. "$OUT/"
rm "$OUT/staff.html" "$OUT/staff.js"
for part in clock dice doorman github guestlist guests naps proof text; do sed 's#\.\./public/#../#' "src/$part.js" > "$OUT/src/$part.js"; done
sed "s#{{owner}}#$OWNER#; s#{{original}}#$ORIGINAL#; s#{{built}}#$(date -u +%FT%TZ)#" understudy/door.js > "$OUT/door.js"
sed -i "s#{{origin}}#${HERE%/}#g" "$OUT/index.html"
touch "$OUT/.nojekyll"
echo "The understudy is ready: $OUT"
