import type { SiteContentState } from "../../shared/siteContent";
import { HOLYWATER_PUBLIC_APP_ORIGIN } from "../shared/runtimeUrls";

const HOLYWATER_INTERNAL_BASE_URL = process.env.HOLYWATER_APP_URL || "http://127.0.0.1:3000";
const HOLYWATER_PUBLIC_APP_URL =
  process.env.HOLYWATER_PUBLIC_APP_URL ||
  (process.env.NODE_ENV === "production" ? HOLYWATER_PUBLIC_APP_ORIGIN : HOLYWATER_INTERNAL_BASE_URL);
const HOLYWATER_FALLBACK_BASE_URLS = Array.from(
  new Set([HOLYWATER_INTERNAL_BASE_URL, HOLYWATER_PUBLIC_APP_URL].map((value) => value.trim()).filter(Boolean))
);

export type HolywaterSiteSnapshot = {
  site: {
    restaurantName: string;
    brandName: string;
    logoUrl: string;
    location: string;
    hours: {
      open: string;
      close: string;
      label: string;
    };
    whatsapp: {
      phoneDigits: string;
      display: string;
      url: string;
    };
    instagram: {
      username: string;
      url: string;
    };
    facebook: {
      display: string;
      url: string;
    };
    reservationSlots: Array<{ value: string; label: string }>;
    reservationRooms?: Array<{
      roomId: string;
      houseKey: string;
      label: string;
      shortLabel: string;
      address: string | null;
      hoursLabel: string;
      googleMapsUrl: string | null;
      maxPartySize: number;
      notes: string | null;
    }>;
    houses?: Array<{
      key: string;
      label: string;
      shortLabel: string;
      address: string | null;
      hoursLabel: string;
      instagram: string | null;
      whatsappDigits: string;
      phoneDisplay: string;
      whatsappUrl: string;
      googleMapsUrl: string | null;
      maxPartySize: number | null;
      notes: string | null;
    }>;
  };
  events: Array<{
    id: string;
    title: string;
    eventDate: string;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  siteContent: SiteContentState;
};

function buildUrl(path: string, baseUrl: string) {
  return new URL(path, baseUrl).toString();
}

export class HolywaterApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
    message?: string
  ) {
    super(message ?? `holywater_request_failed:${status}`);
    this.name = "HolywaterApiError";
  }
}

async function fetchHolywaterJson<T>(path: string, init?: RequestInit): Promise<T> {
  let lastError: unknown = null;

  for (const baseUrl of HOLYWATER_FALLBACK_BASE_URLS) {
    try {
      const response = await fetch(buildUrl(path, baseUrl), {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(init?.headers || {}),
        },
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        let body: unknown = text || null;
        if (text) {
          try {
            body = JSON.parse(text);
          } catch {
            body = text;
          }
        }
        const errorCode =
          body && typeof body === "object" && "error" in body && typeof (body as Record<string, unknown>).error === "string"
            ? String((body as Record<string, unknown>).error)
            : null;
        lastError = new HolywaterApiError(response.status, body, errorCode || `holywater_request_failed:${response.status}`);
        continue;
      }

      return response.json() as Promise<T>;
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError instanceof Error) throw lastError;
  throw new Error("holywater_request_failed:unknown");
}

export function getHolywaterLoginUrl() {
  return new URL("/login", HOLYWATER_PUBLIC_APP_URL).toString();
}

export function getHolywaterBaseUrl() {
  return HOLYWATER_INTERNAL_BASE_URL;
}

export function getHolywaterRealtimeUrl() {
  return HOLYWATER_PUBLIC_APP_URL;
}

export function getHolywaterSiteSnapshot() {
  return fetchHolywaterJson<HolywaterSiteSnapshot>("/api/public/site/snapshot");
}

export function createHolywaterPublicReservation(input: {
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  roomId: string;
  date: string;
  time: string;
  partySize: number;
  observations?: string;
}) {
  return fetchHolywaterJson("/api/public/reservations", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function sendHolywaterPublicChat(input: {
  externalId: string;
  messageId?: string;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  message: string;
  intent?: "reservation" | "faq" | "event" | "location" | "hours" | "chef" | "other";
  partySize?: number | null;
  metadata?: Record<string, unknown> | null;
  preferences?: Record<string, string> | null;
}) {
  return fetchHolywaterJson<{
    ok: true;
    reply: string | null;
    quickReplies?: Array<{ id: string; title: string }> | null;
    result?: {
      conversation?: {
        id: string;
      } | null;
      outgoing?: {
        id: string;
      } | null;
      handoffRequested?: boolean;
      conversationStatus?: string;
      conversationSummary?: string;
      alertId?: string | null;
      quickReplies?: Array<{ id: string; title: string }> | null;
    };
  }>("/api/public/site-chat", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

