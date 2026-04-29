import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { migrateMock, dbMock } = vi.hoisted(() => ({
  migrateMock: vi.fn(),
  dbMock: {},
}));

vi.mock("drizzle-orm/mysql2/migrator", () => ({
  migrate: migrateMock,
}));

vi.mock("./index", () => ({
  db: dbMock,
}));

import { runMigrationsIfEnabled } from "./migrate";

describe("runMigrationsIfEnabled", () => {
  const originalRunMigrations = process.env.RUN_MIGRATIONS;

  beforeEach(() => {
    migrateMock.mockReset();
  });

  afterEach(() => {
    if (originalRunMigrations === undefined) {
      delete process.env.RUN_MIGRATIONS;
    } else {
      process.env.RUN_MIGRATIONS = originalRunMigrations;
    }
  });

  it("logs clearly when migrations are disabled", async () => {
    process.env.RUN_MIGRATIONS = "false";
    const logger = { info: vi.fn() };

    const result = await runMigrationsIfEnabled({ logger });

    expect(result).toEqual({ enabled: false });
    expect(migrateMock).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith("[migrations] skipped because RUN_MIGRATIONS is not 'true'");
  });

  it("runs migrations when enabled", async () => {
    process.env.RUN_MIGRATIONS = "true";
    const logger = { info: vi.fn() };

    const result = await runMigrationsIfEnabled({ logger });

    expect(result).toEqual({ enabled: true });
    expect(migrateMock).toHaveBeenCalledTimes(1);
    expect(migrateMock).toHaveBeenCalledWith(dbMock, {
      migrationsFolder: expect.stringContaining("drizzle"),
    });
    expect(logger.info).toHaveBeenCalledWith(expect.stringContaining("[migrations] running from"));
    expect(logger.info).toHaveBeenCalledWith("[migrations] completed successfully");
  });
});
