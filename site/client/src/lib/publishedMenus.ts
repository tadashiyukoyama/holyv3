const TELEGRAM_MENU_MEDIA_PREFIX = "/menu-real/telegram/";

export type PublishedHouseCategoryLike = {
  id: string;
  label: string;
  subtitle?: string | null;
  items: Array<{
    id?: string | null;
    name: string;
    desc: string;
    image?: string | null;
    sourceImage?: string | null;
  }>;
};

export type PublishedBreweryCollectionLike = {
  id: string;
  label: string;
  subtitle: string;
  introImage: string;
  introTitle: string;
  introDescription: string;
  items: Array<{
    id?: string | null;
    title: string;
    description: string;
    abv: string;
    image: string;
    productUrl?: string | null;
  }>;
};

export function resolvePublishedMenuImageUrl(image: string | null | undefined, appUrl: string | null | undefined) {
  if (!image) return undefined;
  if (/^(?:https?:)?\/\//i.test(image) || image.startsWith("data:")) return image;
  if (!image.startsWith(TELEGRAM_MENU_MEDIA_PREFIX)) return image;

  const baseUrl = appUrl?.trim();
  if (!baseUrl) return image;

  return new URL(image, baseUrl).toString();
}

export function normalizePublishedHouseCategories(categories: PublishedHouseCategoryLike[], appUrl: string | null | undefined) {
  return categories.map((category) => ({
    ...category,
    items: category.items.map((item) => ({
      ...item,
      image: resolvePublishedMenuImageUrl(item.image ?? null, appUrl) ?? null,
      sourceImage: resolvePublishedMenuImageUrl(item.sourceImage ?? item.image ?? null, appUrl) ?? null,
    })),
  }));
}

export function normalizePublishedBreweryCollection(collection: PublishedBreweryCollectionLike, appUrl: string | null | undefined) {
  return {
    ...collection,
    items: collection.items.map((item) => ({
      ...item,
      image: resolvePublishedMenuImageUrl(item.image, appUrl) ?? item.image,
    })),
  };
}
