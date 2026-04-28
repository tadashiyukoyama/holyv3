import { Facebook, Instagram, MapPin, Clock, MessageCircleMore, ArrowUpRight } from "lucide-react";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import { useLanguage } from "@/contexts/LanguageContext";
import { getPublicSiteCopy } from "@/lib/publicSiteCopy";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

const LOGO_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/logo-holy-water_33fb85f9.png";

const HOUSE_PHONE_FIXES = {
  jundiai: {
    digits: "11911111197",
    display: "(11) 91111-1197",
  },
  scs: {
    digits: "11914211434",
    display: "(11) 91421-1434",
  },
} as const;

function formatMultilineText(value: string | null | undefined, fallback: string) {
  const source = typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
  return source.replace(/\s*\u00B7\s*/g, "<br />");
}

function formatPhoneDisplay(phoneDigits: string | null | undefined) {
  const digits = typeof phoneDigits === "string" ? phoneDigits.replace(/\D+/g, "") : "";
  const local = digits.startsWith("55") ? digits.slice(2) : digits;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return local || digits;
}

function formatWhatsappUrl(phoneDigits: string | null | undefined) {
  const digits = typeof phoneDigits === "string" ? phoneDigits.replace(/\D+/g, "") : "";
  if (!digits) return null;
  return `https://api.whatsapp.com/send?phone=55${digits}`;
}

function buildGoogleMapsLink(address: string | null | undefined) {
  const source = typeof address === "string" ? address.trim() : "";
  if (!source) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(source)}`;
}

export default function FooterSection() {
  const { site, loginUrl } = usePublicSiteSnapshot();
  const { language } = useLanguage();
  const copy = getPublicSiteCopy(language);

  const location = site?.location || copy.reservation.locationFallback;
  const hours = language === "en" ? copy.reservation.hoursFallback : site?.hours.label || copy.reservation.hoursFallback;
  const whatsappDigits = site?.whatsapp.phoneDigits || "11911111197";
  const whatsappDisplay = formatPhoneDisplay(whatsappDigits);
  const whatsappUrl = formatWhatsappUrl(whatsappDigits) || "https://api.whatsapp.com/send?phone=5511911111197";
  const instagramUrl = site?.instagram?.url || "https://www.instagram.com/holywaterjundiai/";
  const instagramDisplay = `@${site?.instagram?.username || "holywaterjundiai"}`;
  const facebookUrl = site?.facebook?.url || "https://www.facebook.com/cervejariaholywater";
  const facebookDisplay = site?.facebook?.display || "Cervejaria Holy Water";
  const houseLocations =
    site?.houses
      ?.filter((house) => Boolean(house.address))
      .map((house) => {
        const fix = house.key === "jundiai" ? HOUSE_PHONE_FIXES.jundiai : house.key === "scs" ? HOUSE_PHONE_FIXES.scs : null;
        if (!fix) return house;

        return {
          ...house,
          whatsappDigits: fix.digits,
          phoneDisplay: fix.display,
          whatsappUrl: formatWhatsappUrl(fix.digits) || house.whatsappUrl,
        };
      }) || [];

  const navigateTo = (href: string) => {
    window.location.assign(href);
  };

  const openChat = () => {
    document.querySelector<HTMLButtonElement>("button.fixed.bottom-6.right-6")?.click();
  };

  const navItems = [
    { id: "about", label: copy.footer.links.about, href: "/#about" },
    { id: "menu", label: copy.footer.links.menu, href: PUBLIC_SITE_PATHS.cardapioJundiai },
    { id: "brewery", label: copy.footer.links.brewery, href: PUBLIC_SITE_PATHS.fabrica },
    { id: "beers", label: copy.footer.links.beers, href: `${PUBLIC_SITE_PATHS.fabrica}#beers` },
    { id: "events", label: copy.footer.links.events, href: PUBLIC_SITE_PATHS.eventos },
    { id: "reservation", label: copy.footer.links.reservation, href: PUBLIC_SITE_PATHS.unidades },
  ];

  return (
    <footer className="relative overflow-hidden bg-[#060f04] text-white">
      <div className="h-px bg-gradient-to-r from-transparent via-[#B08548] to-transparent" />

      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `repeating-linear-gradient(45deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 60px),
            repeating-linear-gradient(-45deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 60px)`,
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-3xl border border-[#B08548]/10 bg-white/[0.03] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] lg:col-span-5">
            <img src={site?.logoUrl || LOGO_URL} alt="Holy Water Cervejaria" className="mb-6 h-20 w-auto" />
            <p className="max-w-md text-sm leading-relaxed text-white/55">{copy.footer.description}</p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={instagramUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#B08548]/20 text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#0A2F02]"
              >
                <Instagram size={18} />
              </a>
              <a
                href={facebookUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#B08548]/20 text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#0A2F02]"
              >
                <Facebook size={18} />
              </a>
              <button
                type="button"
                onClick={openChat}
                aria-label="WhatsApp"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#B08548]/20 text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#0A2F02]"
              >
                <MessageCircleMore size={18} />
              </button>
            </div>
          </section>

          <section className="rounded-3xl border border-[#B08548]/10 bg-white/[0.03] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] lg:col-span-3">
            <h3 className="mb-5 font-serif text-lg font-bold tracking-wider text-[#B08548]">{copy.footer.navigation}</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.href)}
                  className="flex items-center justify-between rounded-2xl border border-white/8 bg-white/[0.02] px-4 py-3 text-left text-sm text-white/72 transition-all duration-300 hover:border-[#B08548]/30 hover:bg-[#B08548]/8 hover:text-[#F6D39A]"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="h-4 w-4 text-[#B08548]/70" />
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-[#B08548]/10 bg-white/[0.03] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] lg:col-span-4">
            <h3 className="mb-5 font-serif text-lg font-bold tracking-wider text-[#B08548]">{copy.footer.contact}</h3>

            <div className="space-y-4">
              <div className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B08548]" />
                <p
                  className="text-sm leading-relaxed text-white/55"
                  dangerouslySetInnerHTML={{
                    __html: formatMultilineText(location, copy.reservation.locationFallback),
                  }}
                />
              </div>
              <div className="flex gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#B08548]" />
                <p
                  className="text-sm leading-relaxed text-white/55"
                  dangerouslySetInnerHTML={{
                    __html: formatMultilineText(hours, copy.reservation.hoursFallback),
                  }}
                />
              </div>
              <div className="flex gap-3">
                <MessageCircleMore className="mt-0.5 h-4 w-4 shrink-0 text-[#B08548]" />
                <button type="button" onClick={openChat} className="text-sm text-[#B08548] transition-colors hover:text-[#c9a55a]">
                  {whatsappDisplay}
                </button>
              </div>
              <div className="flex gap-3">
                <Facebook className="mt-0.5 h-4 w-4 shrink-0 text-[#B08548]" />
                <a href={facebookUrl} target="_blank" rel="noreferrer" className="text-sm text-[#B08548] transition-colors hover:text-[#c9a55a]">
                  {facebookDisplay}
                </a>
              </div>
              <div className="flex gap-3">
                <Instagram className="mt-0.5 h-4 w-4 shrink-0 text-[#B08548]" />
                <a href={instagramUrl} target="_blank" rel="noreferrer" className="text-sm text-[#B08548] transition-colors hover:text-[#c9a55a]">
                  {instagramDisplay}
                </a>
              </div>
            </div>

          </section>
        </div>

        {houseLocations.length > 0 ? (
          <section className="mt-6 rounded-3xl border border-[#B08548]/10 bg-white/[0.03] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)]">
            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h4 className="font-serif text-base font-bold tracking-wider text-[#B08548]">
                  {language === "en" ? "Units" : "Unidades"}
                </h4>
                <p className="mt-1 text-sm text-white/40">
                  {language === "en"
                    ? "Quick access to the houses, opening hours and maps."
                    : "Acesso rápido às casas, horários e mapas."}
                </p>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              {houseLocations.map((house) => {
                const houseCapacity =
                  typeof house.maxPartySize === "number"
                    ? house.maxPartySize
                    : house.key === "scs"
                      ? 80
                      : house.key === "jundiai"
                        ? 200
                        : null;

                return (
                  <div key={house.key} className="rounded-2xl border border-[#B08548]/12 bg-black/15 p-5">
                    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-serif text-lg font-bold text-white">{house.shortLabel}</p>
                          {typeof houseCapacity === "number" ? (
                            <span className="rounded-full border border-[#B08548]/25 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#D8BA72]">
                              Max {houseCapacity}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-white/60">{house.address}</p>
                        <p className="mt-2 text-xs tracking-wider uppercase text-white/35">{house.hoursLabel}</p>
                        <a
                          href={house.whatsappUrl || formatWhatsappUrl(house.whatsappDigits) || "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-flex text-sm font-medium text-[#B08548] transition-colors hover:text-[#c9a55a]"
                        >
                          {house.phoneDisplay || formatPhoneDisplay(house.whatsappDigits)}
                        </a>
                      </div>

                      <a
                        href={house.googleMapsUrl || buildGoogleMapsLink(house.address) || "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#B08548]/25 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#0A2F02]"
                      >
                        {language === "en" ? "Open map" : "Ver mapa"}
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        <div className="my-8 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

        <div className="flex flex-col gap-3 text-center md:flex-row md:items-center md:justify-between md:text-left">
          <p className="text-xs tracking-wider text-white/32">
            © {new Date().getFullYear()} Holy Water Cervejaria Artesanal. {copy.footer.copyright}
          </p>
          <p className="text-xs text-white/20">{copy.footer.units}</p>
          <a href={loginUrl || "/login"} className="text-xs text-white/20 transition-colors hover:text-white/40">
            {copy.footer.login}
          </a>
        </div>
      </div>
    </footer>
  );
}
