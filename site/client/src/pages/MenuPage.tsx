import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { QrCode } from "lucide-react";
import * as QRCode from "qrcode";
import PublicPageShell from "@/components/PublicPageShell";
import PremiumMenusSection from "@/components/PremiumMenusSection";
import { cardapioMobilePreviewSections } from "@/data/cardapio-mobile-preview";
import {
  CARDAPIO_HW_QR_DESCRIPTION,
  CARDAPIO_HW_QR_TARGET_URL,
  CARDAPIO_HW_QR_TITLE,
} from "@/data/cardapio-hw-qr";
import { PUBLIC_SITE_PATHS } from "@shared/publicRoutes";

type MenuMode = "house" | "brewery";

type MenuPageShellProps = {
  title: string;
  description: string;
  canonicalPath: string;
  className?: string;
  showModeTabs?: boolean;
  visibleModes?: MenuMode[];
  modeLabels?: Partial<Record<MenuMode, { title: string; subtitle: string }>>;
};

function MenuPageShell({
  title,
  description,
  canonicalPath,
  className,
  showModeTabs = true,
  visibleModes,
  modeLabels,
}: MenuPageShellProps) {
  return (
    <PublicPageShell title={title} description={description} canonicalPath={canonicalPath} className={className}>
      <PremiumMenusSection showModeTabs={showModeTabs} visibleModes={visibleModes} modeLabels={modeLabels} />
    </PublicPageShell>
  );
}

function MobileMenuCarousel({
  sectionIndex,
  pages,
  title,
  sectionTitle,
  onOpen,
}: {
  sectionIndex: number;
  pages: { image: string; label: string; caption: string }[];
  title: string;
  sectionTitle: string;
  onOpen: (sectionIndex: number, pageIndex: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const dragState = useRef({
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
    dragging: false,
    suppressClick: false,
  });

  const goToIndex = (nextIndex: number) => {
    const boundedIndex = Math.max(0, Math.min(nextIndex, pages.length - 1));
    const target = cardRefs.current[boundedIndex];
    if (target) {
      target.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
      setActiveIndex(boundedIndex);
      return;
    }

    const container = containerRef.current;
    if (container) {
      const cardWidth = container.clientWidth * 0.86;
      container.scrollTo({ left: boundedIndex * (cardWidth + 16), behavior: "smooth" });
      setActiveIndex(boundedIndex);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: containerRef.current?.scrollLeft ?? 0,
      dragging: false,
      suppressClick: false,
    };
    containerRef.current?.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragState.current;
    if (state.pointerId !== event.pointerId || !containerRef.current) return;

    const deltaX = event.clientX - state.startX;
    if (Math.abs(deltaX) > 8) {
      state.dragging = true;
      containerRef.current.scrollLeft = state.startScrollLeft - deltaX;
      event.preventDefault();
    }
  };

  const finishPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragState.current;
    if (state.pointerId !== event.pointerId) return;
    if (containerRef.current?.hasPointerCapture(event.pointerId)) {
      containerRef.current.releasePointerCapture(event.pointerId);
    }

    if (state.dragging) {
      state.suppressClick = true;
      window.setTimeout(() => {
        dragState.current.suppressClick = false;
      }, 0);
    }

    dragState.current.pointerId = -1;
    dragState.current.dragging = false;
  };

  return (
    <div className="rounded-[30px] border border-[#B08548]/14 bg-[#071008]/70 p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#D8BA72]">
          {sectionTitle} - Pagina {activeIndex + 1} de {pages.length}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goToIndex(activeIndex - 1)}
            disabled={activeIndex === 0}
            className="rounded-full border border-[#B08548]/20 bg-white/5 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/80 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Anterior
          </button>
          <button
            type="button"
            onClick={() => goToIndex(activeIndex + 1)}
            disabled={activeIndex >= pages.length - 1}
            className="rounded-full border border-[#B08548]/20 bg-white/5 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/80 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Proxima
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 pr-4 scrollbar-thin scrollbar-thumb-[#B08548]/40 scrollbar-track-transparent"
        style={{ touchAction: "pan-y pinch-zoom" }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onClickCapture={(event) => {
          if (dragState.current.suppressClick) {
            event.preventDefault();
            event.stopPropagation();
            dragState.current.suppressClick = false;
          }
        }}
      >
        {pages.map((page, index) => (
          <button
            key={page.image}
            ref={(node) => {
              cardRefs.current[index] = node;
            }}
            type="button"
            onClick={() => onOpen(sectionIndex, index)}
            className="group min-w-[94%] snap-start overflow-hidden rounded-[28px] border border-[#B08548]/15 bg-[#09120b]/80 text-left shadow-[0_18px_50px_rgba(0,0,0,0.28)] transition-all duration-300 hover:-translate-y-1 hover:border-[#B08548]/35 hover:bg-[#0b140d] sm:min-w-[70%] lg:min-w-[48%]"
          >
            <div className="relative aspect-[3/4] overflow-hidden bg-[#f5efd9]">
              <img
                src={page.image}
                alt={`${title} - ${page.label}`}
                className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.01]"
                loading="eager"
                decoding="async"
                draggable={false}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050805]/80 via-transparent to-transparent" />
              <div className="absolute left-4 top-4 inline-flex items-center rounded-full border border-white/10 bg-[#09120b]/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#E7C98B] backdrop-blur-sm">
                {page.label}
              </div>
              <div className="absolute bottom-4 left-4 right-4">
                <div className="rounded-2xl border border-white/10 bg-[#050805]/75 p-3 backdrop-blur-sm">
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white">{title}</p>
                  <p className="mt-2 text-xs leading-5 text-white/72">{page.caption}</p>
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function CardapioHwPage() {
  const [qrImage, setQrImage] = useState<string | null>(null);
  const [qrTargetUrl] = useState(() => CARDAPIO_HW_QR_TARGET_URL);

  useEffect(() => {
    let alive = true;

    void QRCode.toDataURL(qrTargetUrl, {
      width: 720,
      margin: 1,
      errorCorrectionLevel: "H",
      color: {
        dark: "#071008",
        light: "#F5E7C8",
      },
    })
      .then((dataUrl: string) => {
        if (alive) setQrImage(dataUrl);
      })
      .catch(() => {
        if (alive) setQrImage(null);
      });

    return () => {
      alive = false;
    };
  }, [qrTargetUrl]);

  return (
    <PublicPageShell
      title={CARDAPIO_HW_QR_TITLE}
      description={CARDAPIO_HW_QR_DESCRIPTION}
      canonicalPath="/cardapio-hw-qr"
      className="pt-28 sm:pt-32"
    >
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="relative overflow-hidden rounded-[32px] border border-[#B08548]/16 bg-white/5 p-6 shadow-[0_30px_90px_rgba(0,0,0,0.32)] sm:p-10">
            <div
              className="absolute inset-0 opacity-[0.08]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(0deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 80px), repeating-linear-gradient(90deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 80px)",
              }}
            />

            <div className="relative">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#B08548]/25 bg-[#B08548]/10 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.32em] text-[#E7C98B]">
                <QrCode size={13} />
                QR das Mesas
              </div>

              <h1 className="mt-5 font-serif text-4xl font-bold leading-tight text-white sm:text-6xl">
                Cardapio de Jundiai para a mesa.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-white/72 sm:text-lg">
                Essa pagina fica reservada para o QR code das mesas do restaurante. O destino do QR e mantido separado do restante do catalogo.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={qrTargetUrl}
                  className="inline-flex items-center justify-center rounded-full bg-[#B08548] px-6 py-3 text-sm font-semibold uppercase tracking-[0.22em] text-[#071008] transition-all hover:bg-[#c79b53]"
                >
                  Abrir Cardapio Jundiai
                </a>
                <a
                  href={qrTargetUrl}
                  className="inline-flex items-center justify-center rounded-full border border-[#B08548]/25 bg-white/5 px-6 py-3 text-sm font-semibold uppercase tracking-[0.22em] text-white/80 transition-all hover:border-[#B08548]/45 hover:bg-white/10"
                >
                  Copiar destino do QR
                </a>
              </div>

              <div className="mt-10 rounded-[24px] border border-white/10 bg-[#071008]/60 p-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.3em] text-white/42">Destino oficial</div>
                <div className="mt-2 break-all text-sm text-[#F4D7A1] sm:text-base">{qrTargetUrl}</div>
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[32px] border border-[#B08548]/16 bg-[#F5E7C8] p-6 shadow-[0_30px_90px_rgba(0,0,0,0.32)] sm:p-10">
            <div className="relative flex h-full flex-col items-center justify-center text-center">
              <div className="rounded-[28px] bg-white p-4 shadow-[0_20px_50px_rgba(0,0,0,0.12)]">
                {qrImage ? (
                  <img src={qrImage} alt="QR code do Cardapio de Jundiai" className="h-72 w-72 max-w-full" />
                ) : (
                  <div className="flex h-72 w-72 items-center justify-center rounded-[24px] border border-dashed border-[#B08548]/35 bg-[#071008] text-sm font-medium text-[#E7C98B]">
                    Gerando QR code...
                  </div>
                )}
              </div>

              <h2 className="mt-8 font-serif text-3xl font-bold text-[#071008]">Escaneie e abra o Cardapio.</h2>
              <p className="mt-3 max-w-md text-sm leading-6 text-[#071008]/72">
                O link apontado pelo QR leva para o Cardapio definido para as mesas.
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicPageShell>
  );
}

export function CardapioJundiaiPage() {
  return (
    <MenuPageShell
      title="Holy Water | Cardapio Jundiai"
      description="Cardapio oficial da Holy Water Jundiai, no mesmo padrao visual da pagina principal."
      canonicalPath={PUBLIC_SITE_PATHS.cardapioJundiai}
      className="pt-20 sm:pt-0"
      visibleModes={["house", "brewery"]}
      modeLabels={{
        house: { title: "Restaurante", subtitle: "Cardapio" },
        brewery: { title: "Cervejas Artesanais", subtitle: "Cervejaria" },
      }}
    />
  );
}

export function DrinksPage() {
  return (
    <PublicPageShell
      title="Holy Water | Drinks"
      description="Carta de drinks e coquetelaria da Holy Water, com selecao da casa e da unidade Sao Caetano do Sul."
      canonicalPath={PUBLIC_SITE_PATHS.drinks}
      className="pt-20 sm:pt-0"
    >
      <PremiumMenusSection initialMode="scs" initialScsCategory="drinks-autorais" />
    </PublicPageShell>
  );
}

export function CardapioScsPage() {
  useEffect(() => {
    window.location.replace(PUBLIC_SITE_PATHS.cardapioJundiai);
  }, []);

  return null;
}

function CardapioMobilePreviewPage({
  canonicalPath,
  title,
  description,
}: {
  canonicalPath: string;
  title: string;
  description: string;
}) {
  const [activeFocus, setActiveFocus] = useState<{ sectionIndex: number; pageIndex: number } | null>(null);
  const swipeState = useRef({
    pointerId: -1,
    startX: 0,
    startY: 0,
    dragging: false,
  });
  const activeTouchPointers = useRef(new Set<number>());
  const [zoomLevel, setZoomLevel] = useState(1);

  const activeSection = activeFocus ? cardapioMobilePreviewSections[activeFocus.sectionIndex] : null;
  const activePage = activeSection && activeFocus ? activeSection.pages[activeFocus.pageIndex] : null;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveFocus(null);
      if (!activeFocus) return;
      if (event.key === "ArrowLeft" && activeFocus.pageIndex > 0) {
        setActiveFocus({ sectionIndex: activeFocus.sectionIndex, pageIndex: activeFocus.pageIndex - 1 });
      }
      if (event.key === "ArrowRight" && activeSection && activeFocus.pageIndex < activeSection.pages.length - 1) {
        setActiveFocus({ sectionIndex: activeFocus.sectionIndex, pageIndex: activeFocus.pageIndex + 1 });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeFocus, activeSection]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const syncZoom = () => {
      setZoomLevel(viewport.scale ?? 1);
    };

    syncZoom();
    viewport.addEventListener("resize", syncZoom);
    viewport.addEventListener("scroll", syncZoom);
    return () => {
      viewport.removeEventListener("resize", syncZoom);
      viewport.removeEventListener("scroll", syncZoom);
    };
  }, []);

  const goToFocus = (sectionIndex: number, pageIndex: number) => {
    const section = cardapioMobilePreviewSections[sectionIndex];
    if (!section) return;
    const boundedIndex = Math.max(0, Math.min(pageIndex, section.pages.length - 1));
    setActiveFocus({ sectionIndex, pageIndex: boundedIndex });
  };

  const goToPreviousPage = () => {
    if (!activeFocus || activeFocus.pageIndex === 0) return;
    goToFocus(activeFocus.sectionIndex, activeFocus.pageIndex - 1);
  };

  const goToNextPage = () => {
    if (!activeFocus || !activeSection || activeFocus.pageIndex >= activeSection.pages.length - 1) return;
    goToFocus(activeFocus.sectionIndex, activeFocus.pageIndex + 1);
  };

  const handleSwipePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!activeFocus) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (zoomLevel > 1.01) return;
    if (event.pointerType === "touch") {
      activeTouchPointers.current.add(event.pointerId);
      if (activeTouchPointers.current.size > 1) {
        swipeState.current.pointerId = -1;
        swipeState.current.dragging = false;
        return;
      }
    }
    swipeState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    };
    if (event.pointerType !== "touch") {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handleSwipePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = swipeState.current;
    if (!activeFocus || state.pointerId !== event.pointerId) return;
    if (zoomLevel > 1.01) return;
    if (event.pointerType === "touch" && activeTouchPointers.current.size > 1) return;
    const deltaX = event.clientX - state.startX;
    const deltaY = event.clientY - state.startY;
    if (Math.abs(deltaX) > 18 && Math.abs(deltaX) > Math.abs(deltaY) * 1.15) {
      state.dragging = true;
      event.preventDefault();
    }
  };

  const finishSwipePointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = swipeState.current;
    if (event.pointerType === "touch") {
      activeTouchPointers.current.delete(event.pointerId);
    }
    if (state.pointerId !== event.pointerId) return;
    if (zoomLevel > 1.01) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      swipeState.current = {
        pointerId: -1,
        startX: 0,
        startY: 0,
        dragging: false,
      };
      return;
    }
    if (event.pointerType === "touch" && activeTouchPointers.current.size > 0) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      swipeState.current = {
        pointerId: -1,
        startX: 0,
        startY: 0,
        dragging: false,
      };
      return;
    }
    const deltaX = event.clientX - state.startX;
    if (Math.abs(deltaX) > 60) {
      if (deltaX < 0) {
        goToNextPage();
      } else {
        goToPreviousPage();
      }
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    swipeState.current = {
      pointerId: -1,
      startX: 0,
      startY: 0,
      dragging: false,
    };
  };

  return (
    <PublicPageShell
      title={title}
      description={description}
      canonicalPath={canonicalPath}
      className="pt-20 sm:pt-0"
    >
      <section className="relative overflow-hidden bg-[#050805] py-10 sm:py-14">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 84px), repeating-linear-gradient(90deg, #B08548 0px, #B08548 1px, transparent 1px, transparent 84px)",
          }}
        />
        <div className="absolute -top-20 left-0 h-72 w-72 rounded-full bg-[#B08548]/10 blur-3xl" />
        <div className="absolute right-0 top-1/3 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-8">
          <div className="space-y-8 sm:space-y-10">
            {cardapioMobilePreviewSections.map((section, sectionIndex) => (
              <section key={section.id} id={section.id} className="scroll-mt-24">
                <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.34em] text-[#D8BA72]">{section.kicker}</p>
                    <h2 className="mt-2 font-serif text-3xl font-bold text-white sm:text-4xl">{section.title}</h2>
                    <p className="mt-3 max-w-3xl text-sm leading-7 text-white/65 sm:text-base">{section.subtitle}</p>
                  </div>
                  <div className="rounded-full border border-[#B08548]/20 bg-white/5 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-white/70">
                    Arraste para o lado
                  </div>
                </div>

                <MobileMenuCarousel
                  sectionIndex={sectionIndex}
                  pages={section.pages}
                  title={section.title}
                  sectionTitle={section.kicker}
                  onOpen={goToFocus}
                />
              </section>
            ))}
          </div>
        </div>
      </section>

      {activeSection && activePage && activeFocus ? (
        <div className="fixed inset-0 z-[80] bg-black/95 backdrop-blur-md" onClick={() => setActiveFocus(null)}>
          <div
            className="relative flex h-[100svh] w-screen flex-col overflow-hidden bg-[#050805] shadow-[0_28px_90px_rgba(0,0,0,0.55)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold uppercase tracking-[0.32em] text-[#D8BA72]">
                  {activePage.label} - {activeFocus.pageIndex + 1} de {activeSection.pages.length}
                </p>
                <h3 className="mt-1 truncate font-serif text-lg font-bold text-white sm:text-xl">{activeSection.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveFocus(null)}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80 sm:px-4 sm:text-xs"
              >
                Fechar
              </button>
            </div>
            <div
              className="relative flex min-h-0 flex-1 items-center justify-center bg-black"
              style={{ touchAction: "pan-y pinch-zoom" }}
              onPointerDown={handleSwipePointerDown}
              onPointerMove={handleSwipePointerMove}
              onPointerUp={finishSwipePointer}
              onPointerCancel={finishSwipePointer}
            >
              <div className="flex h-full w-full items-center justify-center p-2 sm:p-4">
                <img
                  src={activePage.image}
                  alt={`${activeSection.title} - ${activePage.label}`}
                  className="h-full w-full max-h-[calc(100svh-84px)] max-w-full object-contain select-none"
                  draggable={false}
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-white/5 bg-[#071008]/90 px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={goToPreviousPage}
                disabled={activeFocus.pageIndex === 0}
                className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80 disabled:cursor-not-allowed disabled:opacity-40 sm:px-5"
              >
                Anterior
              </button>
              <div className="text-center text-[10px] font-semibold uppercase tracking-[0.28em] text-white/55">
                {zoomLevel > 1.01 ? "Zoom do navegador ativo" : "Arraste para o lado ou use os botoes"}
              </div>
              <button
                type="button"
                onClick={goToNextPage}
                disabled={activeFocus.pageIndex >= activeSection.pages.length - 1}
                className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80 disabled:cursor-not-allowed disabled:opacity-40 sm:px-5"
              >
                Proxima
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </PublicPageShell>
  );
}

export function CardapioJundiaiMobilePreviewPage() {
  return (
    <CardapioMobilePreviewPage
      canonicalPath="/cardapio-jundiai-mobile-preview"
      title="Holy Water | Previa mobile do cardapio"
      description="Previa mobile do cardapio da Holy Water com duas sessoes separadas: cardapio principal e cervejas."
    />
  );
}

export function CardapioHwPublishedPage() {
  return (
    <CardapioMobilePreviewPage
      canonicalPath={PUBLIC_SITE_PATHS.cardapioHw}
      title="Holy Water | Cardapio Jundiai"
      description="Cardapio oficial da Holy Water Jundiai, otimizado para leitura mobile na mesa."
    />
  );
}
