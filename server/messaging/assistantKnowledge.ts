import { breweryBeerCollection } from "../../site/client/src/data/brewery-beer-menu";
import { digitalMenuPacks } from "../../site/client/src/data/digital-menus";
import { scsPremiumCategories } from "../../site/client/src/data/scs-premium-menu";
import { HOUSE_DIRECTORY, getHouseByKey, type HouseKey } from "./houseDirectory";

export type AssistantEventSummary = {
  title: string;
  eventDate: string;
  notes?: string | null;
  houseKey?: HouseKey | null;
};

type HouseProfile = {
  key: HouseKey;
  label: string;
  shortLabel: string;
  address: string | null;
  hoursLabel: string;
  notes: string | null;
  menuDigest: string;
};

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function joinList(items: string[]) {
  return items.filter(Boolean).join(", ");
}

function buildJundiaiMenuDigest() {
  const pack = digitalMenuPacks.find(menu => menu.id === "jundiai");
  if (!pack) return "Card\u00e1pio digital dispon\u00edvel na unidade.";
  const sections = pack.sections.map(section => section.title);
  return `Card\u00e1pio digital com ${sections.length} se\u00e7\u00f5es: ${joinList(sections)}.`;
}

function buildScsMenuDigest() {
  const pack = digitalMenuPacks.find(menu => menu.id === "scs");
  const sections = pack?.sections.map(section => section.title) ?? [];
  const highlights = scsPremiumCategories
    .slice(0, 4)
    .map(category => `${category.label}: ${category.items.slice(0, 4).map(item => item.name).join(", ")}`)
    .join(" | ");

  return `Card\u00e1pio premium com ${sections.length || scsPremiumCategories.length} se\u00e7\u00f5es: ${joinList(sections.length ? sections : scsPremiumCategories.map(category => category.label))}. ${highlights ? `Destaques: ${highlights}.` : ""}`.trim();
}

function buildBreweryMenuDigest() {
  const items = breweryBeerCollection.items.map(item => `${item.title} (${item.abv})`);
  return `Carta da f\u00e1brica com ${items.length} r\u00f3tulos artesanais: ${joinList(items)}.`;
}

export function buildBreweryBeerReply() {
  const items = breweryBeerCollection.items.map(item => item.title);
  const list = joinList(items);
  return `A f\u00e1brica da Holy Water hoje trabalha com: ${list}. Se quiser ver a carta completa, abra a p\u00e1gina da f\u00e1brica em https://holywaterbeer.com/fabrica. Se quiser, eu tamb\u00e9m posso te mostrar quais estilos combinam mais com o que voce gosta.`;
}

function buildHouseMenuDigest(houseKey: HouseKey) {
  switch (houseKey) {
    case "brewery":
      return buildBreweryMenuDigest();
    case "jundiai":
      return buildJundiaiMenuDigest();
    case "scs":
      return buildScsMenuDigest();
    default:
      return "";
  }
}

export function getHouseProfile(houseKey: HouseKey): HouseProfile | null {
  const house = getHouseByKey(houseKey);
  if (!house) return null;

  return {
    key: house.key,
    label: house.label,
    shortLabel: house.shortLabel,
    address: house.address,
    hoursLabel: house.hoursLabel,
    notes: house.notes ?? null,
    menuDigest: buildHouseMenuDigest(house.key),
  };
}

export function buildHouseMenuReply(houseKey: HouseKey) {
  const profile = getHouseProfile(houseKey);
  if (!profile) return null;

  const address = profile.address ? ` Endere\u00e7o: ${profile.address}.` : "";
  const notes = profile.notes ? ` ${profile.notes}` : "";
  return `${profile.label}.${address} Hor\u00e1rio: ${profile.hoursLabel}. ${profile.menuDigest}${notes}`.replace(/\s+/g, " ").trim();
}

export function summarizePublicEvents(events: AssistantEventSummary[], houseKey?: HouseKey | null, limit = 4) {
  const relevant = events.filter(event => {
    if (houseKey == null) return true;
    if (event.houseKey == null) return true;
    return event.houseKey === houseKey;
  });

  if (!relevant.length) return "Nenhum evento cadastrado no momento.";

  return relevant
    .slice(0, limit)
    .map(event => {
      const suffix = event.notes?.trim() ? ` - ${event.notes.trim()}` : "";
      return `${event.eventDate}: ${event.title}${suffix}`;
    })
    .join(" | ");
}

export function buildPublicAssistantKnowledgeBlock(input?: {
  houseKey?: HouseKey | null;
  events?: AssistantEventSummary[];
}) {
  const relevantHouses = input?.houseKey ? [input.houseKey] : HOUSE_DIRECTORY.map(house => house.key);
  const houseLines = relevantHouses
    .map(houseKey => getHouseProfile(houseKey))
    .filter((profile): profile is HouseProfile => Boolean(profile))
    .map(profile => {
      const address = profile.address ? `Endere\u00e7o: ${profile.address}. ` : "";
      const notes = profile.notes ? `${profile.notes} ` : "";
      return `${profile.label}: ${address}Hor\u00e1rio: ${profile.hoursLabel}. ${notes}${profile.menuDigest}`;
    });

  const eventLines = input?.events?.length ? summarizePublicEvents(input.events, input.houseKey ?? null) : "Nenhum evento cadastrado no momento.";

  return [
    "Casas oficiais:",
    ...houseLines.map(line => `- ${line}`),
    "",
    "Eventos pr\u00f3ximos:",
    `- ${eventLines}`,
  ]
    .join("\n")
    .trim();
}

export function buildHouseSelectionPrompt() {
  return "Qual unidade voce prefere: Jundiai ou Sao Caetano do Sul?";
}
