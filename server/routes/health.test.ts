import express from "express";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actualSchema from "../db/schema";

const { dbMock } = vi.hoisted(() => ({
  dbMock: {
    $count: vi.fn(),
  },
}));

vi.mock("../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

import { healthRouter } from "./health";
import { markStartupFailed, markStartupReady, resetStartupState } from "../_core/startupState";

async function request(path: string) {
  const app = express();
  app.use("/api/health", healthRouter());
  const server = app.listen(0);
  await new Promise<void>(resolve => server.once("listening", resolve));

  try {
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("test server address unavailable");
    }

    const response = await fetch(`http://127.0.0.1:${(address as AddressInfo).port}${path}`);
    const text = await response.text();
    return {
      response,
      body: text ? JSON.parse(text) : null,
    };
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

describe("health routes", () => {
  beforeEach(() => {
    resetStartupState();
    dbMock.$count.mockReset();
    dbMock.$count.mockResolvedValue(1);
  });

  afterEach(() => {
    resetStartupState();
  });

  it("reports readiness as unavailable while startup is still booting", async () => {
    const result = await request("/api/health");

    expect(result.response.status).toBe(503);
    expect(result.body).toMatchObject({
      ok: false,
      ready: false,
      live: true,
      db: false,
      error: "startup_not_ready",
    });
    expect(dbMock.$count).not.toHaveBeenCalled();
  });

  it("reports startup failure in readiness", async () => {
    markStartupFailed(new Error("migration failed"));

    const result = await request("/api/health/readiness");

    expect(result.response.status).toBe(503);
    expect(result.body).toMatchObject({
      ok: false,
      ready: false,
      error: "migration failed",
    });
    expect(dbMock.$count).not.toHaveBeenCalled();
  });

  it("reports readiness when startup is ready and database probe succeeds", async () => {
    markStartupReady();

    const result = await request("/api/health");

    expect(result.response.status).toBe(200);
    expect(result.body).toMatchObject({
      ok: true,
      ready: true,
      live: true,
      db: true,
    });
    expect(dbMock.$count).toHaveBeenCalledWith(actualSchema.settings);
  });

  it("fails readiness when the database probe fails after startup", async () => {
    markStartupReady();
    dbMock.$count.mockRejectedValueOnce(new Error("connect ECONNREFUSED"));

    const result = await request("/api/health");

    expect(result.response.status).toBe(503);
    expect(result.body).toMatchObject({
      ok: false,
      ready: false,
      live: true,
      db: false,
      error: "connect ECONNREFUSED",
    });
  });

  it("keeps liveness healthy even when startup is not ready", async () => {
    markStartupFailed(new Error("db unavailable"));

    const result = await request("/api/health/liveness");

    expect(result.response.status).toBe(200);
    expect(result.body).toMatchObject({
      ok: true,
      live: true,
      startup: expect.objectContaining({
        phase: "failed",
      }),
    });
  });
});
