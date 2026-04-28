import { Router } from "express";
import { desc, gte } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../db";
import { ingestPublicMessage } from "../messaging/service";
import { HOUSE_DIRECTORY, buildGoogleMapsUrl, getHouseByKey } from "../messaging/houseDirectory";
import { createReservationRecord, ReservationRouteError } from "../reservations/service";
import { loadOperatingHours } from "../reservations/rules";
import { listReservationRooms } from "../reservations/rooms";
import { loadSiteContentState } from "../content/siteContent";

const DEFAULT_LOGO_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Logo-Holy-Water_0c736651.png";
const DEFAULT_WHATSAPP = "11911111197";
const DEFAULT_LOCATION = "Cervejaria Holy Water · Jundiaí · São Caetano do Sul";
const DEFAULT_INSTAGRAM = "holywaterjundiai";
const DEFAULT_FACEBOOK_URL = "https://www.facebook.com/cervejariaholywater";

const PublicReservationCreate = z.object({
  clientName: z.string().min(2),
  clientPhone: z.string().min(8),
  clientEmail: z.string().email().optional(),
  roomId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  partySize: z.number().int().positive(),
  observations: z.string().optional(),
});

const PublicChatCreate = z.object({
  externalId: z.string().min(1),
  messageId: z.string().min(1).optional(),
  displayName: z.string().min(1),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  message: z.string().min(1),
  intent: z.enum(["reservation", "faq", "event", "location", "hours", "chef", "other"]).optional(),
  partySize: z.number().int().positive().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  preferences: z.record(z.string(), z.string()).optional().nullable(),
});

function normalizeDigits(value: string) {
  return value.replace(/\D+/g, "");
}

function formatPhoneDisplay(phoneDigits: string) {
  const digits = normalizeDigits(phoneDigits);
  const local = digits.startsWith("55") ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return local || digits;
}

function buildWhatsAppLink(phoneDigits: string) {
  const digits = normalizeDigits(phoneDigits);
  if (!digits) return "";
  return `https://api.whatsapp.com/send?phone=${digits.startsWith("55") ? digits : `55${digits}`}`;
}

function timeToMinutes(value: string) {
  const [hour, minute] = value.split(":").map(part => Number.parseInt(part, 10));
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return NaN;
  return hour * 60 + minute;
}

function minutesToTimeLabel(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function minutesToDisplayLabel(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}h${String(minutes).padStart(2, "0")}`;
}

function buildReservationSlots(openTime: string, closeTime: string) {
  const openMinutes = timeToMinutes(openTime);
  const closeMinutes = timeToMinutes(closeTime);
  if (!Number.isFinite(openMinutes) || !Number.isFinite(closeMinutes)) {
    return [
      { value: "11:30", label: "11h30" },
      { value: "12:00", label: "12h00" },
      { value: "13:00", label: "13h00" },
      { value: "14:00", label: "14h00" },
      { value: "18:00", label: "18h00" },
      { value: "19:00", label: "19h00" },
      { value: "20:00", label: "20h00" },
      { value: "21:00", label: "21h00" },
    ];
  }

  if (closeMinutes <= openMinutes) {
    return [
      { value: "11:30", label: "11h30" },
      { value: "12:00", label: "12h00" },
      { value: "13:00", label: "13h00" },
      { value: "14:00", label: "14h00" },
      { value: "18:00", label: "18h00" },
      { value: "19:00", label: "19h00" },
      { value: "20:00", label: "20h00" },
      { value: "21:00", label: "21h00" },
    ];
  }

  const slots: Array<{ value: string; label: string }> = [];
  for (let minutes = openMinutes; minutes < closeMinutes; minutes += 30) {
    const value = minutesToTimeLabel(minutes);
    slots.push({ value, label: minutesToDisplayLabel(minutes) });
  }
  return slots;
}

function normalizeHouseKey(value?: string | null) {
  const candidate = value?.trim() ?? "";
  return getHouseByKey(candidate)?.key ?? null;
}

function resolveHouseLabelForError(details?: Record<string, unknown>) {
  const houseKey = typeof details?.houseKey === "string" ? normalizeHouseKey(details.houseKey) : null;
  return houseKey ? getHouseByKey(houseKey)?.label ?? null : null;
}

async function loadSettingsMap() {
  const rows = await db.select().from(schema.settings);
  return Object.fromEntries(rows.map(row => [row.key, row.value ?? ""]));
}

async function loadPublicEvents(limit = 6, houseKey?: string | null) {
  const today = new Date().toISOString().slice(0, 10);
  const upcomingRows = await db
    .select()
    .from(schema.restaurantEvents)
    .where(gte(schema.restaurantEvents.eventDate, today))
    .orderBy(desc(schema.restaurantEvents.eventDate), desc(schema.restaurantEvents.createdAt))
    .limit(limit * 2);

  const normalizedHouseKey = normalizeHouseKey(houseKey);
  const upcoming = normalizedHouseKey
    ? upcomingRows.filter(event => event.houseKey == null || event.houseKey === normalizedHouseKey)
    : upcomingRows;

  if (upcoming.length) return upcoming.slice(0, limit);

  const fallbackRows = await db
    .select()
    .from(schema.restaurantEvents)
    .orderBy(desc(schema.restaurantEvents.eventDate), desc(schema.restaurantEvents.createdAt))
    .limit(limit * 2);

  const fallback = normalizedHouseKey
    ? fallbackRows.filter(event => event.houseKey == null || event.houseKey === normalizedHouseKey)
    : fallbackRows;

  return fallback.slice(0, limit);
}

export function publicRouter() {
  const r = Router();

  r.get("/site/snapshot", async (_req, res) => {
    const houseKey = normalizeHouseKey(typeof _req.query.houseKey === "string" ? _req.query.houseKey : null);
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const [settings, events, hours, reservationRooms] = await Promise.all([
      loadSettingsMap(),
      loadPublicEvents(6, houseKey),
      loadOperatingHours(today),
      listReservationRooms(),
    ]);
    const siteContent = await loadSiteContentState();

    const restaurantName = settings.restaurant_name?.trim() || settings.brand_name?.trim() || "Holy Water";
    const brandName = settings.brand_name?.trim() || restaurantName;
    const logoUrl = settings.brand_logo_url?.trim() || DEFAULT_LOGO_URL;
    const location = settings.restaurant_location?.trim() || DEFAULT_LOCATION;
    const whatsappDigits = normalizeDigits(settings.whatsapp_phone_number?.trim() || DEFAULT_WHATSAPP);
    const instagramUsername = settings.instagram_username?.trim().replace(/^@/, "") || DEFAULT_INSTAGRAM;
    const facebookUrl = settings.facebook_url?.trim() || DEFAULT_FACEBOOK_URL;

    const openTime = hours?.openTime || "11:30";
    const closeTime = hours?.closeTime || "22:00";
    const hoursLabel =
      hours?.isClosed
        ? hours.notes?.trim() || hours.label?.trim() || "Fechado hoje"
        : hours?.label?.trim() || `Todos os dias · ${openTime.replace(":", "h")} às ${closeTime.replace(":", "h")}`;

    return res.json({
      site: {
        restaurantName,
        brandName,
        logoUrl,
        location,
        hours: {
          open: openTime,
          close: closeTime,
          label: hoursLabel,
        },
        whatsapp: {
          phoneDigits: whatsappDigits,
          display: formatPhoneDisplay(whatsappDigits),
          url: buildWhatsAppLink(whatsappDigits),
        },
        instagram: {
          username: instagramUsername,
          url: `https://www.instagram.com/${instagramUsername}/`,
        },
        facebook: {
          display: brandName,
          url: facebookUrl,
        },
        reservationSlots: buildReservationSlots(openTime, closeTime),
        reservationRooms,
        houses: HOUSE_DIRECTORY.map(house => ({
          key: house.key,
          label: house.label,
          shortLabel: house.shortLabel,
          address: house.address,
          hoursLabel: house.hoursLabel,
          instagram: house.instagram,
          whatsappDigits: house.whatsappDigits,
          notes: house.notes ?? null,
        })),
      },
      events,
      siteContent,
    });
  });

  r.get("/events", async (_req, res) => {
    const houseKey = normalizeHouseKey(typeof _req.query.houseKey === "string" ? _req.query.houseKey : null);
    const events = await loadPublicEvents(6, houseKey);
    return res.json({ events });
  });

  r.post("/reservations", async (req, res) => {
    const body = PublicReservationCreate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    try {
      const result = await createReservationRecord({
        customerName: body.data.clientName,
        customerPhone: body.data.clientPhone,
        reservationDate: body.data.date,
        reservationTime: body.data.time,
        partySize: body.data.partySize,
        roomId: body.data.roomId,
        notes: body.data.observations ?? null,
        source: "web",
      }, { sourceFallback: "web" });

      return res.json(result);
    } catch (error) {
      if (error instanceof ReservationRouteError) {
        const payload: Record<string, unknown> = {
          error: error.code,
          ...(error.details ?? {}),
        };
        if (error.code === "house_closed_day") {
          payload.reply = "Infelizmente, a unidade de São Caetano do Sul aceita reservas apenas de quinta a domingo. Aos domingos, nosso horario e de 12h as 17h. Se quiser, escolha uma data dentro desses dias que eu sigo com a reserva.";
          payload.suggestedAction = "choose_another_day";
        }
        if (error.code === "house_reservations_blocked") {
          const houseLabel = resolveHouseLabelForError(error.details ?? undefined);
          payload.reply = houseLabel
            ? `Sinto muito, mas no momento as reservas na ${houseLabel} estao temporariamente indisponiveis. Se quiser, posso te ajudar com horarios, eventos ou outra unidade.`
            : "Sinto muito, mas no momento as reservas dessa unidade estao temporariamente indisponiveis. Se quiser, posso te ajudar com horarios, eventos ou outra unidade.";
          payload.suggestedAction = "contact_or_choose_other_house";
        }
        if (error.code === "outside_business_hours") {
          const open = typeof error.details?.open === "string" ? error.details.open : null;
          const close = typeof error.details?.close === "string" ? error.details.close : null;
          const hoursLabel =
            typeof error.details?.label === "string" && error.details.label.trim()
              ? error.details.label.trim()
              : open && close
                ? `${open.replace(":", "h")} às ${close.replace(":", "h")}`
                : null;
          payload.reply = hoursLabel
            ? `Infelizmente, nosso horario de funcionamento nesse dia e de ${hoursLabel}. Se quiser, escolha um horario dentro dessa faixa que eu sigo com a reserva.`
            : "Infelizmente, esse horario nao esta dentro do funcionamento da casa. Se quiser, escolha outro horario e eu sigo com a reserva.";
          payload.suggestedAction = "choose_another_time";
        }
        if (error.code === "room_capacity_insufficient") {
          payload.reply = "Nao ha lugares livres suficientes nesse horario. Se quiser, podemos te colocar na fila de espera.";
          payload.waitlistEligible = true;
          payload.suggestedAction = "waitlist";
        }
        return res.status(error.status).json(payload);
      }
      throw error;
    }
  });

  r.post("/site-chat", async (req, res) => {
    const body = PublicChatCreate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    try {
      const result = await ingestPublicMessage({
        channelCode: "site_chat",
        externalId: body.data.externalId,
        messageId: body.data.messageId,
        displayName: body.data.displayName,
        phone: body.data.phone ?? null,
        email: body.data.email ?? null,
        message: body.data.message,
        intent: body.data.intent,
        partySize: body.data.partySize ?? null,
        metadata: body.data.metadata ?? null,
        preferences: body.data.preferences ?? null,
      });

      return res.json({ ok: true, result, reply: result.reply, quickReplies: result.quickReplies ?? null });
    } catch (error) {
      console.error("site_chat_ingest_failed", error);
      return res.json({
        ok: true,
        result: null,
        reply: "Tive uma falha rapida ao processar sua mensagem, mas ja deixei seu atendimento registrado. Se quiser, eu continuo por aqui ou encaminho para um atendente humano.",
        fallback: true,
      });
    }
  });

  return r;
}
