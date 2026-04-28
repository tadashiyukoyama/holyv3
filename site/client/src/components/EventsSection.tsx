import { useEffect, useRef, useState } from "react";
import { usePublicSiteSnapshot } from "@/hooks/usePublicSite";
import { useLanguage } from "@/contexts/LanguageContext";
import { getPublicSiteCopy } from "@/lib/publicSiteCopy";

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

type PublicEventCard = {
  day: string;
  date: string;
  month: string;
  title: string;
  desc: string;
  time: string;
  tag: string;
};

export default function EventsSection() {
  const { language } = useLanguage();
  const copy = getPublicSiteCopy(language);
  const { ref, visible } = useReveal();
  const { site, events: publicEvents } = usePublicSiteSnapshot();

  const fallbackEvents = copy.home.events.fallback.map((event) => event);

  const formatEventCard = (event: (typeof publicEvents)[number], index: number): PublicEventCard => {
    const parsed = new Date(`${event.eventDate}T12:00:00`);
    const valid = !Number.isNaN(parsed.getTime());
    const locale = language === "en" ? "en-US" : "pt-BR";
    const weekday = valid
      ? new Intl.DateTimeFormat(locale, { weekday: "short" }).format(parsed).replace(".", "")
      : language === "en"
        ? "Event"
        : "Evento";
    const day = weekday.charAt(0).toUpperCase() + weekday.slice(1);
    const date = valid ? String(parsed.getDate()).padStart(2, "0") : event.eventDate.slice(-2);
    const month = valid
      ? new Intl.DateTimeFormat(locale, { month: "short" }).format(parsed).replace(".", "")
      : language === "en"
        ? "Date"
        : "Data";

    return {
      day,
      date,
      month: month.charAt(0).toUpperCase() + month.slice(1),
      title: event.title,
      desc: event.notes?.trim() || (language === "en" ? "Event registered in the restaurant panel." : "Evento cadastrado no painel do restaurante."),
      time: event.eventDate,
      tag: index === 0 ? (language === "en" ? "Next" : "Próximo") : "Agenda",
    };
  };

  const events = publicEvents.length
    ? publicEvents.slice(0, 3).map(formatEventCard)
    : fallbackEvents.map((event, index) => ({
        day: event.day,
        date: event.date,
        month: event.month,
        title: event.title,
        desc: event.desc,
        time: event.time,
        tag: index === 0 ? (language === "en" ? "Next" : "Próximo") : "Agenda",
      }));

  const whatsappUrl = site?.whatsapp.url || "https://api.whatsapp.com/send?phone=5511911111197";

  return (
    <section id="events" ref={ref} className="relative overflow-hidden bg-[#080d07] py-20 sm:py-32">
      <div className="absolute left-0 right-0 top-0 h-2 bg-gradient-to-r from-transparent via-[#B08548] to-transparent" />

      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `radial-gradient(circle at 2px 2px, #B08548 1px, transparent 0)`,
          backgroundSize: "40px 40px",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className={`mb-20 text-center transition-all duration-1000 ${visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`}>
          <p className="mb-4 text-sm font-medium uppercase tracking-[0.4em] text-[#B08548]">{copy.home.events.kicker}</p>
          <h2 className="mb-6 font-serif text-5xl font-bold text-white md:text-6xl">
            {copy.home.events.titleTop} <span className="italic text-[#B08548]">{copy.home.events.titleAccent}</span>
          </h2>
          <div className="hw-divider mx-auto mb-6 w-48" />
          <p className="mx-auto max-w-2xl text-lg text-white/60">
            {language === "en"
              ? "A live agenda powered by the restaurant panel."
              : "Agenda viva alimentada automaticamente pelo painel do restaurante."}
          </p>
        </div>

        <div className="grid gap-px md:grid-cols-3" style={{ background: "rgba(176,133,72,0.1)" }}>
          {events.map((event, i) => (
            <div
              key={event.title}
              className="group p-8 transition-all duration-500"
              style={{
                background: "#080d07",
                opacity: visible ? 1 : 0,
                transform: visible ? "none" : "translateY(30px)",
                transitionDelay: `${i * 150}ms`,
              }}
            >
              <div className="mb-6 flex items-start gap-4">
                <div className="text-center">
                  <div className="mb-1 text-xs uppercase tracking-widest text-[#B08548]">{event.day}</div>
                  <div className="font-serif text-5xl font-bold leading-none text-white">{event.date}</div>
                  <div className="mt-1 text-xs uppercase tracking-widest text-white/40">{event.month}</div>
                </div>
                <div className="flex-1 pt-2">
                  <span
                    className="mb-3 inline-block px-2 py-0.5 text-xs uppercase tracking-wider"
                    style={{ border: "1px solid rgba(176,133,72,0.3)", color: "#B08548" }}
                  >
                    {event.tag}
                  </span>
                  <h3 className="font-serif text-xl font-bold text-white transition-colors group-hover:text-[#B08548]">
                    {event.title}
                  </h3>
                </div>
              </div>

              <p className="mb-6 text-sm leading-relaxed text-white/45">{event.desc}</p>

              <div className="flex items-center justify-between">
                <span className="text-xs tracking-wider text-white/30">{event.time}</span>
                <a
                  href={`${whatsappUrl}&text=${encodeURIComponent(
                    language === "en"
                      ? `Hello! I am interested in the event ${event.title}.`
                      : `Olá! Tenho interesse no evento ${event.title}.`
                  )}`}
                  className="text-xs uppercase tracking-widest text-[#B08548] transition-colors hover:text-[#c9a55a]"
                >
                  {copy.home.events.reserveCta}
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-r from-transparent via-[#B08548] to-transparent" />
    </section>
  );
}
