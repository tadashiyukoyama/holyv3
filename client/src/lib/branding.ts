export type BrandConfig = {
  displayName: string;
  restaurantName: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
};

const DEFAULT_PRIMARY = "#2563eb";
const DEFAULT_SECONDARY = "#0f172a";
const DEFAULT_ACCENT = "#f59e0b";

function normalizeColor(value: string | undefined, fallback: string) {
  const raw = value?.trim();
  if (!raw) return fallback;
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) return raw;
  return fallback;
}

function readableForeground(hex: string) {
  const value = hex.replace("#", "");
  const normalized = value.length === 3 ? value.split("").map(part => part + part).join("") : value;
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? "#0f172a" : "#ffffff";
}

export function getBrandConfig(settings: Record<string, string> = {}): BrandConfig {
  const restaurantName = settings.brand_name?.trim() || settings.restaurant_name?.trim() || "";
  const displayName = restaurantName || "Painel do restaurante";
  return {
    displayName,
    restaurantName,
    logoUrl: settings.brand_logo_url?.trim() || null,
    primaryColor: normalizeColor(settings.brand_primary_color, DEFAULT_PRIMARY),
    secondaryColor: normalizeColor(settings.brand_secondary_color, DEFAULT_SECONDARY),
    accentColor: normalizeColor(settings.brand_accent_color, DEFAULT_ACCENT),
  };
}

export function getBrandInitials(label: string) {
  const text = label.trim();
  if (!text) return "HW";
  const parts = text.split(/\s+/).filter(Boolean);
  if (!parts.length) return "HW";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

export function getBrandForeground(color: string) {
  return readableForeground(color);
}

export function applyBrandTheme(root: HTMLElement, brand: BrandConfig) {
  const nextValues: Record<string, string> = {
    "--primary": brand.primaryColor,
    "--primary-foreground": getBrandForeground(brand.primaryColor),
    "--ring": brand.primaryColor,
    "--sidebar-primary": brand.primaryColor,
    "--sidebar-primary-foreground": getBrandForeground(brand.primaryColor),
    "--accent": brand.accentColor,
    "--accent-foreground": getBrandForeground(brand.accentColor),
    "--chart-1": brand.primaryColor,
    "--chart-2": brand.secondaryColor,
    "--chart-3": brand.accentColor,
    "--chart-4": brand.secondaryColor,
    "--chart-5": brand.primaryColor,
    "--sidebar-ring": brand.primaryColor,
  };

  const previousValues = Object.fromEntries(
    Object.keys(nextValues).map(key => [key, root.style.getPropertyValue(key)])
  );

  Object.entries(nextValues).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  return () => {
    Object.entries(previousValues).forEach(([key, value]) => {
      if (value) {
        root.style.setProperty(key, value);
      } else {
        root.style.removeProperty(key);
      }
    });
  };
}

