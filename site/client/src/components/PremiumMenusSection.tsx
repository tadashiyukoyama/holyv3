import { useEffect, useMemo, useRef, useState } from "react";
import { realMenuCategories, type MenuItem } from "@/data/menu-real";
import { breweryBeerCollection } from "@/data/brewery-beer-menu";
import { scsPremiumCategories } from "@/data/scs-premium-menu";
import { useLanguage } from "@/contexts/LanguageContext";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import { getPublicSiteCopy } from "@/lib/publicSiteCopy";
import {
  normalizePublishedBreweryCollection,
  normalizePublishedHouseCategories,
} from "@/lib/publishedMenus";
import { translateMenuDescription } from "@/lib/menuTranslations";

type MenuMode = "house" | "brewery" | "scs";

type PremiumMenusSectionProps = {
  initialMode?: MenuMode;
  initialHouseCategory?: string;
  initialScsCategory?: string;
  showModeTabs?: boolean;
  visibleModes?: MenuMode[];
  modeLabels?: Partial<Record<MenuMode, { title: string; subtitle: string }>>;
};

const normalizeKey = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const houseImageLookup = new Map(
  realMenuCategories
    .flatMap((category) => category.items)
    .filter((item): item is MenuItem & { image: string } => Boolean(item.image))
    .map((item) => [normalizeKey(item.name), item.image] as const),
);

const resolveHouseImage = (name: string) => houseImageLookup.get(normalizeKey(name));

const scsImageLookup = new Map(
  scsPremiumCategories
    .flatMap((category) => category.items)
    .filter((item) => item.image)
    .map((item) => [normalizeKey(item.name), item.image] as const),
);

const resolveScsImage = (name: string) => scsImageLookup.get(normalizeKey(name));

const resolveScsCardImage = (item: { name: string; image?: string }) =>
  item.image || resolveScsImage(item.name) || resolveHouseImage(item.name);

const optionalImage = (value?: string | null) => value ?? undefined;

type MenuCardPresentation = {
  imageFit?: "cover" | "contain";
  imagePosition?: string;
  imageClassName?: string;
  titleBelow?: boolean;
};

const houseMenuCardPresentation = new Map<string, MenuCardPresentation>([
  [
    normalizeKey("Picolé de Cupim"),
    {
      imageFit: "cover",
      imagePosition: "center center",
      imageClassName: "rounded-[24px]",
    },
  ],
  [
    normalizeKey("Pastéis de Queijo Meia Cura"),
    {
      imageFit: "contain",
      imageClassName: "rounded-[24px] bg-[#071008] p-3",
      titleBelow: true,
    },
  ],
  [
    normalizeKey("Bolinho de Bacalhau"),
    {
      imageFit: "contain",
      imageClassName: "rounded-[24px] bg-[#071008] p-3",
      titleBelow: true,
    },
  ],
  [
    normalizeKey("Arancini Caprese"),
    {
      imageFit: "contain",
      imageClassName: "rounded-[24px] bg-[#071008] p-3",
    },
  ],
  [
    normalizeKey("Pastéis de Camarão"),
    {
      imagePosition: "right center",
    },
  ],
  [
    normalizeKey("Mr. Crispy"),
    {
      imagePosition: "center 35%",
    },
  ],
  [
    normalizeKey("Holy Bacon Cheddar"),
    {
      imagePosition: "center 42%",
    },
  ],
  [
    normalizeKey("Risoto de Queijo Brie com Parma"),
    {
      imagePosition: "center center",
    },
  ],
  [
    normalizeKey("Espaguete na Manteiga"),
    {
      imagePosition: "center 45%",
      titleBelow: true,
    },
  ],
  [
    normalizeKey("Salada Caesar"),
    {
      imagePosition: "center center",
    },
  ],
  [
    normalizeKey("Petit Gateau"),
    {
      imagePosition: "center center",
    },
  ],
  [
    normalizeKey("Brownie com Gelato"),
    {
      imagePosition: "center center",
    },
  ],
]);

const resolveHouseCardPresentation = (name: string) => houseMenuCardPresentation.get(normalizeKey(name));

function useReveal(threshold = 0.15) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(max-width: 1024px)").matches;
  });

  useEffect(() => {
    if (visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { threshold }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, visible };
}

function ModeButton({
  active,
  title,
  subtitle,
  onClick,
}: {
  active: boolean;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full min-w-0 flex-col items-center justify-center rounded-full px-2.5 py-1.5 text-center transition-all duration-300 sm:px-7 sm:py-3 ${
        active
          ? "border border-[#B08548]/45 bg-[#B08548] text-[#071008] shadow-[0_10px_30px_rgba(176,133,72,0.3)]"
          : "border border-[#B08548]/20 bg-white/5 text-white/72 hover:bg-white/8"
      }`}
    >
      <span className="text-[9px] font-semibold uppercase tracking-[0.3em] sm:text-[10px] sm:tracking-[0.34em]">{title}</span>
      <span
        className={`mt-1 hidden text-[9px] uppercase tracking-[0.28em] sm:block ${active ? "text-[#071008]/75" : "text-white/45"}`}
      >
        {subtitle}
      </span>
    </button>
  );
}

function MenuCard({
  image,
  title,
  desc,
  badge,
  featured = false,
  presentation,
}: {
  image?: string;
  title: string;
  desc?: string;
  badge?: string;
  featured?: boolean;
  presentation?: MenuCardPresentation;
  }) {
  const imageFit = presentation?.imageFit ?? "cover";
  const titleBelow = presentation?.titleBelow ?? false;
  const imageClassName = presentation?.imageClassName ?? "";
  const imagePosition = presentation?.imagePosition;

  if (!image) {
    return (
      <article
        className={`group relative overflow-hidden rounded-[28px] border border-[#B08548]/15 bg-white/5 shadow-[0_18px_50px_rgba(0,0,0,0.28)] transition-all duration-500 hover:border-[#B08548]/35 hover:bg-white/10 ${
          featured ? "min-h-[240px] sm:min-h-[520px]" : "min-h-[170px] sm:min-h-[260px]"
        }`}
      >
        <div
          className={`relative flex h-full flex-col justify-end overflow-hidden ${
            featured ? "min-h-[240px] sm:min-h-[520px]" : "min-h-[170px] sm:min-h-[260px]"
          }`}
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at top right, rgba(176,133,72,0.18), transparent 36%), linear-gradient(180deg, rgba(8,16,9,0.34) 0%, rgba(4,8,5,0.88) 100%)",
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.08]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(0deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 80px), repeating-linear-gradient(90deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 80px)",
            }}
          />
          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#B08548]/10 to-transparent" />
          <div className="relative p-4 sm:p-7">
            {badge ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#B08548]/25 bg-[#09120b]/72 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#D8BA72] backdrop-blur-sm">
                {badge}
              </div>
            ) : null}
            <h3 className={`mt-3 font-serif font-bold text-white ${featured ? "text-2xl sm:text-4xl" : "text-xl sm:text-3xl"}`}>
              {title}
            </h3>
            {desc ? (
              <p className={`mt-3 leading-relaxed text-white/70 ${featured ? "max-w-2xl text-xs sm:text-base" : "text-xs sm:text-sm"}`}>
                {desc}
              </p>
            ) : null}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`group relative overflow-hidden rounded-[28px] border border-[#B08548]/15 bg-white/5 shadow-[0_18px_50px_rgba(0,0,0,0.28)] transition-all duration-500 hover:border-[#B08548]/35 hover:bg-white/10 ${
        featured ? "aspect-[4/3] lg:aspect-[16/9] sm:min-h-[520px]" : "min-h-[220px] sm:min-h-[260px]"
      }`}
    >
      <div className={`relative ${featured ? "aspect-[4/3] lg:aspect-[16/9] sm:h-full" : "aspect-[4/3]"}`}>
        <img
          src={image}
          alt={title}
          loading="lazy"
          decoding="async"
          className={`h-full w-full transition-transform duration-700 group-hover:scale-[1.04] ${
            imageFit === "contain" ? "bg-[#071008] object-contain p-3" : "object-cover"
          } ${imageClassName}`}
          style={imagePosition ? { objectPosition: imagePosition } : undefined}
        />
        <div
          className="absolute inset-0"
          style={{
            background: featured
              ? "linear-gradient(180deg, rgba(4,8,5,0.05) 0%, rgba(4,8,5,0.22) 40%, rgba(4,8,5,0.92) 100%)"
              : "linear-gradient(180deg, rgba(4,8,5,0.02) 0%, rgba(4,8,5,0.08) 35%, rgba(4,8,5,0.9) 100%)",
          }}
        />
        {!titleBelow ? (
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-7">
            {badge ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#B08548]/25 bg-[#09120b]/72 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#D8BA72] backdrop-blur-sm">
                {badge}
              </div>
            ) : null}
            <h3 className={`mt-3 font-serif font-bold text-white ${featured ? "text-2xl sm:text-4xl" : "text-xl sm:text-3xl"}`}>
              {title}
            </h3>
            {featured && desc ? (
              <p className="mt-3 max-w-2xl text-xs leading-relaxed text-white/70 sm:text-base">{desc}</p>
            ) : null}
          </div>
        ) : null}
      </div>

      {titleBelow ? (
        <div className="border-t border-white/5 p-4 sm:p-7">
          {badge ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-[#B08548]/25 bg-[#09120b]/72 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#D8BA72] backdrop-blur-sm">
              {badge}
            </div>
          ) : null}
          <h3 className={`font-serif font-bold text-white ${featured ? "mt-3 text-2xl sm:text-4xl" : "mt-0 text-xl sm:text-3xl"}`}>
            {title}
          </h3>
          {desc ? <p className="mt-3 text-xs leading-relaxed text-white/60 sm:text-sm">{desc}</p> : null}
        </div>
      ) : !featured && desc ? (
        <div className="border-t border-white/5 p-4 sm:p-7">
          <p className="text-xs leading-relaxed text-white/60 sm:text-sm">{desc}</p>
        </div>
      ) : null}
    </article>
  );
}

export default function PremiumMenusSection({
  initialMode = "house",
  initialHouseCategory,
  initialScsCategory,
  showModeTabs = true,
  visibleModes,
  modeLabels,
}: PremiumMenusSectionProps = {}) {
  const { language } = useLanguage();
  const copy = getPublicSiteCopy(language);
  const { data: publicSnapshot } = usePublicSiteSnapshot();
  const { ref, visible } = useReveal();
  const modesToShow: MenuMode[] = visibleModes && visibleModes.length > 0 ? visibleModes : ["house", "brewery", "scs"];
  const defaultMode = modesToShow[0] ?? "house";
  const [activeMode, setActiveMode] = useState<MenuMode>(modesToShow.includes(initialMode) ? initialMode : defaultMode);
  const appUrl = publicSnapshot?.appUrl ?? publicSnapshot?.realtimeUrl ?? null;
  const publishedHouseCategories = useMemo(
    () =>
      normalizePublishedHouseCategories(
        publicSnapshot?.siteContent?.published?.menus.houseCategories ?? realMenuCategories,
        appUrl
      ),
    [appUrl, publicSnapshot?.siteContent?.published?.menus.houseCategories]
  );
  const publishedBrewery = useMemo(
    () =>
      normalizePublishedBreweryCollection(
        publicSnapshot?.siteContent?.published?.menus.brewery ?? breweryBeerCollection,
        appUrl
      ),
    [appUrl, publicSnapshot?.siteContent?.published?.menus.brewery]
  );
  const activeNotices = publicSnapshot?.siteContent?.published?.notices.filter((notice) => notice.active) ?? [];

  const [activeCategory, setActiveCategory] = useState(initialHouseCategory || publishedHouseCategories[0]?.id || "");
  const [activeScsCategory, setActiveScsCategory] = useState(initialScsCategory || scsPremiumCategories[0]?.id || "");
  const modeCopy = (mode: MenuMode) => ({
    ...copy.menus.modes[mode],
    ...modeLabels?.[mode],
  });

  useEffect(() => {
    if (!publishedHouseCategories.length) return;
    const currentCategoryExists = publishedHouseCategories.some((category) => category.id === activeCategory);
    if (!currentCategoryExists) {
      setActiveCategory(initialHouseCategory || publishedHouseCategories[0]?.id || "");
    }
  }, [activeCategory, initialHouseCategory, publishedHouseCategories]);

  const houseCurrent =
    publishedHouseCategories.find((category) => category.id === activeCategory) || publishedHouseCategories[0];
  const houseFeatured = houseCurrent?.items[0];
  const houseSpotlight = houseCurrent?.items.slice(1, 5) || [];
  const houseRest = houseCurrent?.items.slice(5) || [];

  const brewery = publishedBrewery;
  const brewerySpotlight = brewery.items.slice(1, 5);
  const breweryRest = brewery.items.slice(5);

  const scsCurrent =
    scsPremiumCategories.find((category) => category.id === activeScsCategory) || scsPremiumCategories[0];
  const scsFeatured = scsCurrent?.items[0];
  const scsSpotlight = scsCurrent?.items.slice(1, 5) || [];
  const scsRest = scsCurrent?.items.slice(5) || [];
  const scsFeaturedImage = scsFeatured ? resolveScsCardImage(scsFeatured) : undefined;
  const scsCategoryFallbackImage =
    scsCurrent?.items.map((candidate) => resolveScsCardImage(candidate)).find(Boolean) || scsFeaturedImage;

  return (
    <section
      id="menu"
      ref={ref}
      className="relative overflow-hidden py-4 scroll-mt-20 sm:scroll-mt-0 sm:py-32"
      style={{ background: "linear-gradient(180deg, #081009 0%, #050805 100%)" }}
    >
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 88px), repeating-linear-gradient(90deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 88px)",
        }}
      />
      <div className="absolute -top-28 left-0 h-72 w-72 rounded-full bg-[#B08548]/10 blur-3xl" />
      <div className="absolute right-0 top-1/3 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className={`hidden text-center transition-all duration-1000 md:block ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
          <p className="section-label mb-2 sm:mb-4">{copy.menus.kicker}</p>
          <h2 className="font-serif text-3xl font-bold text-white sm:text-6xl">
            {copy.menus.titleTop} <span className="italic gold-text-gradient">{copy.menus.titleAccent}</span>
          </h2>
          <div className="hw-divider mx-auto mt-4 w-32 sm:mt-6 sm:w-40" />
          <p className="mx-auto mt-4 max-w-3xl text-sm leading-relaxed text-white/60 sm:mt-6 sm:text-lg">
            <span className="sm:hidden">Cardápios oficiais com fotos reais. Role para ver os itens principais.</span>
            <span className="hidden sm:inline">{copy.menus.intro}</span>
          </p>
        </div>

        {showModeTabs && modesToShow.length > 1 ? (
          <div
            className={`mx-auto mt-6 hidden max-w-4xl gap-2 rounded-[28px] border border-[#B08548]/18 bg-white/4 p-2 transition-all duration-1000 delay-150 md:mt-12 md:grid md:rounded-full ${
              visible ? "opacity-100" : "opacity-0"
            }`}
            style={{ gridTemplateColumns: `repeat(${modesToShow.length}, minmax(0, 1fr))` }}
          >
            {modesToShow.map((mode) => {
              const label = modeCopy(mode);

              return (
                <ModeButton
                  key={mode}
                  active={activeMode === mode}
                  title={label.title}
                  subtitle={label.subtitle}
                  onClick={() => setActiveMode(mode)}
                />
              );
            })}
          </div>
        ) : null}

        {activeNotices.length ? (
          <div className="mx-auto mt-6 grid max-w-4xl gap-3 md:mt-10">
            {activeNotices.map((notice) => (
              <div
                key={notice.id}
                className="rounded-[24px] border border-[#B08548]/20 bg-[#09120b]/78 p-4 text-left shadow-[0_12px_32px_rgba(0,0,0,0.22)] backdrop-blur-sm"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[#D8BA72]">Aviso ativo</p>
                    <h3 className="mt-2 font-serif text-xl font-bold text-white">{notice.title}</h3>
                  </div>
                  <span className="rounded-full border border-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-white/65">
                    {notice.level}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-white/72">{notice.message}</p>
              </div>
            ))}
          </div>
        ) : null}

        <div className="space-y-3 pt-1 md:hidden">
          {activeMode === "house" ? (
            <>
              {showModeTabs && modesToShow.length > 1 ? (
                <div className="grid grid-cols-2 gap-2">
                  {modesToShow.map((mode) => {
                    const label = modeCopy(mode);

                    return (
                      <ModeButton
                        key={`mobile-${mode}`}
                        active={activeMode === mode}
                        title={label.title}
                        subtitle={label.subtitle}
                        onClick={() => setActiveMode(mode)}
                      />
                    );
                  })}
                </div>
              ) : null}

                <div className="flex gap-2 overflow-x-auto pb-3 pt-1 [-webkit-overflow-scrolling:touch]">
                  {publishedHouseCategories.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => setActiveCategory(category.id)}
                      className="shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] transition-all duration-300"
                      style={{
                        background: activeCategory === category.id ? "#B08548" : "rgba(255,255,255,0.04)",
                        color: activeCategory === category.id ? "#071008" : "rgba(255,255,255,0.78)",
                      border: `1px solid ${activeCategory === category.id ? "#B08548" : "rgba(176,133,72,0.22)"}`,
                    }}
                  >
                    {copy.menus.houseCategories[category.id] || category.label}
                    <span className="ml-2 opacity-60">({category.items.length})</span>
                  </button>
                ))}
              </div>

              {houseFeatured ? (
                <MenuCard
                  featured
                  image={optionalImage(houseFeatured.image)}
                  title={houseFeatured.name}
                  desc={translateMenuDescription(language, "house", houseFeatured.name, houseFeatured.desc)}
                  presentation={resolveHouseCardPresentation(houseFeatured.name)}
                />
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                {houseSpotlight.map((item) => (
                  <MenuCard
                    key={`mobile-house-${item.name}`}
                    image={optionalImage(item.image)}
                    title={item.name}
                    desc={translateMenuDescription(language, "house", item.name, item.desc)}
                    presentation={resolveHouseCardPresentation(item.name)}
                  />
                ))}
              </div>

              {houseRest.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {houseRest.map((item) => (
                    <MenuCard
                      key={`mobile-house-rest-${item.name}`}
                      image={optionalImage(item.image)}
                      title={item.name}
                      desc={translateMenuDescription(language, "house", item.name, item.desc)}
                      presentation={resolveHouseCardPresentation(item.name)}
                    />
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          {activeMode === "brewery" ? (
            <>
              {showModeTabs && modesToShow.length > 1 ? (
                <div className="grid grid-cols-2 gap-2">
                  {modesToShow.map((mode) => {
                    const label = modeCopy(mode);

                    return (
                      <ModeButton
                        key={`mobile-${mode}`}
                        active={activeMode === mode}
                        title={label.title}
                        subtitle={label.subtitle}
                        onClick={() => setActiveMode(mode)}
                      />
                    );
                  })}
                </div>
              ) : null}

              {brewery.items[0] ? (
                <MenuCard
                  featured
                  image={brewery.introImage}
                  title={copy.menus.breweryIntroTitle}
                  desc={copy.menus.breweryIntroDescription}
                />
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                {brewerySpotlight.map((beer) => (
                  <MenuCard
                    key={`mobile-brewery-${beer.title}`}
                    image={beer.image}
                    title={beer.title}
                    desc={translateMenuDescription(language, "brewery", beer.title, beer.description)}
                    badge={beer.abv}
                  />
                ))}
              </div>

              {breweryRest.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {breweryRest.map((beer) => (
                    <MenuCard
                      key={`mobile-brewery-rest-${beer.title}`}
                      image={beer.image}
                      title={beer.title}
                      desc={translateMenuDescription(language, "brewery", beer.title, beer.description)}
                      badge={beer.abv}
                    />
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          {activeMode === "scs" ? (
            <>
              {showModeTabs && modesToShow.length > 1 ? (
                <div className="grid grid-cols-2 gap-2">
                  {modesToShow.map((mode) => {
                    const label = modeCopy(mode);

                    return (
                      <ModeButton
                        key={`mobile-${mode}`}
                        active={activeMode === mode}
                        title={label.title}
                        subtitle={label.subtitle}
                        onClick={() => setActiveMode(mode)}
                      />
                    );
                  })}
                </div>
              ) : null}

                <div className="flex gap-2 overflow-x-auto pb-3 pt-1 [-webkit-overflow-scrolling:touch]">
                  {scsPremiumCategories.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => setActiveScsCategory(category.id)}
                      className="shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] transition-all duration-300"
                      style={{
                        background: activeScsCategory === category.id ? "#B08548" : "rgba(255,255,255,0.04)",
                        color: activeScsCategory === category.id ? "#071008" : "rgba(255,255,255,0.78)",
                      border: `1px solid ${activeScsCategory === category.id ? "#B08548" : "rgba(176,133,72,0.22)"}`,
                    }}
                  >
                    {copy.menus.scsCategories[category.id] || category.label}
                    <span className="ml-2 opacity-60">({category.items.length})</span>
                  </button>
                ))}
              </div>

              {scsFeatured ? (
                <MenuCard
                  featured
                  image={optionalImage(scsFeaturedImage)}
                  title={scsFeatured.name}
                  desc={translateMenuDescription(language, "scs", scsFeatured.name, scsFeatured.desc, scsCurrent.id)}
                />
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                  {scsSpotlight.map((item) => {
                    const image = resolveScsCardImage(item) || scsCategoryFallbackImage;

                    return (
                      <MenuCard
                        key={`mobile-scs-${item.name}`}
                        image={optionalImage(image)}
                        title={item.name}
                        desc={translateMenuDescription(language, "scs", item.name, item.desc, scsCurrent.id)}
                      />
                  );
                })}
              </div>

              {scsRest.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {scsRest.map((item) => {
                    const image = resolveScsCardImage(item) || scsCategoryFallbackImage;

                    return (
                      <MenuCard
                        key={`mobile-scs-rest-${item.name}`}
                        image={optionalImage(image)}
                        title={item.name}
                        desc={translateMenuDescription(language, "scs", item.name, item.desc, scsCurrent.id)}
                      />
                    );
                  })}
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <div className="hidden md:block">
        {activeMode === "house" ? (
          <div className="flex flex-col">
            <div
              className={`mt-6 flex gap-2 overflow-x-auto pb-2 [-webkit-overflow-scrolling:touch] sm:mt-12 sm:flex-wrap sm:justify-center sm:overflow-visible transition-all duration-1000 delay-200 ${
                visible ? "opacity-100" : "opacity-0"
              }`}
            >
              {publishedHouseCategories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setActiveCategory(category.id)}
                  className="shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] transition-all duration-300 sm:px-5 sm:text-xs sm:tracking-[0.26em]"
                  style={{
                    background: activeCategory === category.id ? "#B08548" : "rgba(255,255,255,0.04)",
                    color: activeCategory === category.id ? "#071008" : "rgba(255,255,255,0.78)",
                    border: `1px solid ${activeCategory === category.id ? "#B08548" : "rgba(176,133,72,0.22)"}`,
                  }}
                >
                  {copy.menus.houseCategories[category.id] || category.label}
                  <span className="ml-2 opacity-60">({category.items.length})</span>
                </button>
              ))}
            </div>

            <div className={`mt-8 grid gap-4 sm:mt-12 sm:gap-6 ${visible ? "opacity-100" : "opacity-0"}`}>
              {houseFeatured ? (
                <MenuCard
                  featured
                  image={optionalImage(houseFeatured.image)}
                  title={houseFeatured.name}
                  desc={translateMenuDescription(language, "house", houseFeatured.name, houseFeatured.desc)}
                  presentation={resolveHouseCardPresentation(houseFeatured.name)}
                />
              ) : null}
            </div>

            <div className={`mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3 sm:mt-6 ${visible ? "opacity-100" : "opacity-0"}`}>
              {houseSpotlight.map((item) => (
                <MenuCard
                  key={item.name}
                  image={optionalImage(item.image)}
                  title={item.name}
                  desc={translateMenuDescription(language, "house", item.name, item.desc)}
                  presentation={resolveHouseCardPresentation(item.name)}
                />
              ))}
              {houseRest.map((item) => (
                <MenuCard
                  key={item.name}
                  image={optionalImage(item.image)}
                  title={item.name}
                  desc={translateMenuDescription(language, "house", item.name, item.desc)}
                  presentation={resolveHouseCardPresentation(item.name)}
                />
              ))}
            </div>
          </div>
        ) : null}

        {activeMode === "brewery" ? (
          <>
            <div className={`mt-8 grid gap-4 sm:mt-12 sm:gap-6 ${visible ? "opacity-100" : "opacity-0"}`}>
              {brewery.items[0] ? (
                <MenuCard
                  featured
                  image={brewery.introImage}
                  title={copy.menus.breweryIntroTitle}
                  desc={copy.menus.breweryIntroDescription}
                />
              ) : null}
            </div>

            <div className={`mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3 sm:mt-6 ${visible ? "opacity-100" : "opacity-0"}`}>
              {brewerySpotlight.map((beer) => (
                <MenuCard
                  key={beer.title}
                  image={optionalImage(beer.image)}
                  title={beer.title}
                  desc={translateMenuDescription(language, "brewery", beer.title, beer.description)}
                  badge={beer.abv}
                />
              ))}
              {breweryRest.map((beer) => (
                <MenuCard
                  key={beer.title}
                  image={optionalImage(beer.image)}
                  title={beer.title}
                  desc={translateMenuDescription(language, "brewery", beer.title, beer.description)}
                  badge={beer.abv}
                />
              ))}
            </div>
          </>
        ) : null}

        {activeMode === "scs" ? (
          <>
            <div
              className={`mt-8 flex gap-2 overflow-x-auto pb-2 [-webkit-overflow-scrolling:touch] sm:mt-12 sm:flex-wrap sm:justify-center sm:overflow-visible transition-all duration-1000 delay-200 ${
                visible ? "opacity-100" : "opacity-0"
              }`}
            >
              {scsPremiumCategories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setActiveScsCategory(category.id)}
                  className="shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] transition-all duration-300 sm:px-5 sm:text-xs sm:tracking-[0.26em]"
                  style={{
                    background: activeScsCategory === category.id ? "#B08548" : "rgba(255,255,255,0.04)",
                    color: activeScsCategory === category.id ? "#071008" : "rgba(255,255,255,0.78)",
                    border: `1px solid ${activeScsCategory === category.id ? "#B08548" : "rgba(176,133,72,0.22)"}`,
                  }}
                >
                  {copy.menus.scsCategories[category.id] || category.label}
                  <span className="ml-2 opacity-60">({category.items.length})</span>
                </button>
                ))}
              </div>

            <div className={`mt-8 grid gap-4 sm:mt-12 sm:gap-6 ${visible ? "opacity-100" : "opacity-0"}`}>
              {scsFeatured ? (
                <MenuCard
                  featured
                  image={optionalImage(scsFeaturedImage)}
                  title={scsFeatured.name}
                  desc={translateMenuDescription(language, "scs", scsFeatured.name, scsFeatured.desc, scsCurrent.id)}
                />
              ) : null}
            </div>

            <div className={`mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3 sm:mt-6 ${visible ? "opacity-100" : "opacity-0"}`}>
                {scsSpotlight.map((item) => {
                  const image = resolveScsCardImage(item) || scsCategoryFallbackImage;

                  return (
                    <MenuCard
                      key={item.name}
                      image={optionalImage(image)}
                      title={item.name}
                      desc={translateMenuDescription(language, "scs", item.name, item.desc, scsCurrent.id)}
                    />
                );
              })}
                {scsRest.map((item) => {
                  const image = resolveScsCardImage(item) || scsCategoryFallbackImage;

                  return (
                    <MenuCard
                      key={item.name}
                      image={optionalImage(image)}
                      title={item.name}
                      desc={translateMenuDescription(language, "scs", item.name, item.desc, scsCurrent.id)}
                    />
                );
              })}
            </div>
          </>
        ) : null}
        </div>
      </div>
    </section>
  );
}
