import express from "express";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authMiddleware } from "../auth/middleware";
import { signToken } from "../auth/jwt";

const {
  createTelegramAlertMock,
  createTelegramDocumentMock,
  createTelegramTaskMock,
  getServiceCaseByIdEndpointReadOnlyMock,
  getServiceCaseByProtocolEndpointReadOnlyMock,
  getConversationBundleMock,
  getMessagingStatusMock,
  ingestPublicMessageMock,
  listManagerContactsMock,
  listManagerDocumentsMock,
  listManagerTasksMock,
  listMessagingAlertsMock,
  listMessagingChannelsMock,
  listMessagingContactsMock,
  listMessagingConversationsMock,
  listServiceCasesEndpointReadOnlyMock,
  recordPublicOutboundMessageMock,
  retryPublicOutboundMessageMock,
  upsertInstagramChannelConfigMock,
  updateConversationStatusMock,
} = vi.hoisted(() => {
  return {
    createTelegramAlertMock: vi.fn(),
    createTelegramDocumentMock: vi.fn(),
    createTelegramTaskMock: vi.fn(),
    getServiceCaseByIdEndpointReadOnlyMock: vi.fn(),
    getServiceCaseByProtocolEndpointReadOnlyMock: vi.fn(),
    getConversationBundleMock: vi.fn(),
    getMessagingStatusMock: vi.fn(),
    ingestPublicMessageMock: vi.fn(),
    listManagerContactsMock: vi.fn(),
    listManagerDocumentsMock: vi.fn(),
    listManagerTasksMock: vi.fn(),
    listMessagingAlertsMock: vi.fn(),
    listMessagingChannelsMock: vi.fn(),
    listMessagingContactsMock: vi.fn(),
    listMessagingConversationsMock: vi.fn(),
    listServiceCasesEndpointReadOnlyMock: vi.fn(),
    recordPublicOutboundMessageMock: vi.fn(),
    retryPublicOutboundMessageMock: vi.fn(),
    upsertInstagramChannelConfigMock: vi.fn(),
    updateConversationStatusMock: vi.fn(),
  };
});

vi.mock("../messaging/service", () => ({
  createTelegramAlert: createTelegramAlertMock,
  createTelegramDocument: createTelegramDocumentMock,
  createTelegramTask: createTelegramTaskMock,
  getConversationBundle: getConversationBundleMock,
  getMessagingStatus: getMessagingStatusMock,
  ingestPublicMessage: ingestPublicMessageMock,
  listManagerContacts: listManagerContactsMock,
  listManagerDocuments: listManagerDocumentsMock,
  listManagerTasks: listManagerTasksMock,
  listMessagingAlerts: listMessagingAlertsMock,
  listMessagingChannels: listMessagingChannelsMock,
  listMessagingContacts: listMessagingContactsMock,
  listMessagingConversations: listMessagingConversationsMock,
  recordPublicOutboundMessage: recordPublicOutboundMessageMock,
  retryPublicOutboundMessage: retryPublicOutboundMessageMock,
  updateConversationStatus: updateConversationStatusMock,
}));

vi.mock("../modules/channels/instagram", () => ({
  upsertInstagramChannelConfig: upsertInstagramChannelConfigMock,
}));

vi.mock("../modules/contactCenter/serviceCases/endpointService", () => ({
  getServiceCaseByIdEndpointReadOnly: getServiceCaseByIdEndpointReadOnlyMock,
  getServiceCaseByProtocolEndpointReadOnly: getServiceCaseByProtocolEndpointReadOnlyMock,
  listServiceCasesEndpointReadOnly: listServiceCasesEndpointReadOnlyMock,
}));

import { messagingRouter } from "./messaging";

type RouteRole = "admin" | "manager" | "support" | "attendant" | "viewer";

const TEST_JWT_SECRET = "test-messaging-router-secret";

beforeEach(() => {
  createTelegramAlertMock.mockReset();
  createTelegramDocumentMock.mockReset();
  createTelegramTaskMock.mockReset();
  getMessagingStatusMock.mockReset();
  ingestPublicMessageMock.mockReset();
  listMessagingChannelsMock.mockReset();
  listMessagingConversationsMock.mockReset();
  listMessagingAlertsMock.mockReset();
  listMessagingContactsMock.mockReset();
  listManagerContactsMock.mockReset();
  listManagerDocumentsMock.mockReset();
  listManagerTasksMock.mockReset();
  getConversationBundleMock.mockReset();
  listServiceCasesEndpointReadOnlyMock.mockReset();
  getServiceCaseByIdEndpointReadOnlyMock.mockReset();
  getServiceCaseByProtocolEndpointReadOnlyMock.mockReset();
  recordPublicOutboundMessageMock.mockReset();
  retryPublicOutboundMessageMock.mockReset();
  updateConversationStatusMock.mockReset();
  upsertInstagramChannelConfigMock.mockReset();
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

  app.use("/api/messaging", messagingRouter());
  return app;
}

function createAuthedApp() {
  const app = express();
  app.use(express.json());
  app.use("/api", authMiddleware(TEST_JWT_SECRET));
  app.use("/api/messaging", messagingRouter());
  return app;
}

function buildAuthHeaders(role: RouteRole, tokenOverride?: string) {
  const token =
    tokenOverride ??
    signToken(
      {
        sub: `user-${role}`,
        email: `${role}@example.com`,
        role,
      },
      TEST_JWT_SECRET
    );

  return { authorization: `Bearer ${token}` };
}

async function request(
  app: express.Express,
  method: string,
  path: string,
  body?: unknown,
  headers?: Record<string, string>
) {
  const server = app.listen(0);
  await new Promise<void>(resolve => server.once("listening", resolve));

  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("test server address unavailable");
    const response = await fetch(`http://127.0.0.1:${(address as AddressInfo).port}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(headers ?? {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const parsed = text ? JSON.parse(text) : null;
    return { response, body: parsed };
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

describe("messaging router auth", () => {
  it("protects GET /api/messaging/status", async () => {
    const unauthenticated = await request(createApp(), "GET", "/api/messaging/status");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "GET", "/api/messaging/status");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    getMessagingStatusMock.mockResolvedValueOnce({ ok: true, route: "status" });
    const allowed = await request(createApp("manager"), "GET", "/api/messaging/status");
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({ ok: true, route: "status" });
    expect(getMessagingStatusMock).toHaveBeenCalledTimes(1);
  });

  it("protects GET /api/messaging/channels", async () => {
    const unauthenticated = await request(createApp(), "GET", "/api/messaging/channels");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "GET", "/api/messaging/channels");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    listMessagingChannelsMock.mockResolvedValueOnce([
      { code: "whatsapp", name: "WhatsApp", kind: "channel", provider: "meta", enabled: true },
    ]);
    const allowed = await request(createApp("support"), "GET", "/api/messaging/channels");
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
      channels: [
        { code: "whatsapp", name: "WhatsApp", kind: "channel", provider: "meta", enabled: true },
      ],
    });
    expect(listMessagingChannelsMock).toHaveBeenCalledTimes(1);
  });

  it("protects GET /api/messaging/conversations", async () => {
    listMessagingConversationsMock.mockResolvedValue([
      { id: "conv-1", status: "open", contactId: "contact-1" },
    ]);

    const unauthenticated = await request(createAuthedApp(), "GET", "/api/messaging/conversations?limit=1");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const invalidToken = await request(
      createAuthedApp(),
      "GET",
      "/api/messaging/conversations?limit=1",
      undefined,
      buildAuthHeaders("manager", "definitely-not-a-valid-token")
    );
    expect(invalidToken.response.status).toBe(401);
    expect(invalidToken.body).toEqual({ error: "invalid_token" });

    const allowedRoles: RouteRole[] = ["admin", "manager", "support", "attendant"];
    for (const role of allowedRoles) {
      const allowed = await request(
        createAuthedApp(),
        "GET",
        "/api/messaging/conversations?limit=1",
        undefined,
        buildAuthHeaders(role)
      );
      expect(allowed.response.status).toBe(200);
      expect(allowed.body).toEqual({
        conversations: [{ id: "conv-1", status: "open", contactId: "contact-1" }],
      });
    }

    const viewer = await request(
      createAuthedApp(),
      "GET",
      "/api/messaging/conversations?limit=1",
      undefined,
      buildAuthHeaders("viewer")
    );
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    expect(listMessagingConversationsMock).toHaveBeenCalledTimes(4);
  });

  it("protects GET /api/messaging/conversations/:id", async () => {
    getConversationBundleMock.mockResolvedValue({
      conversation: { id: "conv-1", status: "open" },
      contact: { id: "contact-1" },
      messages: [],
    });

    const viewer = await request(createApp("viewer"), "GET", "/api/messaging/conversations/conv-1");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    const allowedRoles: RouteRole[] = ["admin", "manager", "support", "attendant"];
    for (const role of allowedRoles) {
      const allowed = await request(createApp(role), "GET", "/api/messaging/conversations/conv-1");
      expect(allowed.response.status).toBe(200);
      expect(allowed.body).toEqual({
        conversation: { id: "conv-1", status: "open" },
        contact: { id: "contact-1" },
        messages: [],
      });
    }

    expect(getConversationBundleMock).toHaveBeenCalledTimes(4);
  });

  it("protects GET /api/messaging/service-cases", async () => {
    const unauthenticated = await request(createApp(), "GET", "/api/messaging/service-cases");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "GET", "/api/messaging/service-cases");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    listServiceCasesEndpointReadOnlyMock.mockResolvedValue({
      data: [{ id: "case-1", protocol: { code: "REC-20260504-abc123" } }],
      pagination: { limit: 30, returned: 1, sort: "updatedAt_desc" },
      meta: { persistence: "derived", canonical: false, readModelVersion: "4C-1" },
    });

    const allowedRoles: RouteRole[] = ["admin", "manager", "support", "attendant"];
    for (const role of allowedRoles) {
      const allowed = await request(
        createApp(role),
        "GET",
        "/api/messaging/service-cases?limit=30&status=resolved&sourceChannel=whatsapp&houseKey=scs&sourceKind=conversation"
      );
      expect(allowed.response.status).toBe(200);
      expect(allowed.body).toEqual({
        data: [{ id: "case-1", protocol: { code: "REC-20260504-abc123" } }],
        pagination: { limit: 30, returned: 1, sort: "updatedAt_desc" },
        meta: { persistence: "derived", canonical: false, readModelVersion: "4C-1" },
      });
      expect(listServiceCasesEndpointReadOnlyMock).toHaveBeenCalledWith({
        limit: 30,
        status: "resolved",
        sourceChannel: "whatsapp",
        houseKey: "scs",
        sourceKind: "conversation",
      });
    }
  });

  it("protects GET /api/messaging/service-cases/by-protocol/:protocolCode before :id", async () => {
    getServiceCaseByProtocolEndpointReadOnlyMock.mockResolvedValueOnce({
      id: "case-1",
      canonical: false,
      persistence: "derived",
      sourceKind: "conversation",
      sourceId: "conv-1",
      protocol: { code: "REC-20260504-abc123", prefix: "REC", humanLabel: "Reclamacao" },
      type: "complaint",
      status: "in_progress",
      priority: "high",
      owner: "human",
      sourceChannel: "whatsapp",
      coverageIds: [],
      timeline: [],
      title: "Reclamacao",
      createdAt: "2026-05-04T00:00:00.000Z",
      updatedAt: "2026-05-04T00:00:00.000Z",
      metadata: { derivedFrom: "conversation", sourceId: "conv-1", readModelVersion: "4C-1" },
    });

    const byProtocol = await request(
      createApp("support"),
      "GET",
      "/api/messaging/service-cases/by-protocol/REC-20260504-abc123"
    );
    expect(byProtocol.response.status).toBe(200);
    expect(byProtocol.body.data.protocol.code).toBe("REC-20260504-abc123");
    expect(getServiceCaseByProtocolEndpointReadOnlyMock).toHaveBeenCalledWith("REC-20260504-abc123");
    expect(getServiceCaseByIdEndpointReadOnlyMock).not.toHaveBeenCalled();

    getServiceCaseByIdEndpointReadOnlyMock.mockResolvedValueOnce({
      id: "case-2",
      canonical: false,
      persistence: "derived",
      sourceKind: "conversation",
      sourceId: "conv-2",
      protocol: { code: "SOL-20260504-xyz999", prefix: "SOL", humanLabel: "Solicitacao" },
      type: "general_request",
      status: "in_progress",
      priority: "normal",
      owner: "human",
      sourceChannel: "whatsapp",
      coverageIds: [],
      timeline: [],
      title: "Solicitacao",
      createdAt: "2026-05-04T00:00:00.000Z",
      updatedAt: "2026-05-04T00:00:00.000Z",
      metadata: { derivedFrom: "conversation", sourceId: "conv-2", readModelVersion: "4C-1" },
    });

    const byId = await request(createApp("support"), "GET", "/api/messaging/service-cases/case-2");
    expect(byId.response.status).toBe(200);
    expect(byId.body.data.id).toBe("case-2");
    expect(getServiceCaseByIdEndpointReadOnlyMock).toHaveBeenCalledWith("case-2");
  });

  it("returns 404 for missing service cases and 422 for invalid protocol codes", async () => {
    getServiceCaseByProtocolEndpointReadOnlyMock.mockResolvedValueOnce(null);
    const missingByProtocol = await request(
      createApp("support"),
      "GET",
      "/api/messaging/service-cases/by-protocol/REC-20260504-missing"
    );
    expect(missingByProtocol.response.status).toBe(404);
    expect(missingByProtocol.body).toEqual({
      error: {
        code: "SERVICE_CASE_NOT_FOUND",
        message: "Service case not found",
      },
    });

    getServiceCaseByIdEndpointReadOnlyMock.mockResolvedValueOnce(null);
    const missingById = await request(createApp("support"), "GET", "/api/messaging/service-cases/case-missing");
    expect(missingById.response.status).toBe(404);
    expect(missingById.body).toEqual({
      error: {
        code: "SERVICE_CASE_NOT_FOUND",
        message: "Service case not found",
      },
    });

    const invalidProtocol = await request(
      createApp("support"),
      "GET",
      "/api/messaging/service-cases/by-protocol/invalid-protocol"
    );
    expect(invalidProtocol.response.status).toBe(422);
    expect(invalidProtocol.body).toEqual({
      error: {
        code: "INVALID_SERVICE_CASE_FILTER",
        message: "Invalid service case filter",
      },
    });
    expect(getServiceCaseByProtocolEndpointReadOnlyMock).toHaveBeenCalledTimes(1);
  });

  it("returns invalid service case filter errors for unknown query params", async () => {
    const blockedParams = ["q", "search", "phone", "email", "name"];
    for (const key of blockedParams) {
      const response = await request(createApp("manager"), "GET", `/api/messaging/service-cases?${key}=foo`);
      expect(response.response.status).toBe(422);
      expect(response.body).toEqual({
        error: {
          code: "INVALID_SERVICE_CASE_FILTER",
          message: "Invalid service case filter",
        },
      });
    }
    expect(listServiceCasesEndpointReadOnlyMock).not.toHaveBeenCalled();
  });

  it("returns read model errors without stack traces", async () => {
    listServiceCasesEndpointReadOnlyMock.mockRejectedValueOnce(new Error("boom"));
    const response = await request(createApp("manager"), "GET", "/api/messaging/service-cases");
    expect(response.response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: "SERVICE_CASE_READ_MODEL_ERROR",
        message: "Unable to load service cases",
      },
    });
  });

  it("keeps service-case GET endpoints read-only and isolated from messaging runtime", async () => {
    listServiceCasesEndpointReadOnlyMock.mockResolvedValueOnce({
      data: [
        {
          id: "case-1",
          canonical: false,
          persistence: "derived",
          sourceKind: "conversation",
          sourceId: "conv-1",
          protocol: { code: "REC-20260504-abc123", prefix: "REC", humanLabel: "Reclamacao" },
          type: "complaint",
          status: "in_progress",
          priority: "high",
          owner: "human",
          sourceChannel: "whatsapp",
          coverageIds: [],
          timeline: [],
          title: "Reclamacao",
          createdAt: "2026-05-04T00:00:00.000Z",
          updatedAt: "2026-05-04T00:00:00.000Z",
          metadata: { derivedFrom: "conversation", sourceId: "conv-1", readModelVersion: "4C-1" },
        },
      ],
      pagination: { limit: 30, returned: 1, sort: "updatedAt_desc" },
      meta: { persistence: "derived", canonical: false, readModelVersion: "4C-1" },
    });
    getServiceCaseByProtocolEndpointReadOnlyMock.mockResolvedValueOnce(null);
    getServiceCaseByIdEndpointReadOnlyMock.mockResolvedValueOnce(null);

    const list = await request(createApp("manager"), "GET", "/api/messaging/service-cases");
    expect(list.response.status).toBe(200);
    expect(list.body.pagination).toEqual({ limit: 30, returned: 1, sort: "updatedAt_desc" });

    const byProtocol = await request(
      createApp("manager"),
      "GET",
      "/api/messaging/service-cases/by-protocol/REC-20260504-abc123",
    );
    expect(byProtocol.response.status).toBe(404);

    const byId = await request(createApp("manager"), "GET", "/api/messaging/service-cases/case-1");
    expect(byId.response.status).toBe(404);

    expect(createTelegramAlertMock).not.toHaveBeenCalled();
    expect(createTelegramDocumentMock).not.toHaveBeenCalled();
    expect(createTelegramTaskMock).not.toHaveBeenCalled();
    expect(ingestPublicMessageMock).not.toHaveBeenCalled();
    expect(listManagerContactsMock).not.toHaveBeenCalled();
    expect(listManagerDocumentsMock).not.toHaveBeenCalled();
    expect(listManagerTasksMock).not.toHaveBeenCalled();
    expect(listMessagingAlertsMock).not.toHaveBeenCalled();
    expect(listMessagingChannelsMock).not.toHaveBeenCalled();
    expect(listMessagingContactsMock).not.toHaveBeenCalled();
    expect(listMessagingConversationsMock).not.toHaveBeenCalled();
    expect(recordPublicOutboundMessageMock).not.toHaveBeenCalled();
    expect(retryPublicOutboundMessageMock).not.toHaveBeenCalled();
    expect(updateConversationStatusMock).not.toHaveBeenCalled();
    expect(listServiceCasesEndpointReadOnlyMock).toHaveBeenCalledTimes(1);
    expect(getServiceCaseByProtocolEndpointReadOnlyMock).toHaveBeenCalledTimes(1);
    expect(getServiceCaseByIdEndpointReadOnlyMock).toHaveBeenCalledTimes(1);
  });

  it("protects POST /api/messaging/conversations/:id/status", async () => {
    const body = {
      status: "resolved",
      summary: "Done",
      clearReservationDraft: true,
    };

    const unauthenticated = await request(createAuthedApp(), "POST", "/api/messaging/conversations/conv-1/status", body);
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const invalidToken = await request(
      createAuthedApp(),
      "POST",
      "/api/messaging/conversations/conv-1/status",
      body,
      buildAuthHeaders("support", "not-a-real-token")
    );
    expect(invalidToken.response.status).toBe(401);
    expect(invalidToken.body).toEqual({ error: "invalid_token" });

    updateConversationStatusMock.mockResolvedValueOnce({ ok: true, status: "resolved" });
    const attendant = await request(createApp("attendant"), "POST", "/api/messaging/conversations/conv-1/status", body);
    expect(attendant.response.status).toBe(200);
    expect(attendant.body).toEqual({
      ok: true,
      status: "resolved",
    });

    const viewer = await request(createApp("viewer"), "POST", "/api/messaging/conversations/conv-1/status", body);
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    expect(updateConversationStatusMock).toHaveBeenCalledTimes(1);
    expect(updateConversationStatusMock).toHaveBeenCalledWith({
      conversationId: "conv-1",
      status: "resolved",
      summary: "Done",
      clearReservationDraft: true,
      source: "central",
    });
  });

  it("protects PATCH /api/messaging/channels/instagram", async () => {
    const payload = {
      enabled: true,
      config: {
        instances: [],
      },
    };

    const unauthenticated = await request(createApp(), "PATCH", "/api/messaging/channels/instagram", payload);
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "PATCH", "/api/messaging/channels/instagram", payload);
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    upsertInstagramChannelConfigMock.mockResolvedValueOnce({ code: "instagram", enabled: true });
    const allowed = await request(createApp("admin"), "PATCH", "/api/messaging/channels/instagram", payload);
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
      ok: true,
      channel: { code: "instagram", enabled: true },
    });
    expect(upsertInstagramChannelConfigMock).toHaveBeenCalledTimes(1);
    expect(upsertInstagramChannelConfigMock).toHaveBeenCalledWith(payload);
  });
});
