import { useState, useEffect, useRef } from "react";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import Navbar from "@/components/Navbar";
import ChatWidget from "@/components/ChatWidget";
import FooterSection from "@/components/FooterSection";
import SharedReservationSection from "@/components/ReservationSection";
import SiteSeo from "@/components/SiteSeo";
import { useLanguage } from "@/contexts/LanguageContext";
import { getPublicSiteCopy } from "@/lib/publicSiteCopy";

// CDN Photo URLs
const PHOTOS = {
  hero1: "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Cervejaria-e-Fabrica-25_198e3e8d.jpg",
  hero2: "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Cervejaria-e-Fabrica-20_50f1fa63.jpg",
  hero3: "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Cervejaria-e-Fabrica-24_75eb40f4.jpg",
  ambient1: "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Cervejaria-e-Fabrica-6_db7b25e2.jpg",
  ambient2: "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Cervejaria-e-Fabrica-3_b0a27149.jpg",
  ambient3: "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Cervejaria-e-Fabrica-26_0e143fef.jpg",
  brewery: "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Cervejaria-e-Fabrica-28-e1721785332193_036d45f2.jpg",
};

const LOGO = "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Logo-Holy-Water_0c736651.png";

function useInView(threshold = 0.15) {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(max-width: 1024px)").matches;
  });

  useEffect(() => {
    if (inView) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setInView(true);
      },
      { threshold }
    );

    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [threshold]);

  return { ref, inView };
}

function HeroSection() {
  const { language } = useLanguage();
  const copy = getPublicSiteCopy(language);
  const [slide, setSlide] = useState(0);
  const slides = [PHOTOS.hero1, PHOTOS.hero2, PHOTOS.hero3];

  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, []);

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <section className="relative min-h-[100svh] overflow-hidden md:min-h-[700px]">
      {slides.map((src, i) => (
        <div
          key={src}
          className="absolute inset-0 transition-opacity duration-1500"
          style={{ opacity: i === slide ? 1 : 0, transitionDuration: "1.5s" }}
        >
          <img src={src} alt="" className="w-full h-full object-cover" />
        </div>
      ))}

      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, rgba(8,13,7,0.4) 0%, rgba(8,13,7,0.15) 35%, rgba(8,13,7,0.55) 70%, rgba(8,13,7,1) 100%)",
        }}
      />

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
        <img
          src={LOGO}
          alt="Holy Water"
          className="h-28 md:h-36 w-auto mb-8 opacity-0 animate-fade-in"
          style={{ animationDelay: "0.3s", animationFillMode: "forwards" }}
        />

        <p
          className="section-label mb-5 opacity-0 animate-fade-in"
          style={{ animationDelay: "0.6s", animationFillMode: "forwards" }}
        >
          {copy.home.hero.kicker}
        </p>

        <h1
          className="font-serif text-5xl md:text-7xl lg:text-8xl font-bold text-white leading-none mb-6 opacity-0 animate-fade-in"
          style={{ animationDelay: "0.9s", animationFillMode: "forwards" }}
        >
          {copy.home.hero.titleTop}
          <br />
          <span className="italic gold-text-gradient">{copy.home.hero.titleAccent}</span>
        </h1>

        <p
          className="text-white/60 text-sm md:text-base tracking-widest uppercase mb-12 opacity-0 animate-fade-in"
          style={{ animationDelay: "1.2s", animationFillMode: "forwards" }}
        >
          {copy.home.hero.subtitle}
        </p>

        <div
          className="flex flex-col sm:flex-row gap-4 opacity-0 animate-fade-in pointer-events-auto"
          style={{ animationDelay: "1.5s", animationFillMode: "forwards" }}
        >
          <button onClick={() => scrollTo("reservation")} className="inline-flex btn-gold">
            {copy.home.hero.primaryCta}
          </button>
          <button onClick={() => scrollTo("about")} className="inline-flex btn-outline-gold">
            {copy.home.hero.secondaryCta}
          </button>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => setSlide(i)}
            className="transition-all duration-300"
            style={{
              width: i === slide ? "2rem" : "0.4rem",
              height: "0.4rem",
              background: i === slide ? "#B08548" : "rgba(255,255,255,0.3)",
              border: "none",
              cursor: "pointer",
            }}
          />
        ))}
      </div>

      <div className="absolute bottom-8 right-8 flex flex-col items-center gap-2 opacity-50">
        <span className="text-white text-xs tracking-widest uppercase" style={{ writingMode: "vertical-rl" }}>
          Scroll
        </span>
        <div className="w-px h-12 bg-gradient-to-b from-white/50 to-transparent" />
      </div>
    </section>
  );
}

function AboutSection() {
  const { language } = useLanguage();
  const copy = getPublicSiteCopy(language);
  const { ref, inView } = useInView();

  return (
    <section id="about" ref={ref as any} className="py-28 md:py-36" style={{ background: "#080d07" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <div
            className={`transition-all duration-1000 ${
              inView ? "opacity-100 translate-x-0" : "opacity-0 translate-x-0 md:-translate-x-16"
            }`}
          >
            <p className="section-label mb-6">{copy.home.about.kicker}</p>
            <h2 className="font-serif text-5xl md:text-6xl font-bold text-white leading-tight mb-8">
              {copy.home.about.titleTop}
              <br />
              <span className="italic gold-text-gradient">{copy.home.about.titleAccent}</span>
            </h2>
            <div className="hw-divider w-24 mb-8" />
            <p className="text-white/60 leading-relaxed mb-6 text-base">{copy.home.about.description1}</p>
            <p className="text-white/50 leading-relaxed mb-10 text-base">{copy.home.about.description2}</p>

            <div className="grid grid-cols-3 gap-6 pt-8 border-t border-white/10">
              {copy.home.about.stats.map((s) => (
                <div key={s.label}>
                  <div className="font-serif text-4xl font-bold text-[#B08548] mb-1">{s.n}</div>
                  <div className="text-white/40 text-xs tracking-wider uppercase">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div
            className={`transition-all duration-1000 delay-300 ${
              inView ? "opacity-100 translate-x-0" : "opacity-0 translate-x-0 md:translate-x-16"
            }`}
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="img-zoom aspect-[3/4] row-span-2">
                <img src={PHOTOS.hero2} alt="Holy Water Ambiente" className="w-full h-full object-cover" />
              </div>
              <div className="img-zoom aspect-square">
                <img src={PHOTOS.ambient3} alt="Holy Water" className="w-full h-full object-cover" />
              </div>
              <div className="img-zoom aspect-square">
                <img src={PHOTOS.ambient2} alt="Holy Water" className="w-full h-full object-cover" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PhotoBreak({ src, quote, author }: { src: string; quote: string; author: string }) {
  return (
    <section className="relative h-[52vh] overflow-hidden sm:h-[70vh]">
      <img src={src} alt="" className="w-full h-full object-cover scale-100 md:scale-[1.05]" />
      <div className="absolute inset-0" style={{ background: "rgba(8,13,7,0.55)" }} />
      <div className="absolute inset-0 flex items-center justify-center text-center px-4">
        <div>
          <p className="font-serif text-3xl md:text-5xl italic text-white/90 max-w-3xl leading-relaxed mb-6">
            "{quote}"
          </p>
          <div className="hw-divider w-24 mx-auto mb-4" />
          <p className="section-label">{author}</p>
        </div>
      </div>
    </section>
  );
}

function GallerySection() {
  const { language } = useLanguage();
  const copy = getPublicSiteCopy(language);
  const { ref, inView } = useInView(0.05);

  const photos = [
    { src: PHOTOS.hero1, span: "sm:col-span-2 sm:row-span-2", label: copy.home.gallery.photos[0] },
    { src: PHOTOS.ambient1, span: "", label: copy.home.gallery.photos[1] },
    { src: PHOTOS.ambient2, span: "", label: copy.home.gallery.photos[2] },
    { src: PHOTOS.ambient3, span: "", label: copy.home.gallery.photos[3] },
    { src: PHOTOS.brewery, span: "", label: copy.home.gallery.photos[4] },
  ];

  return (
    <section id="gallery" ref={ref as any} className="py-28" style={{ background: "#0a0f09" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div
          className={`text-center mb-16 transition-all duration-1000 ${
            inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
          }`}
        >
          <p className="section-label mb-4">{copy.home.gallery.kicker}</p>
          <h2 className="font-serif text-5xl md:text-6xl font-bold text-white mb-4">
            {copy.home.gallery.titleTop} <span className="italic gold-text-gradient">{copy.home.gallery.titleAccent}</span>
          </h2>
          <div className="hw-divider w-32 mx-auto" />
        </div>

        <div
          className={`grid grid-cols-2 gap-3 sm:grid-cols-3 sm:grid-rows-2 sm:h-[600px] transition-all duration-1000 delay-200 ${
            inView ? "opacity-100 scale-100" : "opacity-0 scale-95"
          }`}
        >
          {photos.map((p, i) => (
            <div key={i} className={`img-zoom relative overflow-hidden ${p.span}`}>
              <img src={p.src} alt={p.label} className="w-full h-full object-cover" />
              <div
                className="absolute inset-0 opacity-0 hover:opacity-100 transition-opacity duration-500 flex items-end p-4"
                style={{ background: "linear-gradient(to top, rgba(8,13,7,0.8), transparent)" }}
              >
                <span className="section-label">{p.label}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function EventsSection() {
  const { language } = useLanguage();
  const copy = getPublicSiteCopy(language);
  const { ref, inView } = useInView();
  const { site, events: publicEvents } = usePublicSiteSnapshot();

  const fallbackEvents = copy.home.events.fallback.map((event, index) => ({
    ...event,
    highlight: index === 0,
  }));

  const formatEventCard = (event: (typeof publicEvents)[number], index: number) => {
    const parsed = new Date(`${event.eventDate}T12:00:00`);
    const valid = !Number.isNaN(parsed.getTime());
    const locale = language === "en" ? "en-US" : "pt-BR";
    const weekday = valid ? new Intl.DateTimeFormat(locale, { weekday: "short" }).format(parsed).replace(".", "") : language === "en" ? "Event" : "Evento";
    const day = weekday.charAt(0).toUpperCase() + weekday.slice(1);
    const date = valid ? String(parsed.getDate()).padStart(2, "0") : event.eventDate.slice(-2);
    const month = valid ? new Intl.DateTimeFormat(locale, { month: "short" }).format(parsed).replace(".", "") : language === "en" ? "Date" : "Data";
    const tag = index === 0 ? (language === "en" ? "Next" : "Próximo") : (language === "en" ? "Agenda" : "Agenda");

    return {
      day,
      date,
      month: month.charAt(0).toUpperCase() + month.slice(1),
      title: event.title,
      desc: event.notes?.trim() || (language === "en" ? "Event registered in the restaurant panel." : "Evento cadastrado no painel do restaurante."),
      time: event.eventDate,
      tag,
      highlight: index === 0,
    };
  };

  const events = publicEvents.length ? publicEvents.slice(0, 3).map(formatEventCard) : fallbackEvents;
  const whatsappUrl = site?.whatsapp.url || "https://api.whatsapp.com/send?phone=5511911111197";

  return (
    <section id="events" ref={ref as any} className="py-28" style={{ background: "#080d07" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div
          className={`text-center mb-16 transition-all duration-1000 ${
            inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
          }`}
        >
          <p className="section-label mb-4">{copy.home.events.kicker}</p>
          <h2 className="font-serif text-5xl md:text-6xl font-bold text-white mb-4">
            {copy.home.events.titleTop} <span className="italic gold-text-gradient">{copy.home.events.titleAccent}</span>
          </h2>
          <div className="hw-divider w-32 mx-auto" />
        </div>

        <div className="grid md:grid-cols-3 gap-px" style={{ background: "rgba(176,133,72,0.1)" }}>
          {events.map((ev, i) => (
            <div
              key={ev.title}
              className="p-8 group cursor-pointer transition-all duration-500"
              style={{
                background: "#080d07",
                opacity: inView ? 1 : 0,
                transform: inView ? "none" : "translateY(30px)",
                transitionDelay: `${i * 150}ms`,
              }}
            >
              <div className="flex items-start gap-4 mb-6">
                <div className="text-center">
                  <div className="text-[#B08548] text-xs tracking-widest uppercase mb-1">{ev.day}</div>
                  <div className="font-serif text-5xl font-bold text-white leading-none">{ev.date}</div>
                  <div className="text-white/40 text-xs tracking-widest uppercase mt-1">{ev.month}</div>
                </div>
                <div className="flex-1 pt-2">
                  <span
                    className="inline-block px-2 py-0.5 text-xs tracking-wider uppercase mb-3"
                    style={{ border: "1px solid rgba(176,133,72,0.3)", color: "#B08548" }}
                  >
                    {ev.tag}
                  </span>
                  <h3 className="font-serif text-xl font-bold text-white group-hover:text-[#B08548] transition-colors">
                    {ev.title}
                  </h3>
                </div>
              </div>

              <p className="text-white/45 text-sm leading-relaxed mb-6">{ev.desc}</p>

              <div className="flex items-center justify-between">
                <span className="text-white/30 text-xs tracking-wider">{ev.time}</span>
                <a
                  href={`${whatsappUrl}&text=${encodeURIComponent(
                    language === "en"
                      ? `Hello! I am interested in the event ${ev.title}.`
                      : `Olá! Tenho interesse no evento ${ev.title}.`
                  )}`}
                  className="text-[#B08548] text-xs tracking-widest uppercase hover:text-[#c9a55a] transition-colors"
                >
                  {copy.home.events.reserveCta}
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { language } = useLanguage();
  const { site } = usePublicSiteSnapshot();
  const copy = getPublicSiteCopy(language);
  const isEnglish = language === "en";
  const location = site?.location || copy.reservation.locationFallback;
  const whatsappUrl = site?.whatsapp.url || "https://api.whatsapp.com/send?phone=5511911111197";
  const siteName = site?.brandName || site?.restaurantName || "Holy Water";
  const seoTitle = isEnglish
    ? "Holy Water | Craft Brewery, Jundiaí and São Caetano do Sul"
    : "Holy Water | Cervejaria, Jundiaí e São Caetano do Sul";
  const seoDescription = isEnglish
    ? "Craft brewery and premium restaurant center for Jundiaí, São Caetano do Sul and the Holy Water Brewery, with reservations, events, real photos and WhatsApp contact."
    : "Cervejaria artesanal e restaurante premium para Jundiaí, São Caetano do Sul e a Cervejaria Holy Water, com reservas, eventos, fotos reais e contato pelo WhatsApp.";
  const seoJsonLd = site
    ? {
        "@context": "https://schema.org",
        "@type": "Restaurant",
        name: siteName,
        alternateName: site.restaurantName || siteName,
        url: "https://holywaterbeer.com/",
        image: PHOTOS.hero1,
        description: seoDescription,
        telephone: site.whatsapp.phoneDigits ? `+${site.whatsapp.phoneDigits}` : "+55 11 91111-1197",
        sameAs: [site.instagram?.url, site.facebook?.url].filter(Boolean) as string[],
        address: {
          "@type": "PostalAddress",
          streetAddress: location,
          addressLocality: "Jundiaí",
          addressRegion: "SP",
          addressCountry: "BR",
        },
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
            opens: site.hours.open,
            closes: site.hours.close,
          },
        ],
        hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`,
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer service",
            telephone: site.whatsapp.phoneDigits ? `+${site.whatsapp.phoneDigits}` : "+55 11 91111-1197",
            url: whatsappUrl,
          },
        ],
      }
    : null;

  return (
    <div className="min-h-screen overflow-x-hidden" style={{ background: "#080d07" }}>
      <SiteSeo
        title={seoTitle}
        description={seoDescription}
        canonicalPath="/"
        lang={isEnglish ? "en" : "pt-BR"}
        image={PHOTOS.hero1}
        jsonLd={seoJsonLd}
      />
      <Navbar />
      <HeroSection />
      <AboutSection />
      <PhotoBreak src={PHOTOS.ambient1} quote={copy.home.quotes[0].quote} author={copy.home.quotes[0].author} />
      <GallerySection />
      <PhotoBreak src={PHOTOS.hero3} quote={copy.home.quotes[1].quote} author={copy.home.quotes[1].author} />
      <EventsSection />
      <SharedReservationSection />
      <FooterSection />
      <ChatWidget />
    </div>
  );
}
