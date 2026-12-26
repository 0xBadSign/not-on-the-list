#!/usr/bin/env bash
# What happens at eight. He writes the note, and then he is saved, memory and all. If a night ever goes wrong, this
# brings yesterday's snowman back: fly sprites checkpoint restore
set -euo pipefail
cd "$(dirname "$0")/.."
KEEP=7

node src/ring.js morning
sprite-env checkpoint create --comment "morning $(date +%F)" > /dev/null

# only the ones that were made here, and only the old ones
sprite-env checkpoint list |
  node -e '
    const { checkpoints } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    const mornings = checkpoints.filter(({ name }) => name?.startsWith("morning ")).sort((a, b) => b.created_at - a.created_at);
    for (const { local_id } of mornings.slice(Number(process.argv[1]))) console.log(local_id);
  ' "$KEEP" |
  while read -r old; do sprite-env checkpoint delete "$old" > /dev/null; done
echo "Saved."
