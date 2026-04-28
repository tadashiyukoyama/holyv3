import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../db";
import { breweryBeerCollection } from "../../site/client/src/data/brewery-beer-menu";
import { realMenuCategories } from "../../site/client/src/data/menu-real";
import type {
  BreweryMenuCard,
  BreweryMenuCollection,
  PublishedSiteContent,
  SiteContentState,
  SiteHoursOverride,
  SiteMenuCategory,
  SiteMenuItem,
  SiteNotice,
} from "../../shared/siteContent";

const SITE_CONTENT_STATE_KEY = "site_public_content_state";
const SITE_CONTENT_LOCK_KEY = "holywater:site-content";

const SiteMenuItemSchema = z.object({
  id: z.string().optional().nullable(),
  name: z.string(),
  desc: z.string(),
  image: z.string().optional().nullable(),
  sourceImage: z.string().optional().nullable(),
});

const SiteMenuCategorySchema = z.object({
  id: z.string(),
  label: z.string(),
  subtitle: z.string().optional().nullable(),
  items: z.array(SiteMenuItemSchema),
});

const BreweryMenuCardSchema = z.object({
  id: z.string().optional().nullable(),
  title: z.string(),
  description: z.string(),
  abv: z.string(),
  image: z.string(),
  productUrl: z.string().optional().nullable(),
});

const BreweryMenuCollectionSchema = z.object({
  id: z.string(),
  label: z.string(),
  subtitle: z.string(),
  introImage: z.string(),
  introTitle: z.string(),
  introDescription: z.string(),
  items: z.array(BreweryMenuCardSchema),
});

const SiteNoticeSchema = z.object({
  id: z.string(),
  title: z.string(),
  message: z.string(),
  level: z.enum(["info", "success", "warning", "danger"]),
  active: z.boolean(),
});

const SiteHoursOverrideSchema = z.object({
  id: z.string(),
  date: z.string(),
  openTime: z.string(),
  closeTime: z.string(),
  closed: z.boolean().optional(),
  label: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  active: z.boolean(),
});

const PublishedSiteContentSchema = z.object({
  menus: z.object({
    houseCategories: z.array(SiteMenuCategorySchema),
    brewery: BreweryMenuCollectionSchema,
  }),
  notices: z.array(SiteNoticeSchema),
  hoursOverrides: z.array(SiteHoursOverrideSchema),
  updatedAt: z.string(),
  updatedBy: z.string().optional().nullable(),
  source: z.enum(["static", "telegram", "manual"]).optional(),
});

const SiteContentStateSchema = z.object({
  published: PublishedSiteContentSchema,
  draft: PublishedSiteContentSchema.nullable().optional(),
  hasDraft: z.boolean().optional(),
});

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function asMaybeString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function deepClone<T>(value: T): T {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function createStableId(prefix: string, label: string, index: number) {
  const base = slugify(label) || "item";
  return `${slugify(prefix) || "item"}-${base}-${index + 1}`;
}

function mapHouseCategories(categories = realMenuCategories): SiteMenuCategory[] {
  return categories.map(category => ({
    id: category.id,
    label: category.label,
    subtitle: null,
    items: category.items.map((item, index) => ({
      id: createStableId(category.id, item.name, index),
      name: item.name,
      desc: item.desc,
      image: item.image ?? null,
      sourceImage: item.sourceImage ?? item.image ?? null,
    })),
  }));
}

function mapBreweryCollection(collection = breweryBeerCollection): BreweryMenuCollection {
  return {
    id: collection.id,
    label: collection.label,
    subtitle: collection.subtitle,
    introImage: collection.introImage,
    introTitle: collection.introTitle,
    introDescription: collection.introDescription,
    items: collection.items.map((item, index) => ({
      id: createStableId(collection.id, item.title, index),
      title: item.title,
      description: item.description,
      abv: item.abv,
      image: item.image,
      productUrl: item.productUrl ?? null,
    })),
  };
}

function buildEmptyPublishedSiteContent(nowIso: string): PublishedSiteContent {
  return {
    menus: {
      houseCategories: mapHouseCategories(),
      brewery: mapBreweryCollection(),
    },
    notices: [],
    hoursOverrides: [],
    updatedAt: nowIso,
    updatedBy: "system",
    source: "static",
  };
}

export function buildDefaultPublishedSiteContent(nowIso = new Date().toISOString()): PublishedSiteContent {
  return buildEmptyPublishedSiteContent(nowIso);
}

function parsePublishedSiteContent(raw: unknown): PublishedSiteContent | null {
  const parsed = PublishedSiteContentSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function parseSiteContentState(raw: unknown): SiteContentState | null {
  const parsed = SiteContentStateSchema.safeParse(raw);
  if (!parsed.success) return null;
  return {
    published: parsed.data.published,
    draft: parsed.data.draft ?? null,
    hasDraft: parsed.data.hasDraft ?? Boolean(parsed.data.draft),
  };
}

async function loadSiteContentStateRow() {
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.key, SITE_CONTENT_STATE_KEY)).limit(1);
  const raw = rows[0]?.value?.trim() ?? "";
  if (!raw) return null;

  try {
    return parseSiteContentState(JSON.parse(raw));
  } catch {
    return null;
  }
}

async function saveSiteContentStateRow(state: SiteContentState) {
  await db
    .insert(schema.settings)
    .values({
      key: SITE_CONTENT_STATE_KEY,
      value: JSON.stringify(state),
    })
    .onDuplicateKeyUpdate({
      set: {
        value: JSON.stringify(state),
        updatedAt: new Date(),
      },
    });
}

async function withSiteContentLock(handler: (current: SiteContentState) => Promise<SiteContentState> | SiteContentState) {
  return db.transaction(async tx => {
    const [lockRows] = (await tx.execute(sql`SELECT GET_LOCK(${SITE_CONTENT_LOCK_KEY}, 5) AS lock_result`)) as unknown as [Array<{
      lock_result?: number | string | null;
    }>, unknown];
    const lockValue = lockRows[0]?.lock_result;
    const acquired = lockValue === 1 || lockValue === "1";
    if (!acquired) {
      throw new Error("site_content_lock_busy");
    }

    try {
      const existing = await loadSiteContentStateRow();
      const current = existing ?? {
        published: buildDefaultPublishedSiteContent(),
        draft: null,
        hasDraft: false,
      };
      const result = await handler(current);
      await saveSiteContentStateRow(result);
      return result;
    } finally {
      try {
        await tx.execute(sql`SELECT RELEASE_LOCK(${SITE_CONTENT_LOCK_KEY}) AS release_result`);
      } catch {
        // Ignore release errors. Connection cleanup will release the lock.
      }
    }
  });
}

export async function loadSiteContentState(): Promise<SiteContentState> {
  const existing = await loadSiteContentStateRow();
  if (existing) return existing;

  const fallback: SiteContentState = {
    published: buildDefaultPublishedSiteContent(),
    draft: null,
    hasDraft: false,
  };
  await saveSiteContentStateRow(fallback);
  return fallback;
}

export async function saveSiteContentState(state: SiteContentState) {
  await saveSiteContentStateRow(state);
  return state;
}

export async function updateSiteContentState(
  updater: (current: SiteContentState) => SiteContentState | Promise<SiteContentState>
) {
  return withSiteContentLock(async current => {
    const next = await updater(current);
    return next;
  });
}

export function clonePublishedSiteContent(content: PublishedSiteContent): PublishedSiteContent {
  return deepClone(content);
}

export function ensureDraftState(current: SiteContentState): SiteContentState {
  if (current.hasDraft && current.draft) return current;
  return {
    published: clonePublishedSiteContent(current.published),
    draft: clonePublishedSiteContent(current.published),
    hasDraft: true,
  };
}

export function publishDraftState(current: SiteContentState, updatedBy: string | null | undefined, source: PublishedSiteContent["source"] = "telegram") {
  const draft = current.draft ? clonePublishedSiteContent(current.draft) : clonePublishedSiteContent(current.published);
  const nextPublished: PublishedSiteContent = {
    ...draft,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy?.trim() || (current.published.updatedBy ?? null),
    source,
  };

  return {
    published: nextPublished,
    draft: null,
    hasDraft: false,
  } satisfies SiteContentState;
}

export function discardDraftState(current: SiteContentState) {
  return {
    published: current.published,
    draft: null,
    hasDraft: false,
  } satisfies SiteContentState;
}

function normalizeMenuItemIdentifier(value: string) {
  return slugify(value);
}

function ensureMenuItemId(item: SiteMenuItem, fallbackPrefix: string, index: number) {
  return item.id?.trim() || createStableId(fallbackPrefix, item.name, index);
}

function ensureBreweryCardId(card: BreweryMenuCard, fallbackPrefix: string, index: number) {
  return card.id?.trim() || createStableId(fallbackPrefix, card.title, index);
}

export function upsertHouseMenuItem(
  content: PublishedSiteContent,
  input: {
    categoryId: string;
    categoryLabel?: string | null;
    categorySubtitle?: string | null;
    item: SiteMenuItem;
    matchByIdOrName?: string | null;
  }
) {
  const categoryId = input.categoryId.trim();
  const categoryLabel = input.categoryLabel?.trim() || categoryId;
  const identifier = normalizeMenuItemIdentifier(input.matchByIdOrName || input.item.id || input.item.name);
  const next = clonePublishedSiteContent(content);
  let category = next.menus.houseCategories.find(entry => entry.id === categoryId);

  if (!category) {
    category = {
      id: categoryId,
      label: categoryLabel,
      subtitle: input.categorySubtitle?.trim() || null,
      items: [],
    };
    next.menus.houseCategories.push(category);
  } else {
    if (input.categoryLabel?.trim()) category.label = input.categoryLabel.trim();
    if (input.categorySubtitle !== undefined) category.subtitle = input.categorySubtitle?.trim() || null;
  }

  const items = category.items;
  const index = items.findIndex(item => normalizeMenuItemIdentifier(item.id || item.name) === identifier);
  const nextItem: SiteMenuItem = {
    id: input.item.id?.trim() || (index >= 0 ? items[index].id ?? null : createStableId(categoryId, input.item.name, items.length)),
    name: input.item.name.trim(),
    desc: input.item.desc.trim(),
    image: input.item.image?.trim() || null,
    sourceImage: input.item.sourceImage?.trim() || input.item.image?.trim() || null,
  };

  if (index >= 0) {
    items[index] = nextItem;
  } else {
    items.push(nextItem);
  }

  next.updatedAt = new Date().toISOString();
  next.source = "telegram";
  return next;
}

export function removeHouseMenuItem(
  content: PublishedSiteContent,
  input: {
    categoryId: string;
    matchByIdOrName: string;
  }
) {
  const categoryId = input.categoryId.trim();
  const identifier = normalizeMenuItemIdentifier(input.matchByIdOrName);
  const next = clonePublishedSiteContent(content);
  const category = next.menus.houseCategories.find(entry => entry.id === categoryId);
  if (!category) return next;

  category.items = category.items.filter(item => normalizeMenuItemIdentifier(item.id || item.name) !== identifier);
  next.updatedAt = new Date().toISOString();
  next.source = "telegram";
  return next;
}

export function upsertBreweryMenuCard(
  content: PublishedSiteContent,
  input: {
    card: BreweryMenuCard;
    matchByIdOrTitle?: string | null;
  }
) {
  const next = clonePublishedSiteContent(content);
  const identifier = normalizeMenuItemIdentifier(input.matchByIdOrTitle || input.card.id || input.card.title);
  const items = next.menus.brewery.items;
  const index = items.findIndex(item => normalizeMenuItemIdentifier(item.id || item.title) === identifier);
  const nextCard: BreweryMenuCard = {
    id: input.card.id?.trim() || (index >= 0 ? items[index].id ?? null : createStableId(next.menus.brewery.id, input.card.title, items.length)),
    title: input.card.title.trim(),
    description: input.card.description.trim(),
    abv: input.card.abv.trim(),
    image: input.card.image.trim(),
    productUrl: input.card.productUrl?.trim() || null,
  };

  if (index >= 0) {
    items[index] = nextCard;
  } else {
    items.push(nextCard);
  }

  next.updatedAt = new Date().toISOString();
  next.source = "telegram";
  return next;
}

export function removeBreweryMenuCard(content: PublishedSiteContent, input: { matchByIdOrTitle: string }) {
  const next = clonePublishedSiteContent(content);
  const identifier = normalizeMenuItemIdentifier(input.matchByIdOrTitle);
  next.menus.brewery.items = next.menus.brewery.items.filter(item => normalizeMenuItemIdentifier(item.id || item.title) !== identifier);
  next.updatedAt = new Date().toISOString();
  next.source = "telegram";
  return next;
}

export function upsertSiteNotice(content: PublishedSiteContent, notice: SiteNotice) {
  const next = clonePublishedSiteContent(content);
  const index = next.notices.findIndex(item => item.id === notice.id);
  if (index >= 0) {
    next.notices[index] = notice;
  } else {
    next.notices.push(notice);
  }
  next.updatedAt = new Date().toISOString();
  next.source = "telegram";
  return next;
}

export function removeSiteNotice(content: PublishedSiteContent, noticeId: string) {
  const next = clonePublishedSiteContent(content);
  next.notices = next.notices.filter(item => item.id !== noticeId);
  next.updatedAt = new Date().toISOString();
  next.source = "telegram";
  return next;
}

export function upsertSiteHoursOverride(content: PublishedSiteContent, override: SiteHoursOverride) {
  const next = clonePublishedSiteContent(content);
  const index = next.hoursOverrides.findIndex(item => item.id === override.id);
  if (index >= 0) {
    next.hoursOverrides[index] = override;
  } else {
    next.hoursOverrides.push(override);
  }
  next.updatedAt = new Date().toISOString();
  next.source = "telegram";
  return next;
}

export function removeSiteHoursOverride(content: PublishedSiteContent, overrideId: string) {
  const next = clonePublishedSiteContent(content);
  next.hoursOverrides = next.hoursOverrides.filter(item => item.id !== overrideId);
  next.updatedAt = new Date().toISOString();
  next.source = "telegram";
  return next;
}

export function findActiveHoursOverride(content: PublishedSiteContent, date: string) {
  return content.hoursOverrides.find(override => override.active && override.date === date) ?? null;
}

export function findHoursOverrideByDate(content: PublishedSiteContent, date: string) {
  return content.hoursOverrides.find(override => override.date === date) ?? null;
}

export function getActiveNotices(content: PublishedSiteContent) {
  return content.notices.filter(notice => notice.active);
}

export function buildSiteContentSummary(content: PublishedSiteContent) {
  const houseCategories = content.menus.houseCategories
    .map(category => `${category.label} (${category.items.length})`)
    .join(" | ");
  const breweryCards = content.menus.brewery.items.map(card => `${card.title} (${card.abv})`).join(" | ");
  const notices = getActiveNotices(content).map(notice => `${notice.title}: ${notice.message}`).join(" | ");
  const overrides = content.hoursOverrides
    .filter(override => override.active)
    .map(override => `${override.date} ${override.openTime}-${override.closeTime}${override.label ? ` (${override.label})` : ""}`)
    .join(" | ");

  return {
    houseCategories: houseCategories || "Nenhuma categoria publicada",
    breweryCards: breweryCards || "Nenhum rótulo publicado",
    notices: notices || "Nenhum aviso ativo",
    hoursOverrides: overrides || "Nenhum horário especial ativo",
  };
}

export function buildMenuItemPreviewCard(content: PublishedSiteContent, categoryId: string, itemName: string) {
  const category = content.menus.houseCategories.find(entry => entry.id === categoryId);
  const item = category?.items.find(entry => normalizeMenuItemIdentifier(entry.id || entry.name) === normalizeMenuItemIdentifier(itemName)) ?? null;
  if (!category || !item) return null;

  return {
    categoryId: category.id,
    categoryLabel: category.label,
    item,
  };
}

export function getPublishedHouseCategory(content: PublishedSiteContent, categoryId: string) {
  return content.menus.houseCategories.find(category => category.id === categoryId) ?? null;
}

export function getPublishedBreweryCard(content: PublishedSiteContent, titleOrId: string) {
  const identifier = normalizeMenuItemIdentifier(titleOrId);
  return content.menus.brewery.items.find(card => normalizeMenuItemIdentifier(card.id || card.title) === identifier) ?? null;
}

export function upsertDraftMenuItem(
  current: SiteContentState,
  input: Parameters<typeof upsertHouseMenuItem>[1]
) {
  const draftBase = current.draft ?? clonePublishedSiteContent(current.published);
  return {
    published: current.published,
    draft: upsertHouseMenuItem(draftBase, input),
    hasDraft: true,
  } satisfies SiteContentState;
}

export function removeDraftMenuItem(
  current: SiteContentState,
  input: Parameters<typeof removeHouseMenuItem>[1]
) {
  const draftBase = current.draft ?? clonePublishedSiteContent(current.published);
  return {
    published: current.published,
    draft: removeHouseMenuItem(draftBase, input),
    hasDraft: true,
  } satisfies SiteContentState;
}

export function upsertDraftBreweryCard(
  current: SiteContentState,
  input: Parameters<typeof upsertBreweryMenuCard>[1]
) {
  const draftBase = current.draft ?? clonePublishedSiteContent(current.published);
  return {
    published: current.published,
    draft: upsertBreweryMenuCard(draftBase, input),
    hasDraft: true,
  } satisfies SiteContentState;
}

export function removeDraftBreweryCard(
  current: SiteContentState,
  input: Parameters<typeof removeBreweryMenuCard>[1]
) {
  const draftBase = current.draft ?? clonePublishedSiteContent(current.published);
  return {
    published: current.published,
    draft: removeBreweryMenuCard(draftBase, input),
    hasDraft: true,
  } satisfies SiteContentState;
}

export function upsertDraftNotice(current: SiteContentState, notice: SiteNotice) {
  const draftBase = current.draft ?? clonePublishedSiteContent(current.published);
  return {
    published: current.published,
    draft: upsertSiteNotice(draftBase, notice),
    hasDraft: true,
  } satisfies SiteContentState;
}

export function removeDraftNotice(current: SiteContentState, noticeId: string) {
  const draftBase = current.draft ?? clonePublishedSiteContent(current.published);
  return {
    published: current.published,
    draft: removeSiteNotice(draftBase, noticeId),
    hasDraft: true,
  } satisfies SiteContentState;
}

export function upsertDraftHoursOverride(current: SiteContentState, override: SiteHoursOverride) {
  const draftBase = current.draft ?? clonePublishedSiteContent(current.published);
  return {
    published: current.published,
    draft: upsertSiteHoursOverride(draftBase, override),
    hasDraft: true,
  } satisfies SiteContentState;
}

export function removeDraftHoursOverride(current: SiteContentState, overrideId: string) {
  const draftBase = current.draft ?? clonePublishedSiteContent(current.published);
  return {
    published: current.published,
    draft: removeSiteHoursOverride(draftBase, overrideId),
    hasDraft: true,
  } satisfies SiteContentState;
}
