export const SECRET_SETTINGS_MARKER = "__configured__" as const;

const SENSITIVE_SETTING_SUFFIXES = [
  "_secret",
  "_token",
  "_access_token",
  "_verify_token",
  "_app_secret",
  "_bot_token",
  "_api_key",
  "_password",
] as const;

export function isSensitiveSettingKey(key: string) {
  const normalized = key.trim().toLowerCase();
  if (!normalized) return false;
  return SENSITIVE_SETTING_SUFFIXES.some(suffix => normalized.endsWith(suffix));
}

export function isSecretMarker(value: string | null | undefined) {
  return (value ?? "").trim() === SECRET_SETTINGS_MARKER;
}

export function decodeSecretSettingValue(value: string | null | undefined) {
  if (isSecretMarker(value)) return "";
  return value ?? "";
}

export function maskSettingValueForClient(key: string, value: string | null | undefined) {
  if (!isSensitiveSettingKey(key)) return value ?? "";
  return decodeSecretSettingValue(value).trim().length > 0 ? SECRET_SETTINGS_MARKER : "";
}

export function normalizeSettingsForClient(settings: Record<string, string | null | undefined>) {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(settings)) {
    next[key] = maskSettingValueForClient(key, value);
  }
  return next;
}

export function normalizeSettingsForStorage(settings: Record<string, string | undefined>) {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(settings)) {
    if (isSensitiveSettingKey(key) && isSecretMarker(value)) continue;
    next[key] = value ?? "";
  }
  return next;
}
