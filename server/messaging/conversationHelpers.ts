import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "../db";
import { serviceSectorLabel, type PublicServiceSector } from "./serviceTaxonomy";
import { buildBrazilianPhoneSearchValues, normalizeBrazilianPhone } from "../../shared/phone";

export type ContactPreferences = Record<string, string | number | boolean | null | undefined>;
export type ReplyLanguage = "pt" | "en";

export function normalizeFlowText(message: string) {
  return message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .trim();
}

export function normalizePhone(phone?: string | null) {
  return normalizeBrazilianPhone(phone);
}

export function buildPhoneSearchValues(phone?: string | null) {
  return buildBrazilianPhoneSearchValues(phone);
}

export function buildLatestPreferenceMap(preferenceRows: Array<{ prefKey: string; prefValue: string }>) {
  const map: Record<string, string> = {};
  // Rows are already ordered newest-first, so the first value we see for a key is the newest one.
  for (const row of preferenceRows) {
    if (!(row.prefKey in map)) {
      map[row.prefKey] = row.prefValue;
    }
  }
  return map;
}

export function isTruthlike(value?: string | null) {
  if (!value) return false;
  const normalized = normalizeFlowText(value);
  return [
    "true",
    "1",
    "on",
    "yes",
    "y",
    "yeah",
    "yep",
    "sure",
    "of course",
    "certainly",
    "sim",
    "ok",
    "okay",
    "please confirm",
    "confirmo",
    "confirmar",
    "confirmado",
    "pode confirmar",
    "pode reservar",
    "go ahead",
    "absolutely",
  ].includes(normalized);
}

const ENGLISH_LANGUAGE_REQUEST_PATTERNS = [
  /\b(in english|english please|please (?:reply|respond|answer) in english|speak english|can you speak english|talk in english|respond in english|reply in english)\b/,
  /\b(english only|just english|use english)\b/,
];

const PORTUGUESE_LANGUAGE_REQUEST_PATTERNS = [
  /\b(em portugues|em portuguese|responda em portugues|responda em portuguese|fale em portugues|pode responder em portugues|use portugues|apenas portugues)\b/,
];

function scoreLanguageTokens(normalized: string, tokens: string[]) {
  return tokens.reduce((score, token) => {
    if (!token) return score;
    if (normalized.includes(token)) return score + 1;
    return score;
  }, 0);
}

export function detectPreferredReplyLanguage(message?: string | null, fallbackLanguage: ReplyLanguage | null = null): ReplyLanguage | null {
  const normalized = normalizeFlowText(message ?? "");
  if (!normalized) return fallbackLanguage;

  if (PORTUGUESE_LANGUAGE_REQUEST_PATTERNS.some(pattern => pattern.test(normalized))) return "pt";
  if (ENGLISH_LANGUAGE_REQUEST_PATTERNS.some(pattern => pattern.test(normalized))) return "en";

  const englishTokens = [
    "hello",
    "hi",
    "good morning",
    "good afternoon",
    "good evening",
    "please",
    "thanks",
    "thank you",
    "menu",
    "reservation",
    "reserve",
    "book",
    "hours",
    "location",
    "where",
    "when",
    "open",
    "close",
    "table",
    "people",
    "help",
    "english",
    "could you",
    "can you",
  ];
  const portugueseTokens = [
    "ola",
    "oi",
    "bom dia",
    "boa tarde",
    "boa noite",
    "por favor",
    "obrigado",
    "obrigada",
    "cardapio",
    "reserva",
    "reservar",
    "horario",
    "horarios",
    "localizacao",
    "onde",
    "mesa",
    "pessoas",
    "ajuda",
    "portugues",
    "posso",
    "quero",
    "pode",
  ];

  const englishScore = scoreLanguageTokens(normalized, englishTokens);
  const portugueseScore = scoreLanguageTokens(normalized, portugueseTokens);
  if (englishScore > portugueseScore && englishScore > 0) return "en";
  if (portugueseScore > englishScore && portugueseScore > 0) return "pt";
  return fallbackLanguage;
}

const RESERVATION_PHONE_PATTERN = /(?:\+?55[\s().-]*)?(?:\(?\d{2}\)?[\s().-]*)?\d{4,5}[\s().-]*\d{4}/g;

export function extractReservationPhoneDigits(message: string) {
  const trimmed = message.trim();
  if (!trimmed) return null;

  const candidates = trimmed.match(RESERVATION_PHONE_PATTERN) ?? [];
  for (const candidate of candidates) {
    const digits = candidate.replace(/\D+/g, "");
    if (digits.length >= 10 && digits.length <= 13) {
      return digits;
    }
  }

  return null;
}

export function isGenericDisplayName(value?: string | null) {
  if (!value) return true;
  const normalized = normalizeFlowText(value);
  return !normalized || [
    "visitante",
    "visitante do site",
    "visitante site",
    "cliente",
    "cliente site",
    "holy water",
    "holywater",
    "whatsapp",
    "instagram",
    "site chat",
  ].includes(normalized);
}

export function formatHistoryStamp(date = new Date()) {
  return date.toISOString().slice(0, 16).replace("T", " ");
}

export function appendHistoryEntry(existing: string | null | undefined, entry: string, maxLength = 1800) {
  const cleanEntry = entry.trim();
  if (!cleanEntry) return existing ?? null;
  const base = existing?.trim() ? `${existing.trim()}\n${cleanEntry}` : cleanEntry;
  if (base.length <= maxLength) return base;
  return base.slice(base.length - maxLength);
}

export function buildCustomerHistoryEntry(params: {
  channelCode: string;
  sector: PublicServiceSector;
  message: string;
  reply?: string | null;
}) {
  const message = params.message.trim().replace(/\s+/g, " ");
  const reply = params.reply?.trim().replace(/\s+/g, " ");
  return [
    `[${formatHistoryStamp()}]`,
    params.channelCode,
    serviceSectorLabel(params.sector),
    message ? `cliente: "${message.slice(0, 140)}"` : null,
    reply ? `resposta: "${reply.slice(0, 140)}"` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export async function savePreferences(contactId: string, preferences?: ContactPreferences | null, channelCode?: string) {
  if (!preferences) return;
  const entries = Object.entries(preferences).filter(([, value]) => value !== undefined && value !== null && `${value}`.trim() !== "");
  for (const [prefKey, prefValue] of entries) {
    await db
      .insert(schema.messagingPreferences)
      .values({
        contactId,
        prefKey,
        prefValue: `${prefValue}`,
        sourceChannel: channelCode ?? null,
        confidence: 100,
      })
      .onDuplicateKeyUpdate({
        set: {
          prefValue: `${prefValue}`,
          sourceChannel: channelCode ?? null,
          confidence: 100,
          updatedAt: new Date(),
        },
      });
  }
}

export async function clearPreferences(contactId: string, prefKeys: string[]) {
  if (!prefKeys.length) return;
  await db
    .delete(schema.messagingPreferences)
    .where(and(eq(schema.messagingPreferences.contactId, contactId), inArray(schema.messagingPreferences.prefKey, prefKeys)));
}
