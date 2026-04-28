import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import * as holywater from "./holywater";
import * as db from "./db";
import { COOKIE_NAME } from "../shared/const";
import type { TrpcContext } from "./_core/context";

// Mock database functions
vi.mock("./db", () => ({
  getOrCreateSession: vi.fn().mockResolvedValue({ sessionId: "test-session", id: 1 }),
  saveMessage: vi.fn().mockResolvedValue(undefined),
  getSessionMessages: vi.fn().mockResolvedValue([]),
  getAllReservations: vi.fn().mockResolvedValue([]),
  updateReservationStatus: vi.fn().mockResolvedValue(undefined),
  getSetting: vi.fn().mockResolvedValue(null),
  setSetting: vi.fn().mockResolvedValue(undefined),
  getAllSettings: vi.fn().mockResolvedValue({}),
  getAllSessions: vi.fn().mockResolvedValue([]),
  getAllMessages: vi.fn().mockResolvedValue([]),
  updateSessionInfo: vi.fn().mockResolvedValue(undefined),
  upsertUser: vi.fn().mockResolvedValue(undefined),
  getUserByOpenId: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./holywater", () => ({
  createHolywaterPublicReservation: vi.fn().mockResolvedValue({
    ok: true,
    reservation: {
      id: 99,
      clientName: "Jo?o Silva",
      clientPhone: "11999999999",
    },
  }),
  getHolywaterBaseUrl: vi.fn().mockReturnValue("https://app.meugerenciador.pro"),
  getHolywaterLoginUrl: vi.fn().mockReturnValue("https://app.meugerenciador.pro/login"),
  getHolywaterRealtimeUrl: vi.fn().mockReturnValue("https://app.meugerenciador.pro"),
  getHolywaterSiteSnapshot: vi.fn().mockResolvedValue({
    site: {
      restaurantName: "Holy Water Jundiaí",
      brandName: "Holy Water Jundiaí",
      logoUrl: "https://example.com/logo.png",
      location: "Rua Exemplo, 123",
      hours: { open: "11:30", close: "23:00", label: "Todos os dias · 11h30 às 23h00" },
      whatsapp: { phoneDigits: "11970207853", display: "(11) 97020-7853", url: "https://wa.me/5511970207853" },
      instagram: { username: "holywaterjundiai", url: "https://www.instagram.com/holywaterjundiai/" },
      facebook: { display: "Holy Water Jundiaí", url: "https://www.facebook.com/holywaterjundiai/" },
      reservationSlots: [],
      reservationRooms: [
        {
          roomId: "11111111-1111-4111-8111-111111111111",
          houseKey: "jundiai",
          label: "Holy Water Jundiaí",
          shortLabel: "Jundiaí",
          address: "Rua Exemplo, 123",
          hoursLabel: "Todos os dias · 11h30 às 23h00",
          googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=Rua%20Exemplo%2C%20123",
          maxPartySize: 20,
          notes: null,
        },
      ],
      houses: [
        {
          key: "jundiai",
          label: "Holy Water Jundiaí",
          shortLabel: "Jundiaí",
          address: "Rua Exemplo, 123",
          hoursLabel: "Todos os dias · 11h30 às 23h00",
          instagram: "holywaterjundiai",
          whatsappDigits: "11911111197",
          phoneDisplay: "(11) 91111-1197",
          whatsappUrl: "https://api.whatsapp.com/send?phone=5511911111197",
          googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=Rua%20Exemplo%2C%20123",
          maxPartySize: 20,
          notes: null,
        },
      ],
    },
    events: [],
  }),
  sendHolywaterPublicChat: vi.fn().mockResolvedValue({
    ok: true,
    reply: "Olá! Como posso ajudar?",
    result: null,
  }),
}));

// Mock LLM
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "Olá! Como posso ajudar?" } }],
  }),
}));

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function createAdminContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "admin-user",
      email: "admin@holywater.com",
      name: "Admin",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function createUserContext(): TrpcContext {
  return {
    user: {
      id: 2,
      openId: "regular-user",
      email: "user@example.com",
      name: "User",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

// --- Auth Tests ---

describe("auth.logout", () => {
  it("clears the session cookie and reports success", async () => {
    const ctx = createAdminContext();
    const clearedCookies: { name: string; options: Record<string, unknown> }[] = [];
    ctx.res.clearCookie = (name: string, options: Record<string, unknown>) => {
      clearedCookies.push({ name, options });
    };

    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();

    expect(result).toEqual({ success: true });
    expect(clearedCookies).toHaveLength(1);
    expect(clearedCookies[0]?.name).toBe(COOKIE_NAME);
  });

  it("returns null user for public context", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const user = await caller.auth.me();
    expect(user).toBeNull();
  });
});

// --- Chat Tests ---

describe("chat.sendMessage", () => {
  it("sends a message and returns a response", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.chat.sendMessage({
      sessionId: "test-session-123",
      message: "Ol?, quais s?o os hor?rios?",
    });

    expect(result).toHaveProperty("response");
    expect(typeof result.response).toBe("string");
    expect(result.response.length).toBeGreaterThan(0);
  });

  it("marks the session for human handoff when holywater escalates", async () => {
    vi.mocked(holywater.sendHolywaterPublicChat).mockResolvedValueOnce({
      ok: true,
      reply: "Claro, vou encaminhar para um atendente humano.",
      result: {
        handoffRequested: true,
        conversationStatus: "needs_human",
        alertId: "alert-123",
      },
    });

    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.chat.sendMessage({
      sessionId: "test-session-handoff",
      message: "Quero falar com um atendente humano",
    });

    expect(result.response).toContain("atendente humano");
    expect(vi.mocked(db.updateSessionInfo)).toHaveBeenCalledWith(
      "test-session-handoff",
      expect.objectContaining({
        status: "needs_human",
        lastAlertType: "human_handoff",
      })
    );
  });

  it("rejects empty messages", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.chat.sendMessage({ sessionId: "test", message: "" })
    ).rejects.toThrow();
  });

  it("rejects messages that are too long", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.chat.sendMessage({ sessionId: "test", message: "a".repeat(2001) })
    ).rejects.toThrow();
  });
});

describe("chat.getHistory", () => {
  it("returns message history for a session", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.chat.getHistory({ sessionId: "test-session" });
    expect(Array.isArray(result)).toBe(true);
  });
});

// --- Reservations Tests ---

describe("sitePublic.createReservation", () => {
  it("creates a reservation with valid data", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.sitePublic.createReservation({
      clientName: "Jo?o Silva",
      clientPhone: "11999999999",
      roomId: "11111111-1111-4111-8111-111111111111",
      date: "2025-03-01",
      time: "19h00",
      partySize: 2,
    });

    expect(result).toBeDefined();
    expect(result?.reservation?.clientName).toBe("Jo?o Silva");
  });

  it("rejects reservation with invalid email", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.sitePublic.createReservation({
        clientName: "Jo?o",
        clientPhone: "11999999999",
        date: "2025-03-01",
        time: "19h00",
        partySize: 2,
        clientEmail: "invalid-email",
      })
    ).rejects.toThrow();
  });

  it("rejects reservation with party size 0", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.sitePublic.createReservation({
        clientName: "Jo?o",
        clientPhone: "11999999999",
        date: "2025-03-01",
        time: "19h00",
        partySize: 0,
      })
    ).rejects.toThrow();
  });
});

describe("reservations.list (admin only)", () => {
  it("allows admin to list reservations", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.reservations.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("blocks non-admin from listing reservations", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.reservations.list()).rejects.toThrow("FORBIDDEN");
  });
});

describe("sitePublic.snapshot", () => {
  it("returns public app URLs for login and realtime messaging", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    vi.mocked(holywater.getHolywaterSiteSnapshot).mockResolvedValueOnce({
      site: {
        restaurantName: "Holy Water Jundiaí",
        brandName: "Holy Water Jundiaí",
        logoUrl: "https://example.com/logo.png",
        location: "Rua Exemplo, 123",
        hours: { open: "11:30", close: "23:00", label: "Todos os dias · 11h30 às 23h00" },
        whatsapp: { phoneDigits: "11970207853", display: "(11) 97020-7853", url: "https://wa.me/5511970207853" },
        instagram: { username: "holywaterjundiai", url: "https://www.instagram.com/holywaterjundiai/" },
        facebook: { display: "Holy Water Jundiaí", url: "https://www.facebook.com/holywaterjundiai/" },
        reservationSlots: [],
        reservationRooms: [],
        houses: [
          {
            key: "jundiai",
            label: "Holy Water Jundiaí",
            shortLabel: "Jundiaí",
            address: "Rua Exemplo, 123",
            hoursLabel: "Todos os dias · 11h30 às 23h00",
            instagram: "holywaterjundiai",
            whatsappDigits: "11911111197",
            phoneDisplay: "(11) 91111-1197",
            whatsappUrl: "https://api.whatsapp.com/send?phone=5511911111197",
            googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=Rua%20Exemplo%2C%20123",
            maxPartySize: 20,
            notes: null,
          },
          {
            key: "scs",
            label: "Holy Water São Caetano do Sul",
            shortLabel: "São Caetano do Sul",
            address: "Rua Exemplo, 456",
            hoursLabel: "Todos os dias · 11h30 às 23h00",
            instagram: "holywaterscs",
            whatsappDigits: "11900000000",
            phoneDisplay: "(11) 90000-0000",
            whatsappUrl: "https://api.whatsapp.com/send?phone=5511900000000",
            googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=Rua%20Exemplo%2C%20456",
            maxPartySize: 80,
            notes: null,
          },
        ],
      },
      events: [],
    });

    const snapshot = await caller.sitePublic.snapshot();

    expect(snapshot.loginUrl).toBe("https://app.meugerenciador.pro/login");
    expect(snapshot.appUrl).toBe("https://app.meugerenciador.pro");
    expect(snapshot.realtimeUrl).toBe("https://app.meugerenciador.pro");
    expect(snapshot.site.whatsapp.phoneDigits).toBe("11911111197");
    expect(snapshot.site.whatsapp.display).toBe("(11) 91111-1197");
    expect(snapshot.site.houses?.find((house) => house.key === "jundiai")?.phoneDisplay).toBe("(11) 91111-1197");
    expect(snapshot.site.houses?.find((house) => house.key === "scs")?.phoneDisplay).toBe("(11) 91421-1434");
  });
});
// --- Admin Tests ---

describe("admin.getSettings", () => {
  it("allows admin to get settings", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.admin.getSettings();
    expect(typeof result).toBe("object");
  });

  it("blocks non-admin from getting settings", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.admin.getSettings()).rejects.toThrow("FORBIDDEN");
  });

  it("blocks unauthenticated users from getting settings", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.admin.getSettings()).rejects.toThrow();
  });
});

describe("admin.setSetting", () => {
  it("allows admin to set a setting", async () => {
    const ctx = createAdminContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.admin.setSetting({
      key: "webhook_url",
      value: "https://example.com/webhook",
    });

    expect(result).toEqual({ success: true });
  });

  it("blocks non-admin from setting values", async () => {
    const ctx = createUserContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.admin.setSetting({ key: "webhook_url", value: "https://evil.com" })
    ).rejects.toThrow("FORBIDDEN");
  });
});


