export type SiteMenuItem = {
  id?: string | null;
  name: string;
  desc: string;
  image?: string | null;
  sourceImage?: string | null;
};

export type SiteMenuCategory = {
  id: string;
  label: string;
  subtitle?: string | null;
  items: SiteMenuItem[];
};

export type BreweryMenuCard = {
  id?: string | null;
  title: string;
  description: string;
  abv: string;
  image: string;
  productUrl?: string | null;
};

export type BreweryMenuCollection = {
  id: string;
  label: string;
  subtitle: string;
  introImage: string;
  introTitle: string;
  introDescription: string;
  items: BreweryMenuCard[];
};

export type SiteNotice = {
  id: string;
  title: string;
  message: string;
  level: "info" | "success" | "warning" | "danger";
  active: boolean;
};

export type SiteHoursOverride = {
  id: string;
  date: string;
  openTime: string;
  closeTime: string;
  closed?: boolean;
  label?: string | null;
  notes?: string | null;
  active: boolean;
};

export type PublishedSiteContent = {
  menus: {
    houseCategories: SiteMenuCategory[];
    brewery: BreweryMenuCollection;
  };
  notices: SiteNotice[];
  hoursOverrides: SiteHoursOverride[];
  updatedAt: string;
  updatedBy?: string | null;
  source?: "static" | "telegram" | "manual";
};

export type SiteContentState = {
  published: PublishedSiteContent;
  draft: PublishedSiteContent | null;
  hasDraft: boolean;
};
