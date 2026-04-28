import { useEffect, useRef, useState } from "react";
import { breweryBeerCollection, type BreweryBeerCard } from "@/data/brewery-beer-menu";
import { digitalMenuPacks, type DigitalMenuSection } from "@/data/digital-menus";

type MenuMode = "brewery" | "scs";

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
  onClick,
}: {
  active: boolean;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full min-w-0 flex-col items-center justify-center rounded-full px-5 py-3 text-center transition-all duration-300 sm:px-7 ${
        active
          ? "border border-[#B08548]/45 bg-[#B08548] text-[#071008] shadow-[0_10px_30px_rgba(176,133,72,0.3)]"
          : "border border-[#B08548]/20 bg-white/5 text-white/72 hover:bg-white/8"
      }`}
    >
      <span className="text-[10px] font-semibold uppercase tracking-[0.34em]">{title}</span>
    </button>
  );
}

function MetricCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[26px] border border-white/10 bg-white/5 p-5 shadow-[0_18px_40px_rgba(0,0,0,0.2)]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#D8BA72]">{label}</p>
      <div className="mt-4 font-serif text-4xl font-bold text-white">{value}</div>
    </div>
  );
}

function BeerCard({ beer }: { beer: BreweryBeerCard }) {
  return (
    <article className="group overflow-hidden rounded-[28px] border border-[#B08548]/15 bg-white/5 shadow-[0_18px_50px_rgba(0,0,0,0.28)] transition-all duration-500 hover:border-[#B08548]/35 hover:bg-white/8">
      <div className="relative aspect-[4/5] overflow-hidden">
        <img
          src={beer.image}
          alt={beer.title}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4,8,5,0.02) 0%, rgba(4,8,5,0.16) 40%, rgba(4,8,5,0.94) 100%)",
          }}
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
          <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-white/78 backdrop-blur-sm">
            {beer.abv}
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 p-5">
          <h3 className="font-serif text-2xl font-bold leading-tight text-white sm:text-[1.65rem]">
            {beer.title}
          </h3>
        </div>
      </div>
    </article>
  );
}

function SectionCard({
  section,
  featured = false,
}: {
  section: DigitalMenuSection;
  featured?: boolean;
}) {
  const preview = section.images.slice(0, featured ? 2 : 1);

  return (
    <article className="group overflow-hidden rounded-[28px] border border-[#B08548]/15 bg-white/5 shadow-[0_18px_50px_rgba(0,0,0,0.28)] transition-all duration-500 hover:border-[#B08548]/35 hover:bg-white/8">
      <div className={featured ? "grid min-h-[260px] sm:min-h-[340px] grid-cols-2" : "relative aspect-[4/3]"}>
        {preview.map((image, index) => (
          <img
            key={`${section.title}-${index}`}
            src={image}
            alt={section.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
        ))}

        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: featured
              ? "linear-gradient(180deg, rgba(4,8,5,0.02) 0%, rgba(4,8,5,0.12) 40%, rgba(4,8,5,0.92) 100%)"
              : "linear-gradient(180deg, rgba(4,8,5,0.02) 0%, rgba(4,8,5,0.08) 35%, rgba(4,8,5,0.9) 100%)",
          }}
        />
        <div className="absolute inset-x-0 bottom-0 p-5">
          <div className="inline-flex rounded-full border border-[#B08548]/20 bg-[#09120b]/74 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#E7CC90] backdrop-blur-sm">
            {section.images.length} página{section.images.length > 1 ? "s" : ""}
          </div>
          <h3 className="mt-4 font-serif text-2xl font-bold text-white sm:text-3xl">{section.title}</h3>
        </div>
      </div>
    </article>
  );
}

export default function DigitalMenusSection() {
  const { ref, visible } = useReveal();
  const [activeMode, setActiveMode] = useState<MenuMode>("brewery");
  const scsPack = digitalMenuPacks.find((pack) => pack.id === "scs") || digitalMenuPacks[0];

  const brewery = breweryBeerCollection;
  const breweryHeroBeers = brewery.items.slice(1, 3);
  const scsHero = scsPack.sections[0];
  const scsStats = [
    { label: "Seções", value: String(scsPack.sections.length) },
    { label: "Carta", value: "Completa" },
    { label: "Navegação", value: "Rápida" },
  ];

  const breweryStats = [
    { label: "Rótulos", value: "15" },
    { label: "Estilo", value: "Artesanal" },
    { label: "Seleção", value: "Premium" },
  ];

  return (
    <section
      id="menus-digitais"
      ref={ref}
      className="relative overflow-hidden py-20 sm:py-32"
      style={{ background: "linear-gradient(180deg, #060905 0%, #040604 100%)" }}
    >
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 88px), repeating-linear-gradient(90deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 88px)",
        }}
      />
      <div className="absolute -top-28 left-0 h-72 w-72 rounded-full bg-[#B08548]/10 blur-3xl" />
      <div className="absolute right-0 top-1/4 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className={`text-center transition-all duration-1000 ${
            visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <p className="section-label mb-4">Cardápios da casa</p>
          <h2 className="font-serif text-5xl font-bold text-white sm:text-6xl">
            Cervejas <span className="italic gold-text-gradient">e menus</span>
          </h2>
          <div className="hw-divider mx-auto mt-6 w-40" />
          <p className="mx-auto mt-6 max-w-3xl text-base leading-relaxed text-white/60 sm:text-lg">
            Uma vitrine visual com fotos reais e leitura limpa dos cardápios oficiais da casa.
          </p>
        </div>

        <div
          className={`mx-auto mt-12 flex max-w-2xl flex-col gap-2 rounded-[28px] border border-[#B08548]/18 bg-white/4 p-2 transition-all duration-1000 delay-150 sm:grid sm:grid-cols-2 sm:rounded-full ${
            visible ? "opacity-100" : "opacity-0"
          }`}
        >
          <ModeButton
            active={activeMode === "brewery"}
            title="Cervejaria Holy Water"
            onClick={() => setActiveMode("brewery")}
          />
          <ModeButton
            active={activeMode === "scs"}
            title="São Caetano do Sul"
            onClick={() => setActiveMode("scs")}
          />
        </div>

        {activeMode === "brewery" ? (
          <>
            <div
              className={`mt-12 grid gap-6 xl:grid-cols-[1.08fr_.92fr] ${
                visible ? "opacity-100" : "opacity-0"
              }`}
            >
              <article className="overflow-hidden rounded-[32px] border border-[#B08548]/20 bg-white/5 shadow-[0_20px_60px_rgba(0,0,0,0.3)]">
                <div className="grid gap-3 p-4 sm:p-5 lg:min-h-[560px] lg:grid-cols-[1.18fr_.82fr]">
                  <div className="relative overflow-hidden rounded-[28px] min-h-[360px] lg:min-h-0">
                    <img
                      src={brewery.introImage}
                      alt={brewery.introTitle}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                    />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(180deg, rgba(4,8,5,0.06) 0%, rgba(4,8,5,0.18) 42%, rgba(4,8,5,0.96) 100%)",
                      }}
                    />
                    <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                      <div className="inline-flex items-center gap-2 rounded-full border border-[#B08548]/25 bg-[#09120b]/74 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#E7CC90] backdrop-blur-sm">
                        Cervejaria Holy Water
                      </div>
                      <h3 className="mt-4 font-serif text-3xl font-bold text-white sm:text-4xl">
                        {brewery.introTitle}
                      </h3>
                    </div>
                  </div>

                  <div className="grid gap-3">
                    <div className="rounded-[28px] border border-white/10 bg-white/5 p-6 shadow-[0_18px_40px_rgba(0,0,0,0.2)]">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[#D8BA72]">
                        {brewery.label}
                      </p>
                      <h4 className="mt-4 font-serif text-3xl font-bold text-white">15 rótulos artesanais</h4>
                      <div className="mt-6 grid gap-3">
                        {breweryStats.map((metric) => (
                          <MetricCard key={metric.label} {...metric} />
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                      {breweryHeroBeers.map((beer) => (
                        <div
                          key={beer.title}
                          className="relative overflow-hidden rounded-[26px] border border-[#B08548]/15 bg-white/5 shadow-[0_18px_40px_rgba(0,0,0,0.2)]"
                        >
                          <div className="relative aspect-[4/3]">
                            <img
                              src={beer.image}
                              alt={beer.title}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                            />
                            <div
                              className="pointer-events-none absolute inset-0"
                              style={{
                                background:
                                  "linear-gradient(180deg, rgba(4,8,5,0.02) 0%, rgba(4,8,5,0.14) 42%, rgba(4,8,5,0.92) 100%)",
                              }}
                            />
                            <div className="absolute inset-x-0 bottom-0 p-4">
                              <span className="inline-flex rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-white/75 backdrop-blur-sm">
                                {beer.abv}
                              </span>
                              <h4 className="mt-3 font-serif text-2xl font-bold text-white">{beer.title}</h4>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            </div>

            <div
              className={`mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${
                visible ? "opacity-100" : "opacity-0"
              }`}
            >
              {brewery.items.map((beer) => (
                <BeerCard key={beer.title} beer={beer} />
              ))}
            </div>
          </>
        ) : (
          <>
            <div
              className={`mt-12 grid gap-6 xl:grid-cols-[1.05fr_.95fr] ${
                visible ? "opacity-100" : "opacity-0"
              }`}
            >
              {scsHero ? (
                <article className="overflow-hidden rounded-[32px] border border-[#B08548]/20 bg-white/5 shadow-[0_20px_60px_rgba(0,0,0,0.3)]">
                  <div className="grid gap-3 p-4 sm:p-5 lg:min-h-[560px] lg:grid-cols-[1.08fr_.92fr]">
                    <div className="relative overflow-hidden rounded-[28px] min-h-[360px] lg:min-h-0">
                      {scsHero.images.length > 1 ? (
                        <div className="grid h-full grid-cols-2">
                          {scsHero.images.slice(0, 2).map((image, index) => (
                            <img
                              key={`${scsHero.title}-${index}`}
                              src={image}
                              alt={scsHero.title}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                            />
                          ))}
                        </div>
                      ) : (
                        <img
                          src={scsHero.images[0]}
                          alt={scsHero.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                        />
                      )}
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(4,8,5,0.06) 0%, rgba(4,8,5,0.18) 42%, rgba(4,8,5,0.96) 100%)",
                        }}
                      />
                      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                        <div className="inline-flex items-center gap-2 rounded-full border border-[#B08548]/25 bg-[#09120b]/74 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-[#E7CC90] backdrop-blur-sm">
                          São Caetano do Sul
                        </div>
                        <h3 className="mt-4 font-serif text-3xl font-bold text-white sm:text-4xl">
                          {scsPack.label}
                        </h3>
                      </div>
                    </div>

                    <div className="grid gap-3">
                      <div className="rounded-[28px] border border-white/10 bg-white/5 p-6 shadow-[0_18px_40px_rgba(0,0,0,0.2)]">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[#D8BA72]">
                          São Caetano do Sul
                        </p>
                        <h4 className="mt-4 font-serif text-3xl font-bold text-white">Carta oficial</h4>
                        <div className="mt-6 grid gap-3">
                          {scsStats.map((metric) => (
                            <MetricCard key={metric.label} {...metric} />
                          ))}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                        {scsPack.sections.slice(1, 3).map((section) => (
                          <SectionCard key={section.title} section={section} />
                        ))}
                      </div>
                    </div>
                  </div>
                </article>
              ) : null}
            </div>

            <div
              className={`mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3 ${
                visible ? "opacity-100" : "opacity-0"
              }`}
            >
              {scsPack.sections.slice(1).map((section) => (
                <SectionCard key={section.title} section={section} />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
