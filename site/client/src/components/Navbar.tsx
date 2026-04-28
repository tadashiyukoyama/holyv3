import { useState, useEffect } from "react";
import { Facebook, Instagram, Languages, MessageCircleMore } from "lucide-react";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import { useLanguage } from "@/contexts/LanguageContext";
import { getPublicSiteCopy } from "@/lib/publicSiteCopy";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

const LOGO_URL =
  "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Logo-Holy-Water_0c736651.png";

export default function Navbar() {
  const { site, loginUrl } = usePublicSiteSnapshot();
  const { language, setLanguage } = useLanguage();
  const copy = getPublicSiteCopy(language);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("");

  const logoUrl = site?.logoUrl || LOGO_URL;
  const whatsappDisplay = site?.whatsapp.display || "(11) 91111-1197";
  const instagramUrl = site?.instagram?.url || "https://www.instagram.com/holywaterjundiai/";
  const facebookUrl = site?.facebook?.url || "https://www.facebook.com/cervejariaholywater";
  const hoursLabel = language === "en" ? copy.navbar.hoursFallback : site?.hours.label || copy.navbar.hoursFallback;
  const visibleHouses = site?.houses?.filter((house) => Boolean(house.address)) || [];
  const locationLabel =
    visibleHouses.length > 0
      ? visibleHouses.map((house) => house.shortLabel).join(" · ")
      : site?.location || copy.navbar.locationFallback;

  const navItems = [
    { id: "about", label: copy.navbar.links.about, href: "/#about", sectionId: "about" },
    { id: "menu", label: copy.navbar.links.menu, href: PUBLIC_SITE_PATHS.cardapioJundiai, sectionId: "menu" },
    { id: "brewery", label: copy.navbar.links.brewery, href: PUBLIC_SITE_PATHS.fabrica, sectionId: "brewery" },
    { id: "gallery", label: copy.navbar.links.gallery, href: "/#gallery", sectionId: "gallery" },
    { id: "events", label: copy.navbar.links.events, href: PUBLIC_SITE_PATHS.eventos, sectionId: "events" },
    { id: "reservation", label: copy.navbar.links.reservation, href: PUBLIC_SITE_PATHS.unidades, sectionId: "reservation" },
  ];

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 60);
      const sections = navItems.map((item) => document.getElementById(item.sectionId));
      const current = sections.findLast((section) => section && section.getBoundingClientRect().top <= 120);
      if (current) setActiveSection(current.id);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const navigateTo = (href: string) => {
    setMenuOpen(false);
    setTimeout(() => {
      window.location.assign(href);
    }, menuOpen ? 350 : 0);
  };

  const openChat = () => {
    setMenuOpen(false);
    setTimeout(() => {
      document.querySelector<HTMLButtonElement>("button.fixed.bottom-6.right-6")?.click();
    }, menuOpen ? 350 : 0);
  };

  return (
    <>
      <nav
        className="fixed top-0 left-0 right-0 z-50 transition-all duration-500"
        style={{
          background: scrolled ? "rgba(8,13,7,0.96)" : "rgba(8,13,7,0.78)",
          backdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(176,133,72,0.12)",
          boxShadow: scrolled ? "0 12px 30px rgba(0,0,0,0.26)" : "0 8px 24px rgba(0,0,0,0.14)",
          padding: scrolled ? "0.6rem 0" : "0.95rem 0",
        }}
      >
        <div className="mx-auto grid max-w-7xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 sm:px-8">
          <div className="relative z-30 flex min-w-0 items-center gap-3">
            <button onClick={() => navigateTo(PUBLIC_SITE_PATHS.home)} className="shrink-0">
              <img
                src={logoUrl}
                alt="Holy Water"
                className="h-16 w-auto drop-shadow-[0_0_18px_rgba(176,133,72,0.22)] sm:h-24"
              />
            </button>

            <button
              type="button"
              onClick={() => setLanguage(language === "pt" ? "en" : "pt")}
              className="relative z-30 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#B08548]/25 bg-black/15 px-3.5 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.2)] transition-all hover:border-[#B08548]/45 hover:bg-black/25"
              aria-label={language === "pt" ? "Switch site language to English" : "Mudar idioma do site para Português"}
              title={language === "pt" ? "English" : "Português"}
            >
              <Languages size={12} className="shrink-0 text-[#B08548]" />
              <span className="rounded-full bg-[#B08548] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#071008]">
                {language === "pt" ? "PT" : "EN"}
              </span>
            </button>
          </div>

          <div className="relative z-10 hidden justify-self-center items-center gap-7 lg:flex">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => navigateTo(item.href)}
                className="nav-link"
                style={{ color: activeSection === item.sectionId ? "#B08548" : undefined }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative z-20 flex items-center gap-3 shrink-0">
            <button onClick={() => navigateTo(PUBLIC_SITE_PATHS.unidades)} className="hidden sm:inline-flex btn-gold py-2.5 px-6 text-xs">
              {copy.navbar.reserveCta}
            </button>

            <a href={loginUrl || "/login"} className="hidden sm:inline-flex btn-outline-gold py-2.5 px-6 text-xs">
              {copy.navbar.loginCta}
            </a>

            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex flex-col justify-center gap-[5px] w-8 h-8 p-1"
              aria-label={menuOpen ? copy.navbar.closeMenuLabel : copy.navbar.openMenuLabel}
            >
              <span
                className="block h-px transition-all duration-400"
                style={{
                  background: "#B08548",
                  width: "100%",
                  transform: menuOpen ? "translateY(6px) rotate(45deg)" : "none",
                }}
              />
              <span
                className="block h-px transition-all duration-400"
                style={{
                  background: "#B08548",
                  width: menuOpen ? "100%" : "60%",
                  opacity: menuOpen ? 0 : 1,
                }}
              />
              <span
                className="block h-px transition-all duration-400"
                style={{
                  background: "#B08548",
                  width: "100%",
                  transform: menuOpen ? "translateY(-6px) rotate(-45deg)" : "none",
                }}
              />
            </button>
          </div>
        </div>
      </nav>

      <div
        className="fixed inset-0 z-40 flex flex-col items-center justify-center transition-all duration-500"
        style={{
          background: "rgba(6,11,5,0.98)",
          backdropFilter: "blur(24px)",
          opacity: menuOpen ? 1 : 0,
          visibility: menuOpen ? "visible" : "hidden",
          pointerEvents: menuOpen ? "all" : "none",
        }}
      >
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            className="absolute top-1/2 left-0 right-0 h-px"
            style={{ background: "linear-gradient(90deg,transparent,rgba(176,133,72,0.07),transparent)" }}
          />
          <div
            className="absolute left-1/2 top-0 bottom-0 w-px"
            style={{ background: "linear-gradient(180deg,transparent,rgba(176,133,72,0.07),transparent)" }}
          />
        </div>

        <div className="relative z-10 text-center px-6 w-full max-w-3xl">
          <img
            src={logoUrl}
            alt="Holy Water"
            className="mx-auto mb-10 h-20 w-auto opacity-75 drop-shadow-[0_0_18px_rgba(176,133,72,0.18)] sm:h-28"
          />

          <nav className="space-y-1 mb-14">
            {navItems.map((item, i) => (
              <button
                key={item.id}
                onClick={() => navigateTo(item.href)}
                className="block w-full text-center font-serif font-bold text-white hover:text-[#B08548] transition-all duration-300 group"
                style={{
                  fontSize: "clamp(2.2rem, 5.5vw, 4rem)",
                  lineHeight: 1.15,
                  opacity: menuOpen ? 1 : 0,
                  transform: menuOpen ? "none" : "translateY(24px)",
                  transition: `opacity 0.55s ease ${i * 0.07}s, transform 0.55s ease ${i * 0.07}s, color 0.3s`,
                }}
              >
                <span className="relative inline-block">
                  {item.label}
                  <span
                    className="absolute -bottom-1 left-0 w-0 h-px group-hover:w-full transition-all duration-500"
                    style={{ background: "#B08548" }}
                  />
                </span>
              </button>
            ))}
          </nav>

          <div
            className="flex flex-col sm:flex-row items-center justify-center gap-6 text-xs tracking-widest uppercase"
            style={{
              color: "rgba(240,235,224,0.25)",
              opacity: menuOpen ? 1 : 0,
              transition: "opacity 0.6s ease 0.5s",
            }}
          >
            <span>{locationLabel}</span>
              <span className="hidden sm:block" style={{ color: "#B08548" }}>
              &middot;
            </span>
            <span>{hoursLabel}</span>
              <span className="hidden sm:block" style={{ color: "#B08548" }}>
              &middot;
            </span>
            <button type="button" onClick={openChat} className="hover:text-[#B08548] transition-colors">
              {whatsappDisplay}
            </button>
          </div>

          <div
            className="mt-8 flex items-center justify-center gap-3"
            style={{ opacity: menuOpen ? 1 : 0, transition: "opacity 0.6s ease 0.55s" }}
          >
            <a
              href={instagramUrl}
              aria-label="Instagram"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#B08548]/25 bg-white/5 text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#071008]"
            >
              <Instagram size={16} />
            </a>
            <a
              href={facebookUrl}
              aria-label="Facebook"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#B08548]/25 bg-white/5 text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#071008]"
            >
              <Facebook size={16} />
            </a>
            <button
              type="button"
              onClick={openChat}
              aria-label="WhatsApp"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#B08548]/25 bg-white/5 text-[#B08548] transition-all duration-300 hover:bg-[#B08548] hover:text-[#071008]"
            >
              <MessageCircleMore size={16} />
            </button>
          </div>

          <div className="mt-6" style={{ opacity: menuOpen ? 1 : 0, transition: "opacity 0.6s ease 0.6s" }}>
            <a
              href={loginUrl || "/login"}
              className="text-xs tracking-widest uppercase transition-colors"
              style={{ color: "rgba(240,235,224,0.12)" }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "rgba(240,235,224,0.4)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(240,235,224,0.12)")}
            >
              {copy.navbar.loginCta}
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
