export type StartupPhase = "booting" | "ready" | "failed";
export type MigrationMode = "enabled" | "disabled" | "unknown";

export type StartupStateSnapshot = {
  phase: StartupPhase;
  migrationMode: MigrationMode;
  startedAt: string;
  readyAt: string | null;
  failedAt: string | null;
  error: string | null;
};

const state: StartupStateSnapshot = {
  phase: "booting",
  migrationMode: "unknown",
  startedAt: new Date().toISOString(),
  readyAt: null,
  failedAt: null,
  error: null,
};

export function resetStartupState() {
  state.phase = "booting";
  state.migrationMode = "unknown";
  state.startedAt = new Date().toISOString();
  state.readyAt = null;
  state.failedAt = null;
  state.error = null;
}

export function setMigrationMode(mode: MigrationMode) {
  state.migrationMode = mode;
}

export function markStartupReady() {
  state.phase = "ready";
  state.readyAt = new Date().toISOString();
  state.failedAt = null;
  state.error = null;
}

export function markStartupFailed(error: unknown) {
  state.phase = "failed";
  state.failedAt = new Date().toISOString();
  state.error = error instanceof Error ? error.message : String(error);
}

export function getStartupState(): StartupStateSnapshot {
  return { ...state };
}
