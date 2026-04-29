import { Router } from "express";
import { getStartupState } from "../_core/startupState";
import { db, schema } from "../db";

async function probeDatabase() {
  await db.$count(schema.settings);
}

async function buildReadinessPayload() {
  const startup = getStartupState();
  if (startup.phase !== "ready") {
    return {
      status: 503,
      body: {
        ok: false,
        ready: false,
        live: true,
        db: false,
        startup,
        error: startup.error ?? "startup_not_ready",
        time: new Date().toISOString(),
      },
    };
  }

  try {
    await probeDatabase();
    return {
      status: 200,
      body: {
        ok: true,
        ready: true,
        live: true,
        db: true,
        startup,
        time: new Date().toISOString(),
      },
    };
  } catch (e: any) {
    return {
      status: 503,
      body: {
        ok: false,
        ready: false,
        live: true,
        db: false,
        startup,
        error: e?.message || "db_error",
        time: new Date().toISOString(),
      },
    };
  }
}

export function healthRouter() {
  const r = Router();

  r.get("/", async (_req, res) => {
    const readiness = await buildReadinessPayload();
    return res.status(readiness.status).json(readiness.body);
  });

  r.get("/readiness", async (_req, res) => {
    const readiness = await buildReadinessPayload();
    return res.status(readiness.status).json(readiness.body);
  });

  r.get("/liveness", (_req, res) => {
    return res.json({
      ok: true,
      live: true,
      startup: getStartupState(),
      time: new Date().toISOString(),
    });
  });

  return r;
}
