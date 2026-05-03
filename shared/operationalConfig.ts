import { z } from "zod";

export const OPERATIONAL_UNITS_CONFIG_KEY = "operational_units_config_v1" as const;

const OPERATIONAL_HOUSE_KEYS = ["jundiai", "scs"] as const;
const OPERATIONAL_WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

const JUNDIAI_OPEN_TIME = "11:30";
const JUNDIAI_CLOSE_TIME = "22:00";
const SCS_THURSDAY_OPEN_TIME = "17:00";
const SCS_THURSDAY_CLOSE_TIME = "00:00";
const SCS_SATURDAY_OPEN_TIME = "12:00";
const SCS_SATURDAY_CLOSE_TIME = "00:00";
const SCS_SUNDAY_OPEN_TIME = "12:00";
const SCS_SUNDAY_CLOSE_TIME = "17:00";

const DEFAULT_SLOT_STEP_MINUTES = 30;

const WEEKDAY_LABELS: Record<OperationalWeekday, string> = {
  monday: "Segunda",
  tuesday: "Terça",
  wednesday: "Quarta",
  thursday: "Quinta",
  friday: "Sexta",
  saturday: "Sábado",
  sunday: "Domingo",
};

export const OperationalHouseKeySchema = z.enum(OPERATIONAL_HOUSE_KEYS);
export type OperationalHouseKey = z.infer<typeof OperationalHouseKeySchema>;

export const OperationalWeekdaySchema = z.enum(OPERATIONAL_WEEKDAYS);
export type OperationalWeekday = z.infer<typeof OperationalWeekdaySchema>;

export const OperationalDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const OperationalTimeSchema = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);

export const OperationalWeeklyHoursSchema = z
  .object({
    open: z.boolean().optional(),
    openTime: OperationalTimeSchema.optional().nullable(),
    closeTime: OperationalTimeSchema.optional().nullable(),
    label: z.string().trim().optional().nullable(),
    notes: z.string().trim().optional().nullable(),
  })
  .passthrough();

export const OperationalDateOverrideSchema = z
  .object({
    date: OperationalDateSchema,
    open: z.boolean().optional(),
    openTime: OperationalTimeSchema.optional().nullable(),
    closeTime: OperationalTimeSchema.optional().nullable(),
    label: z.string().trim().optional().nullable(),
    notes: z.string().trim().optional().nullable(),
  })
  .passthrough();

export const OperationalUnitConfigSchema = z
  .object({
    reservationsEnabled: z.boolean(),
    maxPartySize: z.number().int().positive(),
    averageStayMinutes: z.number().int().positive(),
    capacityCapPercent: z.number().int().min(0).max(100),
    weeklyHours: z.record(OperationalWeekdaySchema, OperationalWeeklyHoursSchema),
    dateOverrides: z.array(OperationalDateOverrideSchema),
  })
  .passthrough();

export const OperationalUnitsConfigSchema = z
  .object({
    version: z.literal(1),
    units: z.object({
      jundiai: OperationalUnitConfigSchema,
      scs: OperationalUnitConfigSchema,
    }),
  })
  .passthrough();

export type OperationalWeeklyHours = z.infer<typeof OperationalWeeklyHoursSchema>;
export type OperationalDateOverride = z.infer<typeof OperationalDateOverrideSchema>;
export type OperationalUnitConfig = z.infer<typeof OperationalUnitConfigSchema>;
export type OperationalUnitsConfig = z.infer<typeof OperationalUnitsConfigSchema>;

export interface OperationalLegacySettings {
  legacyOpenTime?: string | null;
  legacyCloseTime?: string | null;
  legacyAverageStayMinutes?: number | null;
  reservationsBlocked?: Partial<Record<OperationalHouseKey, boolean>>;
}

export interface OperationalHours {
  openTime: string;
  closeTime: string;
  openMinutes: number;
  closeMinutes: number;
  label?: string | null;
  notes?: string | null;
  isClosed?: boolean;
}

export interface OperationalWindow extends OperationalHours {
  houseKey: OperationalHouseKey;
  date: string;
  weekday: OperationalWeekday | null;
  source: "weekly" | "override";
}

export interface ReservationOperationalAssessment {
  allowed: boolean;
  code?: string;
  status?: number;
  details?: Record<string, unknown>;
  unit: OperationalUnitConfig;
  window: OperationalWindow;
  effectiveStayMinutes: number;
}

function trimOrNull(value?: string | null) {
  const candidate = value?.trim() ?? "";
  return candidate.length ? candidate : null;
}

export function normalizeOperationalTime(value?: string | null) {
  const candidate = value?.trim() ?? "";
  const match = candidate.match(/^(\d{2}):(\d{2})(?::\d{2})?$/);
  if (!match) return null;
  return `${match[1]}:${match[2]}`;
}

function normalizePositiveInteger(value?: unknown) {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : null;
}

function normalizePercentInteger(value?: unknown) {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed)) return null;
  const bounded = Math.max(0, Math.min(100, Math.floor(parsed)));
  return bounded;
}

function toMinutes(value: string) {
  const [hour, minute] = value.split(":").map(part => Number.parseInt(part, 10));
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return NaN;
  return hour * 60 + minute;
}

function minutesToTimeLabel(totalMinutes: number) {
  const hours = Math.floor(((totalMinutes % 1440) + 1440) % 1440 / 60);
  const minutes = ((totalMinutes % 1440) + 1440) % 1440 % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function minutesToDisplayLabel(totalMinutes: number) {
  const hours = Math.floor(((totalMinutes % 1440) + 1440) % 1440 / 60);
  const minutes = ((totalMinutes % 1440) + 1440) % 1440 % 60;
  return `${String(hours).padStart(2, "0")}h${String(minutes).padStart(2, "0")}`;
}

function weekdayLabel(weekday: OperationalWeekday) {
  return WEEKDAY_LABELS[weekday];
}

function defaultWindowLabel(weekday: OperationalWeekday, openTime: string, closeTime: string) {
  return `${weekdayLabel(weekday)} · ${openTime.replace(":", "h")} às ${closeTime.replace(":", "h")}`;
}

function defaultFallbackWindowForHouse(houseKey: OperationalHouseKey) {
  return houseKey === "jundiai"
    ? { openTime: JUNDIAI_OPEN_TIME, closeTime: JUNDIAI_CLOSE_TIME }
    : { openTime: SCS_THURSDAY_OPEN_TIME, closeTime: SCS_THURSDAY_CLOSE_TIME };
}

export function getSaoPauloDate(base = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(base);
}

export function getSaoPauloWeekday(date: string): OperationalWeekday | null {
  const parsed = new Date(`${date}T12:00:00-03:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
  }).format(parsed).toLowerCase();
  if (!OperationalWeekdaySchema.safeParse(weekday).success) return null;
  return weekday as OperationalWeekday;
}

function buildWeeklyHours(
  weekday: OperationalWeekday,
  open: boolean,
  openTime: string | null,
  closeTime: string | null,
  label?: string | null,
  notes?: string | null,
): OperationalWeeklyHours {
  return {
    open,
    openTime: open ? openTime : null,
    closeTime: open ? closeTime : null,
    label: trimOrNull(label) ?? (open ? defaultWindowLabel(weekday, openTime ?? "00:00", closeTime ?? "00:00") : "Fechado"),
    notes: trimOrNull(notes),
  };
}

function defaultWeeklyHoursForHouse(houseKey: OperationalHouseKey) {
  if (houseKey === "jundiai") {
    const next = {} as Record<OperationalWeekday, OperationalWeeklyHours>;
    for (const weekday of OPERATIONAL_WEEKDAYS) {
      next[weekday] = buildWeeklyHours(weekday, true, JUNDIAI_OPEN_TIME, JUNDIAI_CLOSE_TIME, `Todos os dias · ${JUNDIAI_OPEN_TIME.replace(":", "h")} às ${JUNDIAI_CLOSE_TIME.replace(":", "h")}`);
    }
    return next;
  }

  return {
    monday: buildWeeklyHours("monday", false, null, null, "Fechado"),
    tuesday: buildWeeklyHours("tuesday", false, null, null, "Fechado"),
    wednesday: buildWeeklyHours("wednesday", false, null, null, "Fechado"),
    thursday: buildWeeklyHours("thursday", true, SCS_THURSDAY_OPEN_TIME, SCS_THURSDAY_CLOSE_TIME, `Quinta · ${SCS_THURSDAY_OPEN_TIME.replace(":", "h")} às ${SCS_THURSDAY_CLOSE_TIME.replace(":", "h")}`),
    friday: buildWeeklyHours("friday", true, SCS_THURSDAY_OPEN_TIME, SCS_THURSDAY_CLOSE_TIME, `Sexta · ${SCS_THURSDAY_OPEN_TIME.replace(":", "h")} às ${SCS_THURSDAY_CLOSE_TIME.replace(":", "h")}`),
    saturday: buildWeeklyHours("saturday", true, SCS_SATURDAY_OPEN_TIME, SCS_SATURDAY_CLOSE_TIME, `Sábado · ${SCS_SATURDAY_OPEN_TIME.replace(":", "h")} às ${SCS_SATURDAY_CLOSE_TIME.replace(":", "h")}`),
    sunday: buildWeeklyHours("sunday", true, SCS_SUNDAY_OPEN_TIME, SCS_SUNDAY_CLOSE_TIME, `Domingo · ${SCS_SUNDAY_OPEN_TIME.replace(":", "h")} às ${SCS_SUNDAY_CLOSE_TIME.replace(":", "h")}`),
  } satisfies Record<OperationalWeekday, OperationalWeeklyHours>;
}

function cloneWeekdayHours(value: OperationalWeeklyHours): OperationalWeeklyHours {
  return {
    open: Boolean(value.open),
    openTime: trimOrNull(value.openTime),
    closeTime: trimOrNull(value.closeTime),
    label: trimOrNull(value.label),
    notes: trimOrNull(value.notes),
  };
}

function normalizeWeeklyHoursForHouse(
  houseKey: OperationalHouseKey,
  weeklyHours: unknown,
  defaults: Record<OperationalWeekday, OperationalWeeklyHours>,
  legacyOpenTime?: string | null,
  legacyCloseTime?: string | null,
) {
  const raw = weeklyHours && typeof weeklyHours === "object" ? (weeklyHours as Record<string, unknown>) : {};
  const next = {} as Record<OperationalWeekday, OperationalWeeklyHours>;

  for (const weekday of OPERATIONAL_WEEKDAYS) {
    const candidate = raw[weekday];
    const parsed = candidate && typeof candidate === "object" ? (candidate as Record<string, unknown>) : {};
    const base = cloneWeekdayHours(defaults[weekday]);
    const explicitOpen = typeof parsed.open === "boolean" ? parsed.open : Boolean(base.open);
    const explicitOpenTime = normalizeOperationalTime(typeof parsed.openTime === "string" ? parsed.openTime : base.openTime ?? null);
    const explicitCloseTime = normalizeOperationalTime(typeof parsed.closeTime === "string" ? parsed.closeTime : base.closeTime ?? null);

    const fallbackOpenTime = normalizeOperationalTime(base.openTime ?? null);
    const fallbackCloseTime = normalizeOperationalTime(base.closeTime ?? null);
    const houseFallback = defaultFallbackWindowForHouse(houseKey);
    const legacyJundiaiOpen = houseKey === "jundiai" ? legacyOpenTime : null;
    const legacyJundiaiClose = houseKey === "jundiai" ? legacyCloseTime : null;
    const openTime = explicitOpenTime ?? legacyJundiaiOpen ?? fallbackOpenTime ?? houseFallback.openTime;
    const closeTime = explicitCloseTime ?? legacyJundiaiClose ?? fallbackCloseTime ?? houseFallback.closeTime;
    const label = trimOrNull(typeof parsed.label === "string" ? parsed.label : base.label);
    const notes = trimOrNull(typeof parsed.notes === "string" ? parsed.notes : base.notes);

    next[weekday] = buildWeeklyHours(weekday, explicitOpen, openTime, closeTime, label, notes);
  }

  return next;
}

function normalizeDateOverrides(
  houseKey: OperationalHouseKey,
  dateOverrides: unknown,
  weeklyHours: Record<OperationalWeekday, OperationalWeeklyHours>,
) {
  if (!Array.isArray(dateOverrides)) return [];

  const byDate = new Map<string, OperationalDateOverride>();
  for (const candidate of dateOverrides) {
    const parsed = OperationalDateOverrideSchema.safeParse(candidate);
    if (!parsed.success) continue;

    const weekday = getSaoPauloWeekday(parsed.data.date);
    const fallbackWeekly = weekday ? weeklyHours[weekday] : null;
    const open = typeof parsed.data.open === "boolean" ? parsed.data.open : true;
    const houseFallback = defaultFallbackWindowForHouse(houseKey);
    const openTime = normalizeOperationalTime(parsed.data.openTime ?? null) ?? (open ? fallbackWeekly?.openTime ?? houseFallback.openTime : null);
    const closeTime = normalizeOperationalTime(parsed.data.closeTime ?? null) ?? (open ? fallbackWeekly?.closeTime ?? houseFallback.closeTime : null);

    const normalized: OperationalDateOverride = {
      date: parsed.data.date,
      open,
      openTime: open ? openTime : null,
      closeTime: open ? closeTime : null,
      label: trimOrNull(parsed.data.label) ?? (open ? fallbackWeekly?.label ?? null : "Fechado"),
      notes: trimOrNull(parsed.data.notes) ?? fallbackWeekly?.notes ?? null,
    };
    byDate.set(normalized.date, normalized);
  }

  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function normalizeUnitConfig(
  houseKey: OperationalHouseKey,
  input: unknown,
  defaults: OperationalUnitConfig,
  legacy?: OperationalLegacySettings,
): OperationalUnitConfig {
  const parsed = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const reservationsEnabled = typeof parsed.reservationsEnabled === "boolean"
    ? parsed.reservationsEnabled
    : defaults.reservationsEnabled;
  const maxPartySize = normalizePositiveInteger(parsed.maxPartySize) ?? defaults.maxPartySize;
  const averageStayMinutes = normalizePositiveInteger(parsed.averageStayMinutes)
    ?? normalizePositiveInteger(legacy?.legacyAverageStayMinutes)
    ?? defaults.averageStayMinutes;
  const capacityCapPercent = normalizePercentInteger(parsed.capacityCapPercent) ?? defaults.capacityCapPercent;
  const weeklyHours = normalizeWeeklyHoursForHouse(
    houseKey,
    parsed.weeklyHours,
    defaults.weeklyHours,
    houseKey === "jundiai" ? legacy?.legacyOpenTime ?? null : null,
    houseKey === "jundiai" ? legacy?.legacyCloseTime ?? null : null,
  );
  const dateOverrides = normalizeDateOverrides(houseKey, parsed.dateOverrides, weeklyHours);
  const legacyBlocked = legacy?.reservationsBlocked?.[houseKey] ?? false;

  return {
    reservationsEnabled: reservationsEnabled && !legacyBlocked,
    maxPartySize,
    averageStayMinutes,
    capacityCapPercent,
    weeklyHours,
    dateOverrides,
  };
}

export function buildDefaultOperationalUnitsConfig(
  options?: OperationalLegacySettings,
): OperationalUnitsConfig {
  const legacyAverageStayMinutes = normalizePositiveInteger(options?.legacyAverageStayMinutes) ?? 60;
  const legacyOpenTime = normalizeOperationalTime(options?.legacyOpenTime ?? null);
  const legacyCloseTime = normalizeOperationalTime(options?.legacyCloseTime ?? null);

  const defaults: Record<OperationalHouseKey, OperationalUnitConfig> = {
    jundiai: {
      reservationsEnabled: true,
      maxPartySize: 200,
      averageStayMinutes: legacyAverageStayMinutes,
      capacityCapPercent: 100,
      weeklyHours: defaultWeeklyHoursForHouse("jundiai"),
      dateOverrides: [],
    },
    scs: {
      reservationsEnabled: true,
      maxPartySize: 80,
      averageStayMinutes: legacyAverageStayMinutes,
      capacityCapPercent: 100,
      weeklyHours: defaultWeeklyHoursForHouse("scs"),
      dateOverrides: [],
    },
  };

  if (legacyOpenTime && legacyCloseTime) {
    const legacyJundiaiHours = {} as Record<OperationalWeekday, OperationalWeeklyHours>;
    for (const weekday of OPERATIONAL_WEEKDAYS) {
      legacyJundiaiHours[weekday] = buildWeeklyHours(
        weekday,
        true,
        legacyOpenTime,
        legacyCloseTime,
        `${weekdayLabel(weekday)} · ${legacyOpenTime.replace(":", "h")} às ${legacyCloseTime.replace(":", "h")}`,
      );
    }
    defaults.jundiai.weeklyHours = legacyJundiaiHours;
  }

  return { version: 1, units: defaults };
}

export function normalizeOperationalUnitsConfig(
  input?: unknown,
  legacy?: OperationalLegacySettings,
): OperationalUnitsConfig {
  const defaults = buildDefaultOperationalUnitsConfig(legacy);
  const parsed = input && typeof input === "object" ? OperationalUnitsConfigSchema.safeParse(input) : null;
  const rawUnits = parsed?.success ? parsed.data.units : (input && typeof input === "object" ? (input as Record<string, unknown>).units : null);

  return {
    version: 1,
    units: {
      jundiai: normalizeUnitConfig("jundiai", rawUnits && typeof rawUnits === "object" ? (rawUnits as Record<string, unknown>).jundiai : null, defaults.units.jundiai, legacy),
      scs: normalizeUnitConfig("scs", rawUnits && typeof rawUnits === "object" ? (rawUnits as Record<string, unknown>).scs : null, defaults.units.scs, legacy),
    },
  };
}

export function serializeOperationalUnitsConfig(config: OperationalUnitsConfig) {
  return JSON.stringify(normalizeOperationalUnitsConfig(config), null, 2);
}

export function resolveOperationalUnitConfig(config: OperationalUnitsConfig, houseKey?: OperationalHouseKey | null) {
  const normalizedHouseKey = OperationalHouseKeySchema.safeParse(houseKey).success ? (houseKey as OperationalHouseKey) : "jundiai";
  return config.units[normalizedHouseKey];
}

export function resolveOperationalWindow(
  config: OperationalUnitsConfig,
  houseKey: OperationalHouseKey | null | undefined,
  date: string,
): OperationalWindow {
  const normalizedHouseKey = OperationalHouseKeySchema.safeParse(houseKey).success ? (houseKey as OperationalHouseKey) : "jundiai";
  const unit = resolveOperationalUnitConfig(config, normalizedHouseKey);
  const weekday = getSaoPauloWeekday(date);
  const weekly = weekday ? unit.weeklyHours[weekday] : null;
  const override = unit.dateOverrides.find(entry => entry.date === date) ?? null;
  const source = override ? "override" : "weekly";
  const resolved = override ?? weekly ?? null;

  const open = Boolean(resolved?.open ?? false);
  const houseFallback = defaultFallbackWindowForHouse(normalizedHouseKey);
    const openTime = normalizeOperationalTime(resolved?.openTime ?? null) ?? (weekday && weekly ? normalizeOperationalTime(weekly.openTime ?? null) : null) ?? houseFallback.openTime;
    const closeTime = normalizeOperationalTime(resolved?.closeTime ?? null) ?? (weekday && weekly ? normalizeOperationalTime(weekly.closeTime ?? null) : null) ?? houseFallback.closeTime;
  const safeOpenTime = openTime;
  const safeCloseTime = closeTime;
  const openMinutes = open ? toMinutes(safeOpenTime) : 0;
  const closeMinutes = open ? toMinutes(safeCloseTime) : 0;

  return {
    houseKey: normalizedHouseKey,
    date,
    weekday,
    openTime: safeOpenTime,
    closeTime: safeCloseTime,
    openMinutes: Number.isFinite(openMinutes) ? openMinutes : 0,
    closeMinutes: Number.isFinite(closeMinutes) ? closeMinutes : 0,
    label: trimOrNull(resolved?.label) ?? (open && weekday ? defaultWindowLabel(weekday, safeOpenTime, safeCloseTime) : "Fechado"),
    notes: trimOrNull(resolved?.notes) ?? null,
    isClosed: !open,
    source,
  };
}

export function isWithinOperationalWindow(time: string, window: OperationalHours) {
  if (window.isClosed) return false;
  const minutes = toMinutes(normalizeOperationalTime(time) ?? "");
  if (!Number.isFinite(minutes)) return false;
  if (window.closeMinutes > window.openMinutes) {
    return minutes >= window.openMinutes && minutes < window.closeMinutes;
  }
  return minutes >= window.openMinutes || minutes < window.closeMinutes;
}

export function isReservationEndingWithinOperationalWindow(time: string, window: OperationalHours, durationMinutes: number) {
  if (window.isClosed) return false;
  const startMinutes = toMinutes(normalizeOperationalTime(time) ?? "");
  if (!Number.isFinite(startMinutes) || !Number.isFinite(durationMinutes) || durationMinutes <= 0) return false;

  const effectiveStart = window.closeMinutes > window.openMinutes
    ? startMinutes
    : startMinutes < window.closeMinutes
      ? startMinutes + 1440
      : startMinutes;
  const effectiveOpen = window.closeMinutes > window.openMinutes ? window.openMinutes : window.openMinutes;
  const effectiveClose = window.closeMinutes > window.openMinutes ? window.closeMinutes : window.closeMinutes + 1440;
  return effectiveStart >= effectiveOpen && effectiveStart + durationMinutes <= effectiveClose;
}

export function buildReservationSlots(window: OperationalHours, stepMinutes = DEFAULT_SLOT_STEP_MINUTES) {
  if (window.isClosed) return [];
  const openMinutes = Number.isFinite(window.openMinutes) ? window.openMinutes : NaN;
  const closeMinutes = Number.isFinite(window.closeMinutes) ? window.closeMinutes : NaN;
  if (!Number.isFinite(openMinutes) || !Number.isFinite(closeMinutes)) return [];

  const normalizedClose = closeMinutes > openMinutes ? closeMinutes : closeMinutes + 1440;
  const slots: Array<{ value: string; label: string }> = [];
  for (let minutes = openMinutes; minutes < normalizedClose; minutes += stepMinutes) {
    const normalizedMinutes = ((minutes % 1440) + 1440) % 1440;
    const value = minutesToTimeLabel(normalizedMinutes);
    slots.push({ value, label: minutesToDisplayLabel(normalizedMinutes) });
  }
  return slots;
}

export function applyOperationalLegacyReservationBlock(config: OperationalUnitsConfig, houseKey: OperationalHouseKey) {
  return config.units[houseKey].reservationsEnabled;
}

export function normalizeOperationalReservationState(
  input: unknown,
  legacy?: OperationalLegacySettings,
) {
  const config = normalizeOperationalUnitsConfig(input, legacy);
  return config;
}
