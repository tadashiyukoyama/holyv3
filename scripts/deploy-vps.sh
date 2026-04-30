#!/usr/bin/env bash
set -euo pipefail

# Remote deploy script for the artifact-based flow.
# Keep runtime state out of any rsync --delete sync unless the path is excluded explicitly.

DEPLOY_ROOT="${DEPLOY_ROOT:-/opt/holyoficialcelso}"
APP_DIR="${APP_DIR:-$DEPLOY_ROOT/app}"
SITE_DIR="${SITE_DIR:-$APP_DIR/site}"
RELEASES_DIR="${RELEASES_DIR:-$DEPLOY_ROOT/releases}"
DEPLOYMENTS_DIR="${DEPLOYMENTS_DIR:-$DEPLOY_ROOT/deployments}"
RELEASE_RETENTION="${RELEASE_RETENTION:-10}"

ARCHIVE_PATH="${1:-}"
RELEASE_ID="${2:-manual}"
COMMIT_SHA="${3:-unknown}"

mkdir -p "$RELEASES_DIR" "$DEPLOYMENTS_DIR"

RELEASE_DIR=""
if [[ -n "$ARCHIVE_PATH" ]]; then
  if [[ ! -f "$ARCHIVE_PATH" ]]; then
    echo "Archive not found: $ARCHIVE_PATH"
    exit 1
  fi

  RELEASE_DIR="$RELEASES_DIR/$RELEASE_ID"
  rm -rf "$RELEASE_DIR"
  mkdir -p "$RELEASE_DIR"

  tar -xzf "$ARCHIVE_PATH" -C "$RELEASE_DIR"

  rsync -a --delete \
    --exclude '.env' \
    --exclude 'site/.env' \
    --exclude 'node_modules/' \
    --exclude 'site/node_modules/' \
    --exclude 'storage/' \
    --exclude 'site/storage/' \
    --exclude 'uploads/' \
    --exclude 'site/uploads/' \
    --exclude 'sessions/' \
    --exclude 'site/sessions/' \
    --exclude 'runtime/' \
    --exclude 'site/runtime/' \
    --exclude 'logs/' \
    --exclude 'site/logs/' \
    --exclude 'backups/' \
    --exclude 'site/backups/' \
    "$RELEASE_DIR"/ "$APP_DIR"/
fi

if [[ ! -f "$APP_DIR/dist/index.js" ]]; then
  echo "Missing app build artifact: $APP_DIR/dist/index.js"
  exit 1
fi

if [[ ! -f "$SITE_DIR/dist/index.js" ]]; then
  echo "Missing site build artifact: $SITE_DIR/dist/index.js"
  exit 1
fi

cd "$APP_DIR"
npm ci --include=dev --no-audit --no-fund

cd "$SITE_DIR"
npm ci --include=dev --no-audit --no-fund

cd "$APP_DIR"
npm run db:migrate
node scripts/ensure-runtime-schema.mjs

mkdir -p "$APP_DIR/storage/menu-real/telegram"
mkdir -p "$SITE_DIR/storage/menu-real/telegram"
chown -R holywater:holywater "$APP_DIR/storage" "$SITE_DIR/storage"

systemctl restart holyoficialcelso-app.service
systemctl restart holyoficialcelso-site.service

for _ in {1..30}; do
  if curl -fsS http://127.0.0.1:3000/api/health > /dev/null; then
    break
  fi
  sleep 2
done

HEALTH_JSON="$(curl -fsS http://127.0.0.1:3000/api/health)"
systemctl is-active --quiet holyoficialcelso-app.service
systemctl is-active --quiet holyoficialcelso-site.service

CURRENT_MANIFEST="$DEPLOYMENTS_DIR/current-release.json"
HISTORY_LOG="$DEPLOYMENTS_DIR/release-history.log"
DEPLOYED_AT="$(date -Iseconds)"

cat > "$CURRENT_MANIFEST" <<JSON
{
  "releaseId": "$RELEASE_ID",
  "commitSha": "$COMMIT_SHA",
  "archivePath": "$ARCHIVE_PATH",
  "deployedAt": "$DEPLOYED_AT",
  "appDir": "$APP_DIR",
  "siteDir": "$SITE_DIR",
  "health": $HEALTH_JSON
}
JSON

printf '%s\t%s\t%s\t%s\n' "$DEPLOYED_AT" "$RELEASE_ID" "$COMMIT_SHA" "$ARCHIVE_PATH" >> "$HISTORY_LOG"

if [[ "$RELEASE_RETENTION" =~ ^[0-9]+$ ]] && (( RELEASE_RETENTION > 0 )); then
  mapfile -t OLD_RELEASE_ARCHIVES < <(find "$RELEASES_DIR" -maxdepth 1 -type f -name 'release-*.tgz' -printf '%T@ %p\n' | sort -nr | awk 'NR>'"$RELEASE_RETENTION"' {print $2}')
  if (( ${#OLD_RELEASE_ARCHIVES[@]} > 0 )); then
    rm -f "${OLD_RELEASE_ARCHIVES[@]}"
  fi
fi

if [[ -n "$RELEASE_DIR" ]]; then
  rm -rf "$RELEASE_DIR"
fi

echo "$HEALTH_JSON"
