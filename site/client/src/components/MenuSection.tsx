import { useEffect, useMemo, useRef, useState } from "react";
import { realMenuCategories } from "@/data/menu-real";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import { normalizePublishedHouseCategories } from "@/lib/publishedMenus";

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

function MenuImageCard({
  image,
  title,
  desc,
  featured = false,
}: {
  image?: string;
  title: string;
  desc: string;
  featured?: boolean;
}) {
  if (!image) {
    return (
      <article
        className={`group relative overflow-hidden rounded-[28px] border border-[#B08548]/15 bg-white/5 shadow-[0_18px_50px_rgba(0,0,0,0.28)] transition-all duration-500 hover:border-[#B08548]/45 hover:bg-white/10 ${
          featured ? "min-h-[360px] sm:min-h-[520px]" : "min-h-[220px] sm:min-h-[260px]"
        }`}
      >
        <div
          className={`relative flex h-full flex-col justify-end overflow-hidden ${
            featured ? "min-h-[360px] sm:min-h-[520px]" : "min-h-[220px] sm:min-h-[260px]"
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
          <div className="relative p-6 sm:p-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#B08548]/25 bg-[#09120b]/72 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#D8BA72] backdrop-blur-sm">
              Sem foto
            </div>
            <h3 className={`mt-4 font-serif font-bold text-white ${featured ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl"}`}>
              {title}
            </h3>
            {featured ? <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">{desc}</p> : null}
          </div>
        </div>

        {!featured ? (
          <div className="border-t border-white/5 p-6 sm:p-7">
            <p className="text-sm leading-relaxed text-white/60">{desc}</p>
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <article
      className={`group relative overflow-hidden rounded-[28px] border border-[#B08548]/15 bg-white/5 shadow-[0_18px_50px_rgba(0,0,0,0.28)] transition-all duration-500 hover:border-[#B08548]/45 hover:bg-white/10 ${
        featured ? "min-h-[360px] sm:min-h-[520px]" : "min-h-[220px] sm:min-h-[260px]"
      }`}
    >
      <div className={`relative ${featured ? "h-full" : "aspect-[4/3]"}`}>
        <img
          src={image}
          alt={title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />
        <div
          className="absolute inset-0"
          style={{
            background: featured
              ? "linear-gradient(180deg, rgba(4,8,5,0.05) 0%, rgba(4,8,5,0.2) 40%, rgba(4,8,5,0.92) 100%)"
              : "linear-gradient(180deg, rgba(4,8,5,0.02) 0%, rgba(4,8,5,0.08) 35%, rgba(4,8,5,0.9) 100%)",
          }}
        />
        <div className="absolute left-0 right-0 bottom-0 p-6 sm:p-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#B08548]/25 bg-[#09120b]/72 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#D8BA72] backdrop-blur-sm">
            Foto oficial
          </div>
          <h3 className="mt-4 font-serif text-2xl font-bold text-white sm:text-3xl">{title}</h3>
        </div>
      </div>

      <div className="border-t border-white/5 p-6 sm:p-7">
        <p className="text-sm leading-relaxed text-white/60">{desc}</p>
      </div>
    </article>
  );
}

export default function MenuSection() {
  const { ref, visible } = useReveal();
  const { site, data: publicSnapshot } = usePublicSiteSnapshot();
  const appUrl = publicSnapshot?.appUrl ?? publicSnapshot?.realtimeUrl ?? null;
  const publishedHouseCategories = useMemo(
    () =>
      normalizePublishedHouseCategories(
        publicSnapshot?.siteContent?.published?.menus.houseCategories ?? realMenuCategories,
        appUrl
      ),
    [appUrl, publicSnapshot?.siteContent?.published?.menus.houseCategories]
  );
  const [activeCategory, setActiveCategory] = useState(publishedHouseCategories[0]?.id || "");

  const current =
    publishedHouseCategories.find((category) => category.id === activeCategory) || publishedHouseCategories[0];

  const featured = current?.items[0];
  const spotlight = current?.items.slice(1, 5) || [];
  const rest = current?.items.slice(5) || [];
  const whatsappUrl = site?.whatsapp.url || "https://api.whatsapp.com/send?phone=5511911111197";

  useEffect(() => {
    if (!publishedHouseCategories.length) return;
    const currentCategoryExists = publishedHouseCategories.some((category) => category.id === activeCategory);
    if (!currentCategoryExists) {
      setActiveCategory(publishedHouseCategories[0]?.id || "");
    }
  }, [activeCategory, publishedHouseCategories]);

  return (
    <section
      id="menu"
      ref={ref}
      className="relative overflow-hidden py-28 sm:py-32"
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
        <div
          className={`text-center transition-all duration-1000 ${
            visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
          }`}
        >
          <p className="section-label mb-4">Acervo oficial</p>
          <h2 className="font-serif text-5xl font-bold text-white sm:text-6xl">
            Gastronomia <span className="italic gold-text-gradient">Holy Water</span>
          </h2>
          <div className="hw-divider mx-auto mt-6 w-40" />
          <p className="mx-auto mt-6 max-w-3xl text-base leading-relaxed text-white/60 sm:text-lg">
            Fotos e descrições extraídas do cardápio original da Holy Water, com uma apresentação mais limpa, elegante e compatível com o site novo.
          </p>
        </div>

        <div
          className={`mt-12 flex gap-2 overflow-x-auto pb-2 [-webkit-overflow-scrolling:touch] sm:flex-wrap sm:justify-center sm:overflow-visible transition-all duration-1000 delay-150 ${
            visible ? "opacity-100" : "opacity-0"
          }`}
        >
          {publishedHouseCategories.map((category) => (
            <button
              key={category.id}
              onClick={() => setActiveCategory(category.id)}
              className="shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.26em] transition-all duration-300 sm:px-5"
              style={{
                background: activeCategory === category.id ? "#B08548" : "rgba(255,255,255,0.04)",
                color: activeCategory === category.id ? "#071008" : "rgba(255,255,255,0.78)",
                border: `1px solid ${activeCategory === category.id ? "#B08548" : "rgba(176,133,72,0.22)"}`,
              }}
            >
              {category.label}
              <span className="ml-2 opacity-60">({category.items.length})</span>
            </button>
          ))}
        </div>

        <div
          className={`mt-12 grid gap-6 lg:grid-cols-[1.08fr_.92fr] ${visible ? "opacity-100" : "opacity-0"}`}
        >
          {featured ? (
            <article className="relative overflow-hidden rounded-[32px] border border-[#B08548]/20 bg-white/5 shadow-[0_20px_60px_rgba(0,0,0,0.3)]">
              <div className="relative min-h-[540px]">
                <img
                  src={featured.image ?? undefined}
                  alt={featured.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(4,8,5,0.02) 0%, rgba(4,8,5,0.18) 40%, rgba(4,8,5,0.92) 100%)",
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 p-7 sm:p-10">
                  <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#B08548]/25 bg-[#09120b]/72 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#E7CC90] backdrop-blur-sm">
                    Destaque da categoria
                  </div>
                  <h3 className="font-serif text-3xl font-bold text-white sm:text-4xl">{current.label}</h3>
                  <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">{featured.desc}</p>
                  <div className="mt-6 flex flex-wrap gap-3 text-[10px] font-semibold uppercase tracking-[0.26em] text-white/60">
                    <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2">
                      {current.items.length} itens
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2">
                      Fotos reais do acervo
                    </span>
                  </div>
                </div>
              </div>
            </article>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            {spotlight.map((item) => (
              <MenuImageCard
                key={item.name}
                image={item.image ?? undefined}
                title={item.name}
                desc={item.desc}
              />
            ))}
          </div>
        </div>

        {rest.length > 0 ? (
          <div
            className={`mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3 ${visible ? "opacity-100" : "opacity-0"}`}
          >
            {rest.map((item) => (
              <MenuImageCard
                key={item.name}
                image={item.image ?? undefined}
                title={item.name}
                desc={item.desc}
              />
            ))}
          </div>
        ) : null}

        <div
          className={`mt-14 flex flex-col items-center justify-between gap-4 rounded-[28px] border border-[#B08548]/15 bg-white/5 px-6 py-6 text-center shadow-[0_16px_44px_rgba(0,0,0,0.24)] sm:px-8 lg:flex-row lg:text-left ${
            visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
          }`}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-[#D8BA72]">Carta oficial</p>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/60">
              O cardápio foi reconstruído com dados e fotos reais do site antigo, mantendo a identidade da casa e evitando cardápio fictício.
            </p>
          </div>

          <a
            href={`${whatsappUrl}&text=${encodeURIComponent("Olá! Gostaria de ver o cardápio completo.")}`}
            className="inline-flex items-center justify-center rounded-full border border-[#B08548]/35 bg-[#B08548] px-6 py-3 text-xs font-semibold uppercase tracking-[0.28em] text-[#071008] transition-all duration-300 hover:bg-[#c9a55a]"
          >
            Ver no WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
