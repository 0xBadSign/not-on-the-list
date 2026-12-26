#!/usr/bin/env bash
# Puts him at the door: a Sprite of his own, or new boots for the one who already stands there.
#
#   SPRITE=not-on-the-list SETTINGS=.private/env scripts/deploy.sh
#
# SETTINGS is a file like .env.example. His memory stays where it is, in ~/.gus on the Sprite's disk.
# Nothing here makes the door public. That is one more command, and it is yours: fly sprites config update not-on-the-list --url-auth public
set -euo pipefail
cd "$(dirname "$0")/.."

FLY=${FLY:-fly}
SPRITE=${SPRITE:-not-on-the-list}
ORG=${ORG:-personal}
SETTINGS=${SETTINGS:-.private/env}
MORNING=${MORNING:-08:00}
CLUB=/home/sprite/club
MEMORY=/home/sprite/.gus
ZONE=$(sed -n 's/^ZONE=//p' "$SETTINGS")
export MSYS_NO_PATHCONV=1 # for Git Bash on Windows, which likes to rewrite paths

inside() { "$FLY" sprites exec -o "$ORG" -s "$SPRITE" -- /bin/bash -lc "$1"; }

echo "Packing"
[ -d node_modules/@anthropic-ai/sdk ] || npm ci --omit=dev --no-audit --no-fund --silent
box=$(mktemp -d)
trap 'rm -rf "$box"' EXIT
# everything travels in the box, because once he is locked in he cannot download anything
tar czf "$box/club.tgz" --exclude='*.map' --exclude='*.d.ts' --exclude='*.d.mts' src public package.json node_modules
cp "$SETTINGS" "$box/env"

echo "Carrying it over"
# uploaded files belong to root, so he copies them into his own rooms
(cd "$box" && "$FLY" sprites file push -o "$ORG" -p club.tgz env "$SPRITE:/tmp/box/")
inside "set -e; mkdir -p -m 700 $MEMORY; install -m 600 /tmp/box/env $MEMORY/env
  rm -rf $CLUB.new; mkdir $CLUB.new; tar xzf /tmp/box/club.tgz -C $CLUB.new; sudo rm -rf /tmp/box
  rm -rf $CLUB.old; if [ -d $CLUB ]; then mv $CLUB $CLUB.old; fi; mv $CLUB.new $CLUB"

echo "Opening the door"
"$FLY" sprites services register -o "$ORG" "$SPRITE" http --port 8080 --protocol http --cwd "$CLUB" \
  --env DATA=$MEMORY --description "Gus, at the door" -- node "--env-file=$MEMORY/env" src/server.js
# registering again does not wake him up to the new version, a restart does
"$FLY" sprites services restart -o "$ORG" --yes "$SPRITE" http
inside "curl -fsS --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null http://localhost:8080/ && ps -eo lstart,cmd | grep '[s]rc/server.js'"

echo "Setting the alarm for the morning note"
# after the note he saves himself, so nobody sends him back to sleep at once. He dozes off on his own
alarm=(--exec --after none --timeout 2m -- /bin/bash -lc "cd $CLUB && node src/ring.js morning")
if "$FLY" sprites automations get -o "$ORG" "$SPRITE" morning > /dev/null 2>&1; then
  "$FLY" sprites automations update -o "$ORG" "$SPRITE" morning "${alarm[@]}"
else
  "$FLY" sprites automations create -o "$ORG" "$SPRITE" morning --cron "${MORNING#*:} ${MORNING%:*} * * *" --timezone "${ZONE:-UTC}" "${alarm[@]}"
fi

echo "Locking him out of the internet"
# nothing out there can be reached any more. The connectors still work, they do not go through the network
if ! "$FLY" sprites network-policy show -o "$ORG" "$SPRITE" 2>/dev/null | grep -q deny; then
  echo '{"rules":[{"domain":"*","action":"deny"}]}' | "$FLY" sprites network-policy set -o "$ORG" --yes --file - "$SPRITE"
fi
echo "Done. For a key to the back room: fly sprites exec -s $SPRITE -- node $CLUB/src/ring.js key"
