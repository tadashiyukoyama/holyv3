export type HouseKey = "brewery" | "jundiai" | "scs";

export type HouseInfo = {
  key: HouseKey;
  label: string;
  shortLabel: string;
  aliases: string[];
  address: string | null;
  hoursLabel: string;
  instagram: string | null;
  whatsappDigits: string;
  googleMapsUrl: string | null;
  mapPreviewUrl: string | null;
  reservationLimit: number;
  notes?: string | null;
};

const HOUSE_MAP_PREVIEW_BASE = "/house-maps";

export function buildGoogleMapsUrl(address: string | null | undefined) {
  const source = typeof address === "string" ? address.trim() : "";
  if (!source) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(source)}`;
}

export function buildStaticMapUrl(latitude: number | null | undefined, longitude: number | null | undefined) {
  if (typeof latitude !== "number" || typeof longitude !== "number") return null;
  const center = `${latitude},${longitude}`;
  return `https://staticmap.openstreetmap.de/staticmap.php?center=${center}&zoom=16&size=960x360&markers=${center},red-pushpin`;
}

export const HOUSE_DIRECTORY: HouseInfo[] = [
  {
    key: "brewery",
    label: "Cervejaria Holy Water",
    shortLabel: "Cervejaria Holy Water",
    aliases: ["fabrica", "cervejaria", "microcervejaria", "brewery", "producao"],
    address: null,
    hoursLabel: "Atendimento em horario comercial",
    instagram: null,
    whatsappDigits: "11970207853",
    googleMapsUrl: null,
    mapPreviewUrl: null,
    reservationLimit: 20,
    notes: "Central de producao e atendimento comercial da marca.",
  },
  {
    key: "jundiai",
    label: "Holy Water Jundia\u00ed",
    shortLabel: "Jundia\u00ed",
    aliases: ["jundiai", "holy water jundiai", "holywater jundiai"],
    address: "Av. 9 de Julho, 3333 - Anhangaba\u00fa, Jundia\u00ed - SP, 13208-056",
    hoursLabel: "Todos os dias: 11h30 \u00e0s 22h",
    instagram: "holywaterjundiai",
    whatsappDigits: "11911111197",
    googleMapsUrl: "https://maps.app.goo.gl/sQ4xuGvJxW22SkbA8",
    mapPreviewUrl: `${HOUSE_MAP_PREVIEW_BASE}/jundiai-google-maps.png`,
    reservationLimit: 200,
    notes: "Unidade com card\u00e1pio pr\u00f3prio, reservas e eventos.",
  },
  {
    key: "scs",
    label: "Holy Water S\u00e3o Caetano do Sul",
    shortLabel: "S\u00e3o Caetano do Sul",
    aliases: [
      "scs",
      "sao caetano",
      "sao caetano do sul",
      "so caetano",
      "so caetano do sul",
      "holy water sao caetano",
      "holy water so caetano",
      "holywater scs",
      "holywater so caetano",
    ],
    address: "R. Ribeir\u00e3o Preto, 62 - Ol\u00edmpico, S\u00e3o Caetano do Sul - SP, 09570-140",
    hoursLabel: "Segunda \u00e0 Quarta: Fechado para eventos; Quinta e Sexta: 17h \u00e0s 00h; S\u00e1bado: 12h \u00e0s 00h; Domingo: 12h \u00e0s 17h",
    instagram: "cervejariaholywater",
    whatsappDigits: "11914211434",
    googleMapsUrl: "https://maps.app.goo.gl/SzeA1TyoUgHpenPEA",
    mapPreviewUrl: `${HOUSE_MAP_PREVIEW_BASE}/scs-google-maps.png`,
    reservationLimit: 80,
    notes: "Matriz/restaurante com card\u00e1pio pr\u00f3prio.",
  },
] as const;

function normalizeHouseText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function getHouseByKey(key?: string | null) {
  if (!key) return null;
  const normalized = normalizeHouseText(key);
  return (
    HOUSE_DIRECTORY.find(
      house =>
        house.key === normalized ||
        normalizeHouseText(house.label) === normalized ||
        normalizeHouseText(house.shortLabel) === normalized
    ) ?? null
  );
}

export function detectHouseFromMessage(message: string, metadata?: Record<string, unknown> | null, _settings?: Record<string, string | undefined>) {
  const metadataCandidates = [metadata?.house, metadata?.unit, metadata?.houseKey, metadata?.selectedHouseKey, metadata?.publicHouseKey];

  for (const candidate of metadataCandidates) {
    if (typeof candidate !== "string") continue;
    const house = getHouseByKey(candidate);
    if (house) return house;
  }

  const normalized = normalizeHouseText(message);
  if (!normalized) return null;

  for (const house of HOUSE_DIRECTORY) {
    if (house.aliases.some(alias => normalized.includes(alias))) {
      return house;
    }
  }

  return null;
}

export function buildHouseKnowledgeBlock() {
  return HOUSE_DIRECTORY.map(house => {
    const address = house.address ? `Endereco: ${house.address}. ` : "";
    const instagram = house.instagram ? `Instagram: @${house.instagram}. ` : "";
    const notes = house.notes ? `${house.notes} ` : "";
    return `${house.label}: ${address}${instagram}${notes}Horario: ${house.hoursLabel}.`;
  }).join("\n");
}

export function buildHouseListReply() {
  const publicHouses: HouseKey[] = ["jundiai", "scs"];
  return HOUSE_DIRECTORY.filter(house => publicHouses.includes(house.key)).map(house => {
    const address = house.address ? ` Endereco: ${house.address}.` : "";
    return `${house.label}: ${house.hoursLabel}.${address}`;
  }).join(" ");
}

export function buildHouseReply(house: HouseInfo) {
  const address = house.address ? ` Endereco: ${house.address}.` : "";
  const instagram = house.instagram ? ` Instagram: @${house.instagram}.` : "";
  const notes = house.notes ? ` ${house.notes}` : "";
  return `${house.label}.${address} Horario: ${house.hoursLabel}.${instagram}${notes}`;
}

export function buildCentralHouseIntro() {
  return "Atendimento premium da Holy Water. Primeiro, me diga seu nome para eu seguir com voce.";
}
