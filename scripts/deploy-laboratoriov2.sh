#!/usr/bin/env bash
#
# Deployment script for the laboratory VPS environment.
#
# This script expects to run on the staging VPS after the repository has
# been synchronized to the remote machine. It performs a number of
# tasks:
#   * Extracts the release archive (if provided) into a staging
#     directory and syncs its contents into the application directory.
#   * Validates the LAB Compose configuration against the canonical root.
#   * Builds and starts the LAB stack with Docker Compose.
#   * Lets the application container handle migrations and startup
#     bootstrap through RUN_MIGRATIONS.
#   * Performs a health check against the app API and records a
#     deployment manifest.

set -euo pipefail

# Set default paths for the laboratory environment. These can be
# overridden via environment variables when invoking the script.
DEPLOY_ROOT="${DEPLOY_ROOT:-/opt/holiwater-lab}"
APP_DIR="${APP_DIR:-$DEPLOY_ROOT}"
SITE_DIR="${SITE_DIR:-$APP_DIR/site}"
RELEASES_DIR="${RELEASES_DIR:-$DEPLOY_ROOT/releases}"
DEPLOYMENTS_DIR="${DEPLOYMENTS_DIR:-$DEPLOY_ROOT/deployments}"
RELEASE_RETENTION="${RELEASE_RETENTION:-10}"

# Load LAB runtime configuration before any database or runtime command.
# Prefer host-managed env files so rsync --delete does not wipe them.
for ENV_FILE in "$DEPLOY_ROOT/.env.lab" "$APP_DIR/.env.lab"; do
  if [[ -f "$ENV_FILE" ]]; then
    # shellcheck disable=SC1090
    set -a
    source "$ENV_FILE"
    set +a
    break
  fi
done

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required. Create $DEPLOY_ROOT/.env.lab or $APP_DIR/.env.lab before deploying the LAB." >&2
  exit 1
fi

# Arguments: optional path to a release archive, optional release ID,
# optional commit SHA. When an archive is provided, the script will
# extract it and sync its contents into the application directory.
ARCHIVE_PATH="${1:-}"
RELEASE_ID="${2:-manual}"
COMMIT_SHA="${3:-unknown}"

# Ensure directories exist.
mkdir -p "$RELEASES_DIR" "$DEPLOYMENTS_DIR"

RELEASE_DIR=""
if [[ -n "$ARCHIVE_PATH" ]]; then
  if [[ ! -f "$ARCHIVE_PATH" ]]; then
    echo "Archive not found: $ARCHIVE_PATH" >&2
    exit 1
  fi

  RELEASE_DIR="$RELEASES_DIR/$RELEASE_ID"
  rm -rf "$RELEASE_DIR"
  mkdir -p "$RELEASE_DIR"

  # Extract archive into release staging directory.
  tar -xzf "$ARCHIVE_PATH" -C "$RELEASE_DIR"

  # Sync extracted contents into the application directory, excluding
  # environment files, node_modules, and temporary/storage directories.
  rsync -a --delete \
    --exclude '.env' \
    --exclude '.env.lab' \
    --exclude 'site/.env' \
    --exclude 'site/.env.lab' \
    --exclude 'node_modules/' \
    --exclude 'site/node_modules/' \
    --exclude 'storage/' \
    --exclude 'site/storage/' \
    "$RELEASE_DIR"/ "$APP_DIR"/
fi

# Validate the canonical Compose runtime from the LAB root.
cd "$DEPLOY_ROOT"
docker compose -f docker-compose.lab.yml --env-file .env.lab config >/dev/null
docker compose -f docker-compose.lab.yml --env-file .env.lab build
docker compose -f docker-compose.lab.yml --env-file .env.lab up -d
docker compose -f docker-compose.lab.yml --env-file .env.lab ps

# Health check loop: wait up to ~60 seconds for the app to become
# responsive on the canonical LAB port.
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:3000/api/health}"
for _ in {1..30}; do
  if curl -fsS "$HEALTH_URL" > /dev/null; then
    break
  fi
  sleep 2
done

# Capture health JSON; if the app is not responding, default to an
# empty object.
HEALTH_JSON="$(curl -fsS "$HEALTH_URL" || echo '{}')"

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
