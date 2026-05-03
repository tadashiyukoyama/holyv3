import { findActiveHoursOverride, loadSiteContentState } from "../../content/siteContent";
import { getSettingsMap, upsertSettings } from "../settings/repository";
import {
  OPERATIONAL_UNITS_CONFIG_KEY,
  buildReservationSlots,
  getSaoPauloDate,
  isReservationEndingWithinOperationalWindow,
  isWithinOperationalWindow,
  normalizeOperationalTime,
  normalizeOperationalUnitsConfig,
  resolveOperationalUnitConfig,
  resolveOperationalWindow,
  type OperationalHouseKey,
  type OperationalLegacySettings,
  type OperationalUnitsConfig,
  type OperationalWindow,
  type ReservationOperationalAssessment,
} from "../../../shared/operationalConfig";

function parsePositiveInteger(value?: string | null) {
  const parsed = Number.parseInt(value?.trim() ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseBooleanSetting(value?: string | null) {
  const normalized = value?.trim().toLowerCase() ?? "";
  return normalized === "true" || normalized === "1" || normalized === "on";
}

function parseOperationalConfigPayload(value?: string | null) {
  const candidate = value?.trim() ?? "";
  if (!candidate) return null;
  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    return null;
  }
}

function toMinutes(time: string) {
  const [hour, minute] = time.split(":").map(part => Number.parseInt(part, 10));
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return NaN;
  return hour * 60 + minute;
}

function readLegacyOperationalSettings(settings: Record<string, string>) {
  const legacy: OperationalLegacySettings = {
    legacyOpenTime: normalizeOperationalTime(settings.horario_abertura ?? null),
    legacyCloseTime: normalizeOperationalTime(settings.horario_fechamento ?? null),
    legacyAverageStayMinutes: parsePositiveInteger(settings.tempo_medio_mesa ?? null),
    reservationsBlocked: {
      jundiai: parseBooleanSetting(settings.jundiai_reservations_blocked ?? null),
      scs: parseBooleanSetting(settings.scs_reservations_blocked ?? null),
    },
  };

  return legacy;
}

async function loadOperationalUnitsConfigFromSettings(): Promise<OperationalUnitsConfig> {
  const settings = await getSettingsMap();
  const raw = parseOperationalConfigPayload(settings[OPERATIONAL_UNITS_CONFIG_KEY] ?? null);
  return normalizeOperationalUnitsConfig(raw, readLegacyOperationalSettings(settings));
}

async function applySiteHoursOverride(window: OperationalWindow, date: string) {
  try {
    const siteContent = await loadSiteContentState();
    const override = findActiveHoursOverride(siteContent.published, date);
    if (!override) return window;

    const openTime = normalizeOperationalTime(override.openTime || window.openTime) ?? window.openTime;
    const closeTime = normalizeOperationalTime(override.closeTime || window.closeTime) ?? window.closeTime;
    const isClosed = Boolean(override.closed);

    return {
      ...window,
      openTime,
      closeTime,
      openMinutes: isClosed ? 0 : toMinutes(openTime),
      closeMinutes: isClosed ? 0 : toMinutes(closeTime),
      label: override.label?.trim() || window.label,
      notes: override.notes?.trim() || window.notes,
      isClosed,
      source: window.source,
    };
  } catch {
    return window;
  }
}

export async function loadOperationalConfigState() {
  return loadOperationalUnitsConfigFromSettings();
}

export async function saveOperationalConfigState(input: unknown) {
  const config = normalizeOperationalUnitsConfig(input);
  await upsertSettings([[OPERATIONAL_UNITS_CONFIG_KEY, JSON.stringify(config)]]);
  return config;
}

export function resolveOperationalConfigUnit(config: OperationalUnitsConfig, houseKey?: OperationalHouseKey | null) {
  return resolveOperationalUnitConfig(config, houseKey ?? null);
}

export async function loadReservationOperationalWindow(
  houseKey?: OperationalHouseKey | null,
  date = getSaoPauloDate(),
) {
  const config = await loadOperationalConfigState();
  const normalizedHouseKey = houseKey === "scs" || houseKey === "jundiai" ? houseKey : "jundiai";
  const window = await applySiteHoursOverride(resolveOperationalWindow(config, normalizedHouseKey, date), date);
  return window;
}

export async function loadReservationOperationalSnapshot(
  input: { houseKey?: OperationalHouseKey | null; date?: string } = {},
) {
  const config = await loadOperationalConfigState();
  const houseKey = input.houseKey === "scs" || input.houseKey === "jundiai" ? input.houseKey : "jundiai";
  const date = input.date ?? getSaoPauloDate();
  const unit = resolveOperationalUnitConfig(config, houseKey);
  const window = await applySiteHoursOverride(resolveOperationalWindow(config, houseKey, date), date);
  return {
    config,
    houseKey,
    date,
    unit,
    window,
    averageStayMinutes: unit.averageStayMinutes,
    capacityCapPercent: unit.capacityCapPercent,
  };
}

export async function evaluateReservationAllowance(input: {
  houseKey?: OperationalHouseKey | null;
  date?: string;
  time: string;
  partySize: number;
  averageStayMinutes?: number;
}): Promise<ReservationOperationalAssessment> {
  const snapshot = await loadReservationOperationalSnapshot({
    houseKey: input.houseKey ?? null,
    date: input.date,
  });

  if (!snapshot.unit.reservationsEnabled) {
    return {
      allowed: false,
      code: "house_reservations_blocked",
      status: 409,
      details: {
        houseKey: snapshot.houseKey,
      },
      unit: snapshot.unit,
      window: snapshot.window,
      effectiveStayMinutes: snapshot.unit.averageStayMinutes,
    };
  }

  if (snapshot.window.isClosed) {
    return {
      allowed: false,
      code: "house_closed_day",
      status: 400,
      details: {
        houseKey: snapshot.houseKey,
        reservationDate: snapshot.date,
        label: snapshot.window.label ?? null,
        notes: snapshot.window.notes ?? null,
      },
      unit: snapshot.unit,
      window: snapshot.window,
      effectiveStayMinutes: snapshot.unit.averageStayMinutes,
    };
  }

  if (input.partySize > snapshot.unit.maxPartySize) {
    return {
      allowed: false,
      code: "party_size_exceeded",
      status: 400,
      details: {
        houseKey: snapshot.houseKey,
        maxPartySize: snapshot.unit.maxPartySize,
        partySize: input.partySize,
      },
      unit: snapshot.unit,
      window: snapshot.window,
      effectiveStayMinutes: snapshot.unit.averageStayMinutes,
    };
  }

  if (!isWithinOperationalWindow(input.time, snapshot.window)) {
    return {
      allowed: false,
      code: "outside_business_hours",
      status: 400,
      details: {
        open: snapshot.window.openTime,
        close: snapshot.window.closeTime,
        label: snapshot.window.label ?? null,
        notes: snapshot.window.notes ?? null,
        reservationDate: snapshot.date,
        houseKey: snapshot.houseKey,
      },
      unit: snapshot.unit,
      window: snapshot.window,
      effectiveStayMinutes: snapshot.unit.averageStayMinutes,
    };
  }

  const effectiveStayMinutes = input.averageStayMinutes ?? snapshot.unit.averageStayMinutes;
  if (!isReservationEndingWithinOperationalWindow(input.time, snapshot.window, effectiveStayMinutes)) {
    return {
      allowed: false,
      code: "outside_business_hours",
      status: 400,
      details: {
        open: snapshot.window.openTime,
        close: snapshot.window.closeTime,
        label: snapshot.window.label ?? null,
        notes: snapshot.window.notes ?? null,
        reservationDate: snapshot.date,
        houseKey: snapshot.houseKey,
        effectiveDurationMinutes: effectiveStayMinutes,
      },
      unit: snapshot.unit,
      window: snapshot.window,
      effectiveStayMinutes,
    };
  }

  return {
    allowed: true,
    unit: snapshot.unit,
    window: snapshot.window,
    effectiveStayMinutes,
  };
}

export { buildReservationSlots };
