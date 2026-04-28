import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  type Row = Record<string, any>;
  const now = () => new Date("2026-04-23T12:00:00.000Z");
  const baseState = () => ({
    published: {
      menus: {
        houseCategories: [
          {
            id: "entradas",
            label: "Entradas",
            items: [
              {
                id: "item-1",
                name: "Petisco de teste",
                desc: "Descricao original",
                image: "/menu-real/petisco.jpg",
                sourceImage: "/menu-real/petisco.jpg",
              },
            ],
          },
        ],
        brewery: {
          items: [],
        },
      },
      notices: [],
      hoursOverrides: [],
    },
    draft: null,
    hasDraft: false,
  });

  const state = {
    memoryLong: [] as Row[],
    memoryShort: [] as Row[],
    managerTasks: [] as Row[],
    messagingAlerts: [] as Row[],
    supportAudit: [] as Row[],
    restaurantEvents: [] as Row[],
    outboundCalls: [] as Row[],
    telegramTasks: [] as Row[],
    siteState: baseState(),
  };

  const tableField = (table: string, field: string) => `${table}.${field}`;
  const schema = {
    memoryLong: { __table: "memoryLong", key: tableField("memoryLong", "key"), value: tableField("memoryLong", "value"), createdAt: tableField("memoryLong", "createdAt") },
    memoryShort: { __table: "memoryShort", key: tableField("memoryShort", "key"), value: tableField("memoryShort", "value"), createdAt: tableField("memoryShort", "createdAt") },
    managerTasks: {
      __table: "managerTasks",
      id: tableField("managerTasks", "id"),
      taskType: tableField("managerTasks", "taskType"),
      title: tableField("managerTasks", "title"),
      description: tableField("managerTasks", "description"),
      status: tableField("managerTasks", "status"),
      priority: tableField("managerTasks", "priority"),
      payload: tableField("managerTasks", "payload"),
      updatedAt: tableField("managerTasks", "updatedAt"),
      createdAt: tableField("managerTasks", "createdAt"),
    },
    messagingAlerts: {
      __table: "messagingAlerts",
      id: tableField("messagingAlerts", "id"),
      status: tableField("messagingAlerts", "status"),
      title: tableField("messagingAlerts", "title"),
      severity: tableField("messagingAlerts", "severity"),
      message: tableField("messagingAlerts", "message"),
      createdAt: tableField("messagingAlerts", "createdAt"),
    },
    supportAudit: {
      __table: "supportAudit",
      id: tableField("supportAudit", "id"),
      action: tableField("supportAudit", "action"),
      payload: tableField("supportAudit", "payload"),
      createdAt: tableField("supportAudit", "createdAt"),
    },
    restaurantEvents: {
      __table: "restaurantEvents",
      id: tableField("restaurantEvents", "id"),
      title: tableField("restaurantEvents", "title"),
      eventDate: tableField("restaurantEvents", "eventDate"),
      houseKey: tableField("restaurantEvents", "houseKey"),
      notes: tableField("restaurantEvents", "notes"),
      updatedAt: tableField("restaurantEvents", "updatedAt"),
      createdAt: tableField("restaurantEvents", "createdAt"),
    },
    reservations: {
      __table: "reservations",
      roomId: tableField("reservations", "roomId"),
      reservationDate: tableField("reservations", "reservationDate"),
      reservationTime: tableField("reservations", "reservationTime"),
      customerName: tableField("reservations", "customerName"),
      partySize: tableField("reservations", "partySize"),
      status: tableField("reservations", "status"),
      createdAt: tableField("reservations", "createdAt"),
    },
    waitlist: {
      __table: "waitlist",
      status: tableField("waitlist", "status"),
      createdAt: tableField("waitlist", "createdAt"),
    },
  };

  const readTable = (tableName: string) => {
    switch (tableName) {
      case "memoryLong":
        return state.memoryLong;
      case "memoryShort":
        return state.memoryShort;
      case "managerTasks":
        return state.managerTasks;
      case "messagingAlerts":
        return state.messagingAlerts;
      case "supportAudit":
        return state.supportAudit;
      case "restaurantEvents":
        return state.restaurantEvents;
      case "reservations":
        return [];
      case "waitlist":
        return [];
      default:
        return [];
    }
  };

  const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
  const fieldName = (field: string) => field.split(".").pop()!;
  const likeNeedle = (value: string) => value.replace(/%/g, "");

  const matches = (row: Row, condition: any): boolean => {
    if (!condition) return true;
    switch (condition.op) {
      case "eq":
        return row[fieldName(condition.field)] === condition.value;
      case "like":
        return String(row[fieldName(condition.field)] ?? "").includes(likeNeedle(condition.value));
      case "and":
        return condition.conditions.every((entry: any) => matches(row, entry));
      case "or":
        return condition.conditions.some((entry: any) => matches(row, entry));
      case "gte":
        return String(row[fieldName(condition.field)] ?? "") >= String(condition.value);
      case "lte":
        return String(row[fieldName(condition.field)] ?? "") <= String(condition.value);
      default:
        return true;
    }
  };

  const applyOrder = (rows: Row[], orders: any[]) => {
    if (!orders.length) return rows;
    const [first] = orders;
    const key = fieldName(first.field ?? first);
    const sorted = [...rows].sort((left, right) => {
      const leftValue = left[key] ?? null;
      const rightValue = right[key] ?? null;
      if (leftValue === rightValue) return 0;
      return leftValue > rightValue ? 1 : -1;
    });
    return first.op === "desc" ? sorted.reverse() : sorted;
  };

  const query = (rows: Row[]) => {
    let working = [...rows];
    const api: any = {
      where(condition: any) {
        working = working.filter(row => matches(row, condition));
        return api;
      },
      orderBy(...orders: any[]) {
        working = applyOrder(working, orders);
        return api;
      },
      limit(count: number) {
        working = working.slice(0, count);
        return Promise.resolve(clone(working));
      },
      then(resolve: (value: Row[]) => unknown, reject?: (reason: unknown) => unknown) {
        return Promise.resolve(clone(working)).then(resolve, reject);
      },
    };
    return api;
  };

  const insertInto = (tableName: string) => {
    const target = readTable(tableName);
    const api: any = {
      values(input: Row | Row[]) {
        const rows = Array.isArray(input) ? input : [input];
        const inserted = rows.map((row, index) => {
          const createdAt = new Date(now().getTime() + target.length + index).toISOString();
          const prepared = {
            id: row.id ?? `${tableName}-${target.length + index + 1}`,
            ...row,
            createdAt,
            updatedAt: row.updatedAt ?? createdAt,
          };
          target.push(clone(prepared));
          return prepared;
        });
        const promise: any = Promise.resolve(inserted);
        promise.$returningId = () => Promise.resolve(inserted.map(row => ({ id: row.id })));
        return promise;
      },
    };
    return api;
  };

  const updateTable = (tableName: string) => {
    const target = readTable(tableName);
    let patch: Row = {};
    const api: any = {
      set(nextPatch: Row) {
        patch = nextPatch;
        return api;
      },
      where(condition: any) {
        target.forEach((row, index) => {
          if (matches(row, condition)) {
            target[index] = { ...row, ...clone(patch) };
          }
        });
        return Promise.resolve();
      },
    };
    return api;
  };

  const deleteFrom = (tableName: string) => {
    const target = readTable(tableName);
    return {
      where(condition: any) {
        for (let index = target.length - 1; index >= 0; index -= 1) {
          if (matches(target[index], condition)) {
            target.splice(index, 1);
          }
        }
        return Promise.resolve();
      },
    };
  };

  const db = {
    select: () => ({
      from(table: { __table: string }) {
        return query(readTable(table.__table));
      },
    }),
    insert: (table: { __table: string }) => insertInto(table.__table),
    update: (table: { __table: string }) => updateTable(table.__table),
    delete: (table: { __table: string }) => deleteFrom(table.__table),
  };

  const reset = () => {
    state.memoryLong = [];
    state.memoryShort = [];
    state.managerTasks = [];
    state.messagingAlerts = [];
    state.supportAudit = [];
    state.restaurantEvents = [];
    state.outboundCalls = [];
    state.telegramTasks = [];
    state.siteState = baseState();
  };

  return { state, schema, db, reset, baseState };
});

vi.mock("drizzle-orm", () => ({
  eq: (field: string, value: unknown) => ({ op: "eq", field, value }),
  desc: (field: string) => ({ op: "desc", field }),
  like: (field: string, value: string) => ({ op: "like", field, value }),
  and: (...conditions: any[]) => ({ op: "and", conditions }),
  or: (...conditions: any[]) => ({ op: "or", conditions }),
  gte: (field: string, value: unknown) => ({ op: "gte", field, value }),
  lte: (field: string, value: unknown) => ({ op: "lte", field, value }),
}));

vi.mock("../db", () => ({
  db: mocks.db,
  schema: mocks.schema,
}));

vi.mock("../content/siteContent", () => ({
  buildMenuItemPreviewCard: (state: any, categoryId: string, itemName: string) => {
    const category = state.menus.houseCategories.find((entry: any) => entry.id === categoryId);
    const item = category?.items.find((entry: any) => entry.name === itemName) || null;
    return item ? { categoryId, categoryLabel: category.label, item } : null;
  },
  buildSiteContentSummary: () => "Resumo do conteudo",
  clonePublishedSiteContent: (value: any) => JSON.parse(JSON.stringify(value)),
  discardDraftState: (state: any) => ({ ...state, draft: null, hasDraft: false }),
  ensureDraftState: (state: any) => state,
  findHoursOverrideByDate: () => null,
  getPublishedBreweryCard: () => null,
  getPublishedHouseCategory: (state: any, categoryId: string) => state.menus.houseCategories.find((entry: any) => entry.id === categoryId) || null,
  loadSiteContentState: async () => JSON.parse(JSON.stringify(mocks.state.siteState)),
  publishDraftState: (state: any) => ({ ...state, published: state.draft ?? state.published, draft: null, hasDraft: false }),
  removeDraftBreweryCard: (state: any) => state,
  removeDraftHoursOverride: (state: any) => state,
  removeDraftMenuItem: (state: any, input: any) => {
    const next = JSON.parse(JSON.stringify(state));
    const category = next.published.menus.houseCategories.find((entry: any) => entry.id === input.categoryId);
    if (category) {
      category.items = category.items.filter((entry: any) => entry.id !== input.matchByIdOrName && entry.name !== input.matchByIdOrName);
    }
    next.hasDraft = true;
    next.draft = next.published;
    return next;
  },
  removeDraftNotice: (state: any) => state,
  saveSiteContentState: async (state: any) => {
    mocks.state.siteState = JSON.parse(JSON.stringify(state));
  },
  upsertDraftBreweryCard: (state: any) => state,
  upsertDraftHoursOverride: (state: any) => state,
  upsertDraftMenuItem: (state: any, input: any) => {
    const next = JSON.parse(JSON.stringify(state));
    const category = next.published.menus.houseCategories.find((entry: any) => entry.id === input.categoryId);
    const idx = category.items.findIndex((entry: any) => entry.id === input.item.id || entry.name === input.matchByIdOrName);
    if (idx >= 0) {
      category.items[idx] = { ...category.items[idx], ...input.item };
    } else {
      category.items.push(input.item);
    }
    next.hasDraft = true;
    next.draft = next.published;
    return next;
  },
  upsertDraftNotice: (state: any) => state,
  upsertSiteHoursOverride: (state: any) => state,
  upsertSiteNotice: (state: any) => state,
}));

vi.mock("../content/menuMedia", () => ({
  buildMenuMediaAbsoluteUrl: (value: string) => value,
  saveMenuMediaFile: async () => ({ publicPath: "/menu-real/upload.jpg" }),
}));

vi.mock("../reservations/rooms", () => ({
  listReservationRooms: async () => [
    { roomId: "room-jd", houseKey: "jundiai", label: "Holy Water Jundiaí" },
  ],
}));

vi.mock("./service", () => ({
  createTelegramTask: async (input: any) => {
    const row = {
      id: `task-${mocks.state.managerTasks.length + 1}`,
      taskType: input.taskType ?? "task",
      title: input.title,
      description: input.description ?? null,
      status: "open",
      priority: input.priority ?? "normal",
      payload: input.payload ?? null,
      createdAt: new Date("2026-04-23T12:00:00.000Z").toISOString(),
      updatedAt: new Date("2026-04-23T12:00:00.000Z").toISOString(),
    };
    mocks.state.managerTasks.push(row);
    mocks.state.telegramTasks.push(row);
    return row;
  },
  createTelegramAlertSafe: async () => null,
  sendPublicOutboundMessage: async (input: any) => {
    mocks.state.outboundCalls.push(input);
    return {
      message: { status: "sent" },
    };
  },
}));

vi.mock("./telegramTrace", () => ({
  createTelegramTrace: () => ({
    traceId: "trace-test",
    info: vi.fn(),
    warn: vi.fn(),
  }),
}));

vi.mock("./telegram", () => ({
  getTelegramFile: async () => ({ ok: false, status: 404, description: "not-found" }),
  sendTelegramMessage: async () => null,
  sendTelegramPhoto: async () => null,
}));

vi.mock("./chatContract", () => ({
  buildCurrentDateTimeLine: () => "Agora: 23/04/2026 09:00 BRT",
  buildSharedPlannerContractGuidance: () => "guidance",
}));

import { handleTelegramExecutiveMessage } from "./telegramAssistant";

describe("telegram executive flows", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-23T12:00:00.000Z"));
    mocks.reset();
    process.env.OPENAI_API_KEY = "test-key";
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens a deterministic confirmation when removing a menu item from guided navigation", async () => {
    mocks.state.memoryLong.push({
      key: "telegram:chat-1:nav",
      value: JSON.stringify({
        version: 1,
        status: "active",
        view: "menu_remove_item",
        workflow: { workflow: "menu_remove", step: "select_item" },
        createdAt: "2026-04-23T12:00:00.000Z",
        updatedAt: "2026-04-23T12:00:00.000Z",
        data: { categoryId: "entradas", categoryLabel: "Entradas" },
      }),
      createdAt: "2026-04-23T12:00:00.000Z",
    });

    const result = await handleTelegramExecutiveMessage({
      chatId: "chat-1",
      messageId: 10,
      senderName: "Cesar",
      text: "Petisco de teste",
      telegramConfig: { botToken: "token", managerChatId: "1" } as never,
    });

    expect(result.handled).toBe(true);
    expect(result.replyMessages[0]?.kind).toBe("text");
    expect((result.replyMessages[0] as { text?: string }).text).toMatch(/confirma/i);

    const pendingEntry = mocks.state.memoryLong.filter(entry => entry.key === "telegram:chat-1:pending").at(-1);
    const pendingState = pendingEntry ? JSON.parse(pendingEntry.value) : null;
    expect(pendingState?.reason).toBe("confirmation");
    expect(pendingState?.plan?.actions?.[0]?.kind).toBe("menu_remove");
  });

  it("opens a deterministic confirmation when removing an event from guided navigation", async () => {
    mocks.state.restaurantEvents.push({
      id: "event-1",
      title: "Happy Teste",
      eventDate: "2026-05-01",
      houseKey: null,
      notes: null,
      createdAt: "2026-04-23T12:00:00.000Z",
      updatedAt: "2026-04-23T12:00:00.000Z",
    });
    mocks.state.memoryLong.push({
      key: "telegram:chat-2:nav",
      value: JSON.stringify({
        version: 1,
        status: "active",
        view: "event_remove_select",
        workflow: { workflow: "event_remove", step: "select_item" },
        createdAt: "2026-04-23T12:00:00.000Z",
        updatedAt: "2026-04-23T12:00:00.000Z",
        data: null,
      }),
      createdAt: "2026-04-23T12:00:00.000Z",
    });

    const result = await handleTelegramExecutiveMessage({
      chatId: "chat-2",
      messageId: 11,
      senderName: "Cesar",
      text: "Happy Teste",
      telegramConfig: { botToken: "token", managerChatId: "1" } as never,
    });

    expect(result.handled).toBe(true);
    expect((result.replyMessages[0] as { text?: string }).text).toMatch(/evento/i);
    const pendingEntry = mocks.state.memoryLong.filter(entry => entry.key === "telegram:chat-2:pending").at(-1);
    const pendingState = pendingEntry ? JSON.parse(pendingEntry.value) : null;
    expect(pendingState?.plan?.actions?.[0]?.kind).toBe("event_remove");
    expect(pendingState?.guidedContext?.kind).toBe("event_remove");
  });

  it("fills the guided menu edit context before confirmation", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                reply: "Perfeito. Vou atualizar a descrição.",
                replyFormat: "plain",
                needsClarification: false,
                clarificationQuestion: null,
                publishRequested: false,
                discardRequested: false,
                previewRequested: true,
                memorySummary: "Editar item do cardápio",
                actions: [
                  {
                    kind: "menu_upsert",
                    data: {
                      description: "Nova descricao premium",
                    },
                  },
                ],
              }),
            },
          },
        ],
      }),
    }) as never);

    mocks.state.memoryLong.push({
      key: "telegram:chat-3:nav",
      value: JSON.stringify({
        version: 1,
        status: "active",
        view: "menu_edit_capture",
        workflow: { workflow: "menu_edit", step: "capture_payload" },
        createdAt: "2026-04-23T12:00:00.000Z",
        updatedAt: "2026-04-23T12:00:00.000Z",
        data: { categoryId: "entradas", categoryLabel: "Entradas", itemName: "Petisco de teste" },
      }),
      createdAt: "2026-04-23T12:00:00.000Z",
    });

    const result = await handleTelegramExecutiveMessage({
      chatId: "chat-3",
      messageId: 12,
      senderName: "Cesar",
      text: "descricao: Nova descricao premium",
      telegramConfig: { botToken: "token", managerChatId: "1" } as never,
    });

    expect(result.handled).toBe(true);
    expect((result.replyMessages.at(-1) as { text?: string }).text).toMatch(/confirma/i);
    const pendingEntry = mocks.state.memoryLong.filter(entry => entry.key === "telegram:chat-3:pending").at(-1);
    const pendingState = pendingEntry ? JSON.parse(pendingEntry.value) : null;
    expect(pendingState?.plan?.actions?.[0]?.data?.itemName).toBe("Petisco de teste");
    expect(pendingState?.plan?.actions?.[0]?.data?.categoryId).toBe("entradas");
  });

  it("moves sensitive public outbound to approval and only executes after explicit approval", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                reply: "Posso preparar esse envio.",
                replyFormat: "plain",
                needsClarification: false,
                clarificationQuestion: null,
                publishRequested: false,
                discardRequested: false,
                previewRequested: false,
                memorySummary: "Enviar mensagem para Celso",
                actions: [
                  {
                    kind: "public_message",
                    data: {
                      channelCode: "whatsapp",
                      displayName: "Celso",
                      phone: "11999999999",
                      content: "Oi, Celso.",
                    },
                  },
                ],
              }),
            },
          },
        ],
      }),
    }) as never);

    const firstTurn = await handleTelegramExecutiveMessage({
      chatId: "chat-4",
      messageId: 20,
      senderName: "Cesar",
      text: "mande um oi no whatsapp para Celso",
      telegramConfig: { botToken: "token", managerChatId: "1" } as never,
    });
    expect(firstTurn.handled).toBe(true);
    expect((firstTurn.replyMessages.at(-1) as { text?: string }).text).toMatch(/confirma/i);

    await vi.advanceTimersByTimeAsync(5);
    const secondTurn = await handleTelegramExecutiveMessage({
      chatId: "chat-4",
      messageId: 21,
      senderName: "Cesar",
      text: "Sim",
      telegramConfig: { botToken: "token", managerChatId: "1" } as never,
    });
    expect(secondTurn.handled).toBe(true);
    expect((secondTurn.replyMessages[0] as { text?: string }).text).toMatch(/Aprova/i);
    expect(mocks.state.managerTasks.some(task => task.taskType === "approval")).toBe(true);
    expect(mocks.state.outboundCalls).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(5);
    const thirdTurn = await handleTelegramExecutiveMessage({
      chatId: "chat-4",
      messageId: 22,
      senderName: "Cesar",
      text: "Aprovar",
      telegramConfig: { botToken: "token", managerChatId: "1" } as never,
    });
    expect(thirdTurn.handled).toBe(true);
    expect(mocks.state.outboundCalls).toHaveLength(1);
    expect(mocks.state.managerTasks[0]?.status).toBe("completed");
  });

  it("preserves clarification safely when a generic ack does not resolve the pending action", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        text: async () => JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply: "Qual é a mensagem que você deseja enviar para o Celso?",
                  replyFormat: "plain",
                  needsClarification: true,
                  clarificationQuestion: "Qual é a mensagem que você deseja enviar para o Celso?",
                  publishRequested: false,
                  discardRequested: false,
                  previewRequested: false,
                  memorySummary: "Enviar mensagem para Celso",
                  actions: [],
                }),
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply: "A mensagem para o Celso foi enviada com sucesso!",
                  replyFormat: "plain",
                  needsClarification: false,
                  clarificationQuestion: null,
                  publishRequested: false,
                  discardRequested: false,
                  previewRequested: false,
                  memorySummary: "Enviar mensagem para Celso",
                  actions: [],
                }),
              },
            },
          ],
        }),
      }) as never);

    const firstTurn = await handleTelegramExecutiveMessage({
      chatId: "chat-5",
      messageId: 30,
      senderName: "Cesar",
      text: "Vc pode enviar uma mensagem para o Celso pelo whatsapp ?",
      telegramConfig: { botToken: "token", managerChatId: "1" } as never,
    });
    expect(firstTurn.handled).toBe(true);
    expect((firstTurn.replyMessages[0] as { text?: string }).text).toMatch(/qual é a mensagem/i);

    const secondTurn = await handleTelegramExecutiveMessage({
      chatId: "chat-5",
      messageId: 31,
      senderName: "Cesar",
      text: "Ok",
      telegramConfig: { botToken: "token", managerChatId: "1" } as never,
    });

    expect(secondTurn.handled).toBe(true);
    expect(mocks.state.outboundCalls).toHaveLength(0);
    expect((secondTurn.replyMessages[0] as { text?: string }).text).toMatch(/qual é a mensagem/i);
    expect((secondTurn.replyMessages[0] as { text?: string }).text).not.toMatch(/foi enviada com sucesso/i);

    const pendingEntry = mocks.state.memoryLong.filter(entry => entry.key === "telegram:chat-5:pending").at(-1);
    const pendingState = pendingEntry ? JSON.parse(pendingEntry.value) : null;
    expect(pendingState?.status).toBe("active");
    expect(pendingState?.reason).toBe("clarification");
  });
});
