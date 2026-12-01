#!/bin/sh
# Edino, kar sme narediti ključ GitHub Actions (authorized_keys: command=...).
# Na stdin dobi tar izvorne kode (git archive), jo razpakira in znova zgradi
# aplikacijo. Kar je bilo poslano kot ukaz (SSH_ORIGINAL_COMMAND), se ignorira.
# Na strežniku: /srv/infobot/deploy.sh
set -eu
DIR=/srv/infobot
exec 9>"$DIR/.lock"
flock 9

NEW="$DIR/code-new"
rm -rf "$NEW" && mkdir -p "$NEW" && chown 65534:65534 "$NEW"
head -c 200000000 | setpriv --reuid=65534 --regid=65534 --clear-groups tar -x -C "$NEW" --no-same-permissions
find "$NEW" -type l -delete
chown -R root:root "$NEW"

rm -rf "$DIR/code-old"
[ -d "$DIR/code" ] && mv "$DIR/code" "$DIR/code-old"
mv "$NEW" "$DIR/code"

cd "$DIR"
LOG="$DIR/last-build.log"
if docker compose -f compose.yml up -d --build >"$LOG" 2>&1; then
  tail -n 15 "$LOG"
  docker compose -f compose.yml ps --format "table {{.Name}}\t{{.Status}}\t{{.CreatedAt}}"
  docker image prune -f >/dev/null 2>&1 || true
  docker builder prune -f --filter until=72h >/dev/null 2>&1 || true
else
  tail -n 60 "$LOG" >&2
  echo "Gradnja ni uspela — prejšnja različica teče naprej." >&2
  exit 1
fi
