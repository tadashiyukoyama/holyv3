#!/usr/bin/env bash
#
# Deployment script for the laboratory VPS environment.
#
# This script expects to run on the staging VPS after the repository has
# been synchronized to the remote machine. It performs a number of
# tasks:
#   * Extracts the release archive (if provided) into a staging
#     directory and syncs its contents into the application directory.
#   * Ensures that build artifacts exist for both the app and site.
#   * Installs production and development dependencies for the app and
#     site to allow database migrations and runtime commands.
#   * Runs database migrations and ensures the runtime schema is up to
#     date.
#   * Creates necessary storage directories and assigns appropriate
#     ownership to the deploy user.
#   * Attempts to restart systemd services specific to the lab
#     environment. If the services do not exist, it continues without
#     failing, allowing manual process management.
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

# Verify build artifacts exist before installing dependencies.
if [[ ! -f "$APP_DIR/dist/index.js" ]]; then
  echo "Missing app build artifact: $APP_DIR/dist/index.js" >&2
  exit 1
fi

if [[ ! -f "$SITE_DIR/dist/index.js" ]]; then
  echo "Missing site build artifact: $SITE_DIR/dist/index.js" >&2
  exit 1
fi

# Install dependencies in the app and site. Include dev dependencies so
# that database migration scripts and other tooling can run.
cd "$APP_DIR"
npm ci --include=dev --no-audit --no-fund

cd "$SITE_DIR"
npm ci --include=dev --no-audit --no-fund

# Run database migrations and ensure the schema is up to date.
cd "$APP_DIR"
npm run db:migrate
node scripts/ensure-runtime-schema.mjs

# Prepare storage directories and assign ownership to the deploy user.
mkdir -p "$APP_DIR/storage/menu-real/telegram"
mkdir -p "$SITE_DIR/storage/menu-real/telegram"
chown -R deploy:deploy "$APP_DIR/storage" "$SITE_DIR/storage"

# Attempt to restart systemd services. In the lab environment these
# services may not yet exist; ignore failures to allow manual startup.
systemctl restart holyoficialcelso-laboratoriov2-app.service || true
systemctl restart holyoficialcelso-laboratoriov2-site.service || true

# Health check loop: wait up to ~60 seconds for the app to become
# responsive on port 3100.
for _ in {1..30}; do
  if curl -fsS http://127.0.0.1:3100/api/health > /dev/null; then
    break
  fi
  sleep 2
done

# Capture health JSON; if the app is not responding, default to an
# empty object.
HEALTH_JSON="$(curl -fsS http://127.0.0.1:3100/api/health || echo '{}')"
systemctl is-active --quiet holyoficialcelso-laboratoriov2-app.service || true
systemctl is-active --quiet holyoficialcelso-laboratoriov2-site.service || true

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
