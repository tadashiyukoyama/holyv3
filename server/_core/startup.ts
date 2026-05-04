import { ensureAdminUser } from "../auth/seed";
import { runMigrationsIfEnabled } from "../db/migrate";
import { ensureMessagingChannels } from "../messaging/service";
import { ensureReservationRooms } from "../reservations/rooms";
import { clearOpenAIConfigCache, refreshOpenAIConfigCacheFromSettings } from "../modules/settings/openaiRuntime";
import { markStartupFailed, markStartupReady, setMigrationMode } from "./startupState";

type Logger = Pick<typeof console, "info" | "error">;

export async function runStartupSequence(options: { isDev: boolean; logger?: Logger }) {
  const logger = options.logger ?? console;

  try {
    const migrationResult = await runMigrationsIfEnabled({ logger });
    setMigrationMode(migrationResult.enabled ? "enabled" : "disabled");
    await ensureAdminUser();
    await ensureMessagingChannels();
    await ensureReservationRooms();
    try {
      await refreshOpenAIConfigCacheFromSettings();
    } catch {
      clearOpenAIConfigCache();
    }
    markStartupReady();
    logger.info("[startup] bootstrap completed");
    return { ok: true as const };
  } catch (error) {
    markStartupFailed(error);
    logger.error("[startup] bootstrap failed", error);
    if (!options.isDev) {
      throw error;
    }
    return { ok: false as const, error };
  }
}
