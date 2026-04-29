import express from "express";
import type { AddressInfo } from "node:net";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actualSchema from "../db/schema";

const {
  syncMessagingChannelsFromSettingsMock,
  dbMock,
} = vi.hoisted(() => {
  return {
    syncMessagingChannelsFromSettingsMock: vi.fn(),
    dbMock: {
      select: vi.fn(),
      insert: vi.fn(),
      $count: vi.fn(),
    },
  };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

vi.mock("../messaging/service", () => ({
  syncMessagingChannelsFromSettings: syncMessagingChannelsFromSettingsMock,
}));

import { requireSupportExecute, requireSupportRead, supportRouter } from "./support";

type RouteRole = "admin" | "manager" | "attendant" | "support" | "viewer";

const originalOpenAiKey = process.env.OPENAI_API_KEY;
const originalOpenAiModel = process.env.OPENAI_MODEL;

type SupportMockState = {
  settingsRows: Array<Record<string, unknown>>;
  channelsRows: Array<Record<string, unknown>>;
  tablesRows: Array<Record<string, unknown>>;
  supportMessagesRows: Array<Record<string, unknown>>;
  orphanRows: Array<{ c: number }>;
  counts: {
    reservations: number;
    waitlist: number;
    customers: number;
  };
};

const defaultState: SupportMockState = {
  settingsRows: [],
  channelsRows: [],
  tablesRows: [],
  supportMessagesRows: [],
  orphanRows: [{ c: 0 }],
  counts: {
    reservations: 0,
    waitlist: 0,
    customers: 0,
  },
};

let state: SupportMockState = structuredClone(defaultState);
const insertCalls: Array<{ table: unknown; values: unknown }> = [];

function configureSupportDb(next?: Partial<SupportMockState>) {
  state = {
    settingsRows: next?.settingsRows ?? defaultState.settingsRows,
    channelsRows: next?.channelsRows ?? defaultState.channelsRows,
    tablesRows: next?.tablesRows ?? defaultState.tablesRows,
    supportMessagesRows: next?.supportMessagesRows ?? defaultState.supportMessagesRows,
    orphanRows: next?.orphanRows ?? defaultState.orphanRows,
    counts: {
      reservations: next?.counts?.reservations ?? defaultState.counts.reservations,
      waitlist: next?.counts?.waitlist ?? defaultState.counts.waitlist,
      customers: next?.counts?.customers ?? defaultState.counts.customers,
    },
  };

  dbMock.select.mockImplementation((projection?: any) => {
    return {
      from(table: any) {
        if (projection) {
          return {
            leftJoin: () => ({
              where: async () => state.orphanRows,
            }),
          };
        }

        if (table === actualSchema.settings) return Promise.resolve(state.settingsRows);
        if (table === actualSchema.messagingChannels) return Promise.resolve(state.channelsRows);
        if (table === actualSchema.tables) {
          return {
            where: async () => state.tablesRows,
          };
        }
        if (table === actualSchema.supportMessages) {
          return {
            where: () => ({
              orderBy: async () => state.supportMessagesRows,
            }),
          };
        }

        return Promise.resolve([]);
      },
    };
  });

  dbMock.$count.mockImplementation(async (table: any) => {
    if (table === actualSchema.reservations) return state.counts.reservations;
    if (table === actualSchema.waitlist) return state.counts.waitlist;
    if (table === actualSchema.customers) return state.counts.customers;
    return 0;
  });
}

function configureInsertMock() {
  insertCalls.length = 0;
  dbMock.insert.mockImplementation((table: unknown) => ({
    values: async (values: unknown) => {
      insertCalls.push({ table, values });
      return undefined;
    },
  }));
}

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.insert.mockReset();
  dbMock.$count.mockReset();
  syncMessagingChannelsFromSettingsMock.mockReset();
  configureSupportDb();
  configureInsertMock();
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
});

afterAll(() => {
  if (originalOpenAiKey) {
    process.env.OPENAI_API_KEY = originalOpenAiKey;
  } else {
    delete process.env.OPENAI_API_KEY;
  }

  if (originalOpenAiModel) {
    process.env.OPENAI_MODEL = originalOpenAiModel;
  } else {
    delete process.env.OPENAI_MODEL;
  }
});

function createApp(role?: RouteRole) {
  const app = express();
  app.use(express.json());

  if (role) {
    app.use((req, _res, next) => {
      (req as any).user = { id: "user-1", email: "user@example.com", role };
      next();
    });
  }

  app.use("/api/support", supportRouter());
  return app;
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null as unknown,
    json(payload: unknown) {
      res.body = payload;
      return res;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
  };

  return res;
}

async function request(app: express.Express, method: string, path: string, body?: unknown) {
  const server = app.listen(0);
  await new Promise<void>(resolve => server.once("listening", resolve));

  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("test server address unavailable");
    const response = await fetch(`http://127.0.0.1:${(address as AddressInfo).port}${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const parsed = text ? JSON.parse(text) : null;
    return { response, body: parsed };
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

describe("support route authorization", () => {
  it("requires support:read for diagnostics endpoints", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requireSupportRead({ user: undefined } as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });
    expect(unauthenticatedNext).not.toHaveBeenCalled();

    const viewerRes = createMockRes();
    const viewerNext = vi.fn();
    requireSupportRead({ user: { id: "u", email: "e", role: "viewer" } } as never, viewerRes as never, viewerNext);
    expect(viewerRes.statusCode).toBe(403);
    expect(viewerRes.body).toEqual({ error: "forbidden" });
    expect(viewerNext).not.toHaveBeenCalled();
  });

  it("requires support:execute for operational support actions", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requireSupportExecute({ user: undefined } as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });
    expect(unauthenticatedNext).not.toHaveBeenCalled();

    const viewerRes = createMockRes();
    const viewerNext = vi.fn();
    requireSupportExecute({ user: { id: "u", email: "e", role: "viewer" } } as never, viewerRes as never, viewerNext);
    expect(viewerRes.statusCode).toBe(403);
    expect(viewerRes.body).toEqual({ error: "forbidden" });
    expect(viewerNext).not.toHaveBeenCalled();
  });

  it("exposes the tool governance registry", async () => {
    const unauthenticated = await request(createApp(), "GET", "/api/support/tools");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "GET", "/api/support/tools");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    const manager = await request(createApp("manager"), "GET", "/api/support/tools");
    expect(manager.response.status).toBe(200);
    expect(manager.body.tools).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "db_scan",
          status: "real",
          risk: "read-only",
          decision: "real_now",
          permission: "support:read",
          approvalRequired: false,
        }),
        expect.objectContaining({
          id: "fix_inconsistencies",
          status: "real",
          risk: "operational",
          decision: "approval",
          permission: "support:execute",
          approvalRequired: true,
        }),
      ])
    );
  });

  it("allows read-only scans with support:read", async () => {
    configureSupportDb({
      settingsRows: [{ key: "whatsapp_enabled", value: "true" }],
      channelsRows: [{ code: "whatsapp", kind: "public", enabled: true }],
      tablesRows: [
        {
          id: "table-1",
          roomId: null,
          code: "T1",
          name: "Mesa 1",
          capacity: 4,
          shape: "square",
          status: "available",
          isActive: true,
          mergeRole: "single",
          x: 0,
          y: 0,
          w: 10,
          h: 10,
          rotation: 0,
          notes: null,
        },
      ],
      counts: { reservations: 3, waitlist: 2, customers: 5 },
    });

    const unauthenticated = await request(createApp(), "POST", "/api/support/scan");
    expect(unauthenticated.response.status).toBe(401);

    const viewer = await request(createApp("viewer"), "POST", "/api/support/scan");
    expect(viewer.response.status).toBe(403);

    const manager = await request(createApp("manager"), "POST", "/api/support/scan");
    expect(manager.response.status).toBe(200);
    expect(manager.body.counts).toMatchObject({
      tables: 1,
      reservations: 3,
      waitlist: 2,
      customers: 5,
      channels: 1,
      activeChannels: 1,
    });
    expect(Array.isArray(manager.body.alerts)).toBe(true);
    expect(insertCalls.some(call => String(call.values && JSON.stringify(call.values)).includes("support.scan"))).toBe(true);
  });

  it("runs checklist through support:read and surfaces the scan summary", async () => {
    configureSupportDb({
      settingsRows: [{ key: "telegram_enabled", value: "true" }],
      channelsRows: [{ code: "telegram", kind: "public", enabled: true }],
      tablesRows: [
        {
          id: "table-1",
          roomId: null,
          code: "T1",
          name: "Mesa 1",
          capacity: 4,
          shape: "square",
          status: "available",
          isActive: true,
          mergeRole: "single",
          x: 0,
          y: 0,
          w: 10,
          h: 10,
          rotation: 0,
          notes: null,
        },
      ],
    });

    const manager = await request(createApp("manager"), "POST", "/api/support/tool", {
      id: "run_checklist",
      args: { kind: "open" },
    });

    expect(manager.response.status).toBe(200);
    expect(manager.body.ok).toBe(true);
    expect(manager.body.result.kind).toBe("open");
    expect(manager.body.result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "db", ok: true }),
        expect.objectContaining({ id: "tables", ok: true }),
      ])
    );
  });

  it("blocks fix_inconsistencies until approved and permitted", async () => {
    const manager = await request(createApp("manager"), "POST", "/api/support/tool", {
      id: "fix_inconsistencies",
      args: { dryRun: true },
      confirm: true,
    });
    expect(manager.response.status).toBe(403);
    expect(manager.body).toEqual({ error: "forbidden" });

    syncMessagingChannelsFromSettingsMock.mockResolvedValueOnce([{ code: "whatsapp", enabled: true }]);
    configureSupportDb({
      settingsRows: [{ key: "whatsapp_enabled", value: "true" }],
      channelsRows: [{ code: "whatsapp", kind: "public", enabled: false }],
      tablesRows: [],
    });

    const supportWithoutApproval = await request(createApp("support"), "POST", "/api/support/tool", {
      id: "fix_inconsistencies",
      args: { dryRun: true },
    });
    expect(supportWithoutApproval.response.status).toBe(409);
    expect(supportWithoutApproval.body.error).toBe("approval_required");
    expect(syncMessagingChannelsFromSettingsMock).not.toHaveBeenCalled();

    const approved = await request(createApp("support"), "POST", "/api/support/tool", {
      id: "fix_inconsistencies",
      args: { dryRun: true },
      confirm: true,
    });
    expect(approved.response.status).toBe(200);
    expect(approved.body.ok).toBe(true);
    expect(approved.body.result.ok).toBe(true);
    expect(syncMessagingChannelsFromSettingsMock).toHaveBeenCalledTimes(1);
  });

  it("redacts secrets in chat prompts, replies and history", async () => {
    const secretMessage = "openai_api_key=sk-live-secret";
    const sanitizedHistory = [
      { role: "user", content: secretMessage },
      { role: "assistant", content: "Bearer abcdefghijkl" },
    ];

    configureSupportDb({
      supportMessagesRows: sanitizedHistory,
    });

    const history = await request(createApp("manager"), "GET", "/api/support/history?sessionId=sess-1");
    expect(history.response.status).toBe(200);
    expect(JSON.stringify(history.body)).not.toContain("sk-live-secret");
    expect(JSON.stringify(history.body)).toContain("[redacted]");

    const chat = await request(createApp("support"), "POST", "/api/support/chat", {
      sessionId: "sess-1",
      message: secretMessage,
    });
    expect(chat.response.status).toBe(200);
    expect(chat.body.mode).toBe("offline");
    expect(JSON.stringify(chat.body)).not.toContain("sk-live-secret");

    const payloads = insertCalls.map(call => call.values);
    expect(JSON.stringify(payloads)).not.toContain("sk-live-secret");
  });
});
