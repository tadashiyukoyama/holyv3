import { useEffect, useRef, useState } from "react";

type PdfAction = {
  label: string;
  href: string;
};

type MenuPdfGalleryProps = {
  id?: string;
  tone: "house" | "brewery";
  kicker: string;
  titleTop: string;
  titleAccent: string;
  description: string;
  pages: string[];
  actions?: PdfAction[];
  showPages?: boolean;
  showDescription?: boolean;
  showTapHint?: boolean;
  showMetaBadges?: boolean;
};

function useReveal(threshold = 0.14) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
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

function PdfPageCard({
  src,
  index,
  tone,
}: {
  src: string;
  index: number;
  tone: "house" | "brewery";
}) {
  const houseTone = tone === "house";
  const pageNumber = String(index + 1).padStart(2, "0");

  return (
    <a href={src} target="_blank" rel="noreferrer" className="group block">
      <figure
        className={`relative overflow-hidden rounded-[28px] border transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_20px_60px_rgba(0,0,0,0.28)] ${
          houseTone
            ? "border-[#B08548]/18 bg-white shadow-[0_18px_50px_rgba(23,19,11,0.12)] hover:border-[#B08548]/45"
            : "border-[#B08548]/15 bg-[#081107] shadow-[0_18px_50px_rgba(0,0,0,0.34)] hover:border-[#B08548]/35"
        }`}
      >
        <div className="relative aspect-[2480/3508]">
          <img
            src={src}
            alt={`Página ${pageNumber}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
          />
          <div
            className={`absolute left-4 top-4 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] backdrop-blur-sm ${
              houseTone
                ? "border-[#B08548]/20 bg-white/85 text-[#0A2F02]"
                : "border-white/10 bg-[#060c06]/70 text-[#E7CC90]"
            }`}
          >
            Página {pageNumber}
          </div>
          <div
            className="absolute inset-x-0 bottom-0 h-28"
            style={{
              background: houseTone
                ? "linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(245,240,232,0.02) 28%, rgba(245,240,232,0.95) 100%)"
                : "linear-gradient(180deg, rgba(8,17,7,0) 0%, rgba(8,17,7,0.12) 30%, rgba(8,17,7,0.96) 100%)",
            }}
          />
        </div>

        <figcaption className={`border-t p-4 ${houseTone ? "border-[#B08548]/10 bg-white" : "border-white/6 bg-[#070d07]"}`}>
          <p className={`text-sm font-semibold ${houseTone ? "text-[#0A2F02]" : "text-white"}`}>
            Abrir em tamanho real
          </p>
          <p className={`mt-1 text-xs leading-relaxed ${houseTone ? "text-[#0A2F02]/55" : "text-white/55"}`}>
            Imagem extraída diretamente do PDF original.
          </p>
        </figcaption>
      </figure>
    </a>
  );
}

export default function MenuPdfGallery({
  id,
  tone,
  kicker,
  titleTop,
  titleAccent,
  description,
  pages,
  actions,
  showPages = true,
  showDescription = true,
  showTapHint = true,
  showMetaBadges = true,
}: MenuPdfGalleryProps) {
  const { ref, visible } = useReveal();
  const houseTone = tone === "house";
  const sectionBackground = houseTone
    ? "linear-gradient(180deg, #F5F0E8 0%, #EEE4D4 100%)"
    : "linear-gradient(180deg, #081009 0%, #040604 100%)";

  const sectionPattern = houseTone
    ? "repeating-linear-gradient(0deg, rgba(176,133,72,0.08) 0px, rgba(176,133,72,0.08) 1px, transparent 1px, transparent 88px), repeating-linear-gradient(90deg, rgba(176,133,72,0.08) 0px, rgba(176,133,72,0.08) 1px, transparent 1px, transparent 88px)"
    : "repeating-linear-gradient(0deg, rgba(176,133,72,0.06) 0px, rgba(176,133,72,0.06) 1px, transparent 1px, transparent 88px), repeating-linear-gradient(90deg, rgba(176,133,72,0.06) 0px, rgba(176,133,72,0.06) 1px, transparent 1px, transparent 88px)";

  const titleAccentClass = houseTone ? "text-[#B08548]" : "gold-text-gradient";
  const textClass = houseTone ? "text-[#0A2F02]/65" : "text-white/60";
  const labelClass = houseTone ? "text-[#B08548]" : "text-[#D8BA72]";
  const badgeClass = houseTone
    ? "border-[#B08548]/20 bg-[#0A2F02]/5 text-[#B08548]"
    : "border-[#B08548]/20 bg-[#081009]/70 text-[#E7CC90]";
  const actionPrimaryClass = houseTone
    ? "border border-[#B08548] bg-[#B08548] text-[#0A2F02] hover:bg-[#c9a55a]"
    : "border border-[#B08548] bg-[#B08548] text-[#071008] hover:bg-[#c9a55a]";
  const actionSecondaryClass = houseTone
    ? "border border-[#B08548]/25 text-[#0A2F02] hover:border-[#B08548] hover:bg-[#B08548] hover:text-[#0A2F02]"
    : "border border-[#B08548]/35 text-white hover:border-[#B08548] hover:text-[#B08548]";
  const gridClass = houseTone ? "grid gap-6 lg:grid-cols-2" : "grid gap-6 md:grid-cols-2 xl:grid-cols-3";

  return (
    <section
      id={id}
      ref={ref}
      className="relative overflow-hidden py-28 sm:py-32"
      style={{ background: sectionBackground }}
    >
      <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: sectionPattern }} />
      <div className={`absolute -top-28 left-0 h-72 w-72 rounded-full ${houseTone ? "bg-[#B08548]/12" : "bg-[#B08548]/10"} blur-3xl`} />
      <div className={`absolute right-0 top-1/3 h-96 w-96 rounded-full ${houseTone ? "bg-amber-500/8" : "bg-emerald-500/10"} blur-3xl`} />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className={`text-center transition-all duration-1000 ${
            visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
          }`}
        >
          <p className={`mb-4 text-sm font-semibold uppercase tracking-[0.34em] ${labelClass}`}>{kicker}</p>
          <h2 className={`font-serif text-5xl font-bold leading-tight sm:text-6xl md:text-7xl ${houseTone ? "text-[#0A2F02]" : "text-white"}`}>
            {titleTop} <span className={`italic ${titleAccentClass}`}>{titleAccent}</span>
          </h2>
          <div className="hw-divider mx-auto mt-6 w-40" />
          {showDescription ? (
            <p className={`mx-auto mt-6 max-w-3xl text-base leading-relaxed sm:text-lg ${textClass}`}>{description}</p>
          ) : null}
          {showTapHint ? (
            <p className={`mt-4 text-xs font-semibold uppercase tracking-[0.3em] ${textClass}`}>
              Toque em qualquer página para abrir em tamanho real.
            </p>
          ) : null}

          {showMetaBadges ? (
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <span className={`rounded-full border px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] ${badgeClass}`}>
                {pages.length} páginas
              </span>
              <span className={`rounded-full border px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] ${badgeClass}`}>
                PDF original
              </span>
              <span className={`rounded-full border px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] ${badgeClass}`}>
                Alta resolução
              </span>
            </div>
          ) : null}

          {actions?.length ? (
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {actions.map((action, index) => (
                <a
                  key={`${action.label}-${index}`}
                  href={action.href}
                  className={`inline-flex items-center justify-center rounded-full px-6 py-3 text-xs font-semibold uppercase tracking-[0.28em] transition-all duration-300 ${
                    index === 0 ? actionPrimaryClass : actionSecondaryClass
                  }`}
                >
                  {action.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>

        {showPages ? (
          <div
            className={`mt-14 transition-all duration-1000 delay-150 ${
              visible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
            }`}
          >
            <div className={gridClass}>
              {pages.map((src, index) => (
                <PdfPageCard key={src} src={src} index={index} tone={tone} />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
