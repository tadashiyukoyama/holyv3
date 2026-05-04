import { Router, type Response } from "express";
import { z } from "zod";
import { requirePermission, requireRole } from "../auth/permissions";
import {
  createTelegramAlert,
  createTelegramDocument,
  createTelegramTask,
  getConversationBundle,
  getMessagingStatus,
  ingestPublicMessage,
  listManagerContacts,
  listManagerDocuments,
  listManagerTasks,
  listMessagingAlerts,
  listMessagingChannels,
  listMessagingContacts,
  listMessagingConversations,
  recordPublicOutboundMessage,
  retryPublicOutboundMessage,
  updateConversationStatus,
} from "../messaging/service";
import { upsertInstagramChannelConfig } from "../modules/channels/instagram";
import {
  getServiceCaseByIdEndpointReadOnly,
  getServiceCaseByProtocolEndpointReadOnly,
  listServiceCasesEndpointReadOnly,
} from "../modules/contactCenter/serviceCases/endpointService";
import {
  SERVICE_CASE_PROTOCOL_PREFIXES,
  SERVICE_CASE_SOURCE_CHANNELS,
  SERVICE_CASE_STATUSES,
} from "../modules/contactCenter/serviceCases/types";

const PublicChannelSchema = z.enum(["whatsapp", "instagram", "site_chat"]);
const ServiceCaseSourceKindSchema = z.enum(["conversation", "reservation", "alert"]);
const ServiceCaseListQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(30),
    status: z.enum(SERVICE_CASE_STATUSES).optional(),
    sourceChannel: z.enum(SERVICE_CASE_SOURCE_CHANNELS).optional(),
    houseKey: z.enum(["jundiai", "scs"]).optional(),
    sourceKind: ServiceCaseSourceKindSchema.optional(),
  })
  .strict();
const ServiceCaseLookupQuerySchema = z.object({}).strict();
const ServiceCaseIdParamSchema = z.string().trim().min(1);
const ServiceCaseProtocolCodeParamSchema = z
  .string()
  .trim()
  .min(1)
  .refine(value => SERVICE_CASE_PROTOCOL_PREFIXES.some(prefix => value.startsWith(`${prefix}-`)));
const InboundSchema = z.object({
  channelCode: PublicChannelSchema,
  externalId: z.string().min(1),
  displayName: z.string().min(1),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  message: z.string().min(1),
  intent: z.enum(["reservation", "faq", "event", "location", "hours", "chef", "other"]).optional(),
  partySize: z.number().int().positive().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  preferences: z.record(z.string(), z.string()).optional().nullable(),
});

const OutboundSchema = z.object({
  conversationId: z.string().min(1),
  content: z.string().min(1),
  externalMessageId: z.string().optional().nullable(),
  payload: z.record(z.string(), z.unknown()).optional().nullable(),
});

const RetryOutboundSchema = z.object({
  messageId: z.string().min(1),
});

const ConversationStatusSchema = z.object({
  status: z.enum(["open", "needs_human", "resolved"]),
  summary: z.string().optional().nullable(),
  clearReservationDraft: z.boolean().optional(),
});

const TaskSchema = z.object({
  taskType: z.string().optional(),
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  priority: z.string().optional(),
  dueAt: z.coerce.date().optional().nullable(),
  contact: z
    .object({
      contactType: z.string().optional(),
      name: z.string().min(1),
      company: z.string().optional().nullable(),
      role: z.string().optional().nullable(),
      phone: z.string().optional().nullable(),
      email: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
      metadata: z.record(z.string(), z.unknown()).optional().nullable(),
    })
    .optional()
    .nullable(),
  payload: z.record(z.string(), z.unknown()).optional().nullable(),
});

const DocumentSchema = z.object({
  title: z.string().min(1),
  category: z.string().optional(),
  description: z.string().optional().nullable(),
  fileName: z.string().optional().nullable(),
  storagePath: z.string().optional().nullable(),
  tags: z.array(z.string()).optional().nullable(),
  contactId: z.string().optional().nullable(),
});

const AlertSchema = z.object({
  alertType: z.string().min(1),
  severity: z.string().optional(),
  title: z.string().min(1),
  message: z.string().min(1),
  deliveryChannel: z.string().optional(),
  contactId: z.string().optional().nullable(),
  conversationId: z.string().optional().nullable(),
  reservationId: z.string().optional().nullable(),
  payload: z.record(z.string(), z.unknown()).optional().nullable(),
});

const InstagramChannelConfigSchema = z.object({
  enabled: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()),
});

function summarizeInstagramConfigForLog(config: Record<string, unknown>) {
  const instances = Array.isArray(config.instances) ? config.instances : [];
  return {
    defaultInstanceKey: typeof config.defaultInstanceKey === "string" ? config.defaultInstanceKey : null,
    instances: instances.map((instance, index) => {
      const record = instance && typeof instance === "object" && !Array.isArray(instance) ? (instance as Record<string, unknown>) : {};
      return {
        index,
        instanceKey: typeof record.instanceKey === "string" ? record.instanceKey : null,
        houseKey: typeof record.houseKey === "string" ? record.houseKey : null,
        username: typeof record.username === "string" ? record.username : null,
        businessAccountId: typeof record.businessAccountId === "string" ? record.businessAccountId : null,
        accessTokenLength: typeof record.accessToken === "string" ? record.accessToken.length : 0,
        appSecretLength: typeof record.appSecret === "string" ? record.appSecret.length : 0,
        webhookUrl: typeof record.webhookUrl === "string" ? record.webhookUrl : null,
        enabled: typeof record.enabled === "boolean" ? record.enabled : Boolean(record.enabled),
      };
    }),
  };
}

function invalidServiceCaseFilter(res: Response) {
  return res.status(422).json({
    error: {
      code: "INVALID_SERVICE_CASE_FILTER",
      message: "Invalid service case filter",
    },
  });
}

function serviceCaseNotFound(res: Response) {
  return res.status(404).json({
    error: {
      code: "SERVICE_CASE_NOT_FOUND",
      message: "Service case not found",
    },
  });
}

function serviceCaseReadModelError(res: Response) {
  return res.status(500).json({
    error: {
      code: "SERVICE_CASE_READ_MODEL_ERROR",
      message: "Unable to load service cases",
    },
  });
}

export function messagingRouter() {
  const r = Router();
  const requireConversationAccess = requireRole(["admin", "manager", "support", "attendant"]);

  r.get("/status", requirePermission("messaging:read"), async (_req, res) => {
    const status = await getMessagingStatus();
    return res.json(status);
  });

  r.get("/channels", requirePermission("messaging:read"), async (_req, res) => {
    const channels = await listMessagingChannels();
    return res.json({ channels });
  });

  r.patch("/channels/instagram", requirePermission("settings:write"), async (req, res) => {
    const body = InstagramChannelConfigSchema.safeParse(req.body);
    const rawBody = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : null;
    const fallbackConfig = rawBody && typeof rawBody.config === "object" && rawBody.config && !Array.isArray(rawBody.config)
      ? (rawBody.config as Record<string, unknown>)
      : rawBody && typeof rawBody.instances === "object"
        ? rawBody
        : null;

    const logPayload = {
      bodyValid: body.success,
      bodyKeys: rawBody ? Object.keys(rawBody).sort() : [],
      parsed: body.success ? summarizeInstagramConfigForLog(body.data.config) : null,
      fallback: fallbackConfig ? summarizeInstagramConfigForLog(fallbackConfig) : null,
    };

    console.info("[messaging] instagram channel save attempt", JSON.stringify(logPayload));

    try {
      const channel = await upsertInstagramChannelConfig({
        enabled: body.success ? body.data.enabled ?? null : typeof rawBody?.enabled === "boolean" ? rawBody.enabled : null,
        config: body.success ? body.data.config : fallbackConfig ?? {},
      });
      return res.json({ ok: true, channel });
    } catch (error: any) {
      if (!body.success && !fallbackConfig) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });
      return res.status(400).json({ error: error?.message || "invalid_instagram_config" });
    }
  });

  r.get("/contacts", async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 50;
    const contacts = await listMessagingContacts(Number.isFinite(limit) ? limit : 50, q);
    return res.json({ contacts });
  });

  r.get("/conversations", requireConversationAccess, async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const channelCode = typeof req.query.channelCode === "string" ? req.query.channelCode : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 50;
    const conversations = await listMessagingConversations(Number.isFinite(limit) ? limit : 50, {
      channelCode: channelCode as any,
      status,
      q,
    });
    return res.json({ conversations });
  });

  r.get("/conversations/:id", requireConversationAccess, async (req, res) => {
    const bundle = await getConversationBundle(req.params.id);
    if (!bundle) return res.status(404).json({ error: "not_found" });
    return res.json(bundle);
  });

  r.get("/service-cases", requireConversationAccess, async (req, res) => {
    const parsed = ServiceCaseListQuerySchema.safeParse(req.query);
    if (!parsed.success) return invalidServiceCaseFilter(res);

    try {
      const result = await listServiceCasesEndpointReadOnly(parsed.data);
      return res.json(result);
    } catch (_error) {
      return serviceCaseReadModelError(res);
    }
  });

  r.get("/service-cases/by-protocol/:protocolCode", requireConversationAccess, async (req, res) => {
    const query = ServiceCaseLookupQuerySchema.safeParse(req.query);
    if (!query.success) return invalidServiceCaseFilter(res);

    const protocolResult = ServiceCaseProtocolCodeParamSchema.safeParse(req.params.protocolCode);
    if (!protocolResult.success) return invalidServiceCaseFilter(res);

    try {
      const data = await getServiceCaseByProtocolEndpointReadOnly(protocolResult.data);
      if (!data) return serviceCaseNotFound(res);
      return res.json({
        data,
        meta: {
          persistence: "derived",
          canonical: false,
          readModelVersion: "4C-1",
        },
      });
    } catch (_error) {
      return serviceCaseReadModelError(res);
    }
  });

  r.get("/service-cases/:id", requireConversationAccess, async (req, res) => {
    const query = ServiceCaseLookupQuerySchema.safeParse(req.query);
    if (!query.success) return invalidServiceCaseFilter(res);

    const idResult = ServiceCaseIdParamSchema.safeParse(req.params.id);
    if (!idResult.success) return invalidServiceCaseFilter(res);

    try {
      const data = await getServiceCaseByIdEndpointReadOnly(idResult.data);
      if (!data) return serviceCaseNotFound(res);
      return res.json({
        data,
        meta: {
          persistence: "derived",
          canonical: false,
          readModelVersion: "4C-1",
        },
      });
    } catch (_error) {
      return serviceCaseReadModelError(res);
    }
  });

  r.get("/alerts", async (req, res) => {
    const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 20;
    const alerts = await listMessagingAlerts(Number.isFinite(limit) ? limit : 20);
    return res.json({ alerts });
  });

  r.get("/tasks", async (req, res) => {
    const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 20;
    const tasks = await listManagerTasks(Number.isFinite(limit) ? limit : 20);
    return res.json({ tasks });
  });

  r.get("/documents", async (req, res) => {
    const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 20;
    const documents = await listManagerDocuments(Number.isFinite(limit) ? limit : 20);
    return res.json({ documents });
  });

  r.get("/manager-contacts", async (req, res) => {
    const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 20;
    const contacts = await listManagerContacts(Number.isFinite(limit) ? limit : 20);
    return res.json({ contacts });
  });

  r.post("/inbound", async (req, res) => {
    const body = InboundSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const result = await ingestPublicMessage(body.data);
    return res.json({ ok: true, ...result });
  });

  r.post("/outbound", async (req, res) => {
    const body = OutboundSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const message = await recordPublicOutboundMessage(body.data);
    return res.json({ ok: true, message });
  });

  r.post("/outbound/:id/retry", async (req, res) => {
    const body = RetryOutboundSchema.safeParse({ messageId: req.params.id });
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const message = await retryPublicOutboundMessage(body.data);
    return res.json({ ok: true, message });
  });

  r.post("/conversations/:id/status", requireConversationAccess, async (req, res) => {
    const body = ConversationStatusSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const result = await updateConversationStatus({
      conversationId: req.params.id,
      status: body.data.status,
      summary: body.data.summary ?? null,
      clearReservationDraft: body.data.clearReservationDraft,
      source: "central",
    });

    return res.json({ ok: true, ...result });
  });

  r.post("/manager/task", async (req, res) => {
    const body = TaskSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const task = await createTelegramTask(body.data);
    return res.json({ ok: true, task });
  });

  r.post("/manager/document", async (req, res) => {
    const body = DocumentSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const document = await createTelegramDocument(body.data);
    return res.json({ ok: true, document });
  });

  r.post("/manager/alert", async (req, res) => {
    const body = AlertSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const alert = await createTelegramAlert(body.data);
    return res.json({ ok: true, alert });
  });

  return r;
}


