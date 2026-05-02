const PHONE_DIGITS_PATTERN = /\D+/g;

function stripPhoneDigits(phone?: string | null) {
  if (!phone) return null;
  const digits = phone.replace(PHONE_DIGITS_PATTERN, "");
  return digits || null;
}

function stripBrazilTrunkPrefix(digits: string) {
  if (digits.startsWith("0") && digits.length > 10) return digits.slice(1);
  return digits;
}

export function normalizeBrazilianPhone(phone?: string | null) {
  const digits = stripPhoneDigits(phone);
  if (!digits) return null;

  const normalizedDigits = stripBrazilTrunkPrefix(digits);
  if (normalizedDigits.length === 10 || normalizedDigits.length === 11) {
    return `55${normalizedDigits}`;
  }

  if ((normalizedDigits.length === 12 || normalizedDigits.length === 13) && normalizedDigits.startsWith("55")) {
    return normalizedDigits;
  }

  return normalizedDigits;
}

export function buildBrazilianPhoneSearchValues(phone?: string | null) {
  const digits = stripPhoneDigits(phone);
  if (!digits) return [];

  const values = new Set<string>();
  values.add(digits);

  const trunkStripped = stripBrazilTrunkPrefix(digits);
  values.add(trunkStripped);

  const normalized = normalizeBrazilianPhone(phone);
  if (normalized) {
    values.add(normalized);
    if (normalized.startsWith("55")) {
      values.add(normalized.slice(2));
    }
  }

  return Array.from(values).filter(value => Boolean(value));
}

export function normalizePhone(phone?: string | null) {
  return normalizeBrazilianPhone(phone);
}
