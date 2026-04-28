import { Search, Star } from "lucide-react";
import { startTransition, useDeferredValue, useEffect, useMemo, useState } from "react";
import SiteSeo from "@/components/SiteSeo";
import { cardapioTestePhotoLibrary, cardapioTesteUnits, type CardapioTesteUnitKey } from "@/data/cardapio-teste-data";

type PreviewProduct = {
  id: string;
  name: string;
  section: string;
  price: string;
  description: string;
  featured: boolean;
  image: string | null;
};

type PreviewSection = {
  name: string;
  slug: string;
  emoji: string;
  items: PreviewProduct[];
};

const UNIT_ORDER: CardapioTesteUnitKey[] = ["jundiai", "scs", "cervejaria"];

const UNIT_ACCENT = {
  jundiai: "from-[#d6a24a] to-[#f1d59a]",
  scs: "from-[#5db9d5] to-[#c2f6ff]",
  cervejaria: "from-[#c26b28] to-[#ffd08a]",
} as const satisfies Record<CardapioTesteUnitKey, string>;

const UNIT_SUMMARY: Record<CardapioTesteUnitKey, string> = {
  jundiai: "Restaurante completo de Jundiaí com foco em navegação rápida de mesa.",
  scs: "Leitura da unidade SCS para comparar cardápio e descoberta de itens.",
  cervejaria: "Linha de cervejas Holy Water separada para validar estilo e serviço.",
};

const UNIT_TAB_LABEL: Record<CardapioTesteUnitKey, string> = {
  jundiai: "Jundiaí",
  scs: "SCS",
  cervejaria: "Cervejaria",
};

const SECTION_EMOJI: Record<string, string> = {
  cervejas: "🍺",
  regua: "🍻",
  "autorais gin tonica": "🍸",
  caipirinhas: "🍹",
  "cocktails classicos": "🥃",
  "nao alcoolicos": "🥤",
  "destilados aperitivos": "🥃",
  "petiscos entradas": "🍤",
  hamburgueres: "🍔",
  "cortes especiais": "🥩",
  "pratos especiais": "🍽️",
  acompanhamentos: "🍟",
  saladas: "🥗",
  "massas risotos": "🍝",
  "menu kids": "🧒",
  sobremesas: "🍫",
  "menu executivo": "🍛",
};

const SECTION_SHORT_LABEL: Record<string, string> = {
  cervejas: "Cervejas",
  regua: "Régua",
  "autorais gin tonica": "Autorais",
  caipirinhas: "Caipirinhas",
  "cocktails classicos": "Clássicos",
  "nao alcoolicos": "Sem álcool",
  "destilados aperitivos": "Destilados",
  "petiscos entradas": "Petiscos",
  hamburgueres: "Burgers",
  "cortes especiais": "Cortes",
  "pratos especiais": "Pratos",
  acompanhamentos: "Acomp.",
  saladas: "Saladas",
  "massas risotos": "Massas",
  "menu kids": "Kids",
  sobremesas: "Sobremesas",
  "menu executivo": "Executivo",
};

const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const repairPrototypeText = (value: string) => {
  const text = String(value ?? "");
  if (!text) return "";
  if (!/[Ãðïâ]/.test(text)) return text;

  try {
    return decodeURIComponent(escape(text));
  } catch {
    return text;
  }
};

const slugify = (value: string) =>
  normalizeText(repairPrototypeText(value))
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const resolveSectionEmoji = (section: string) => SECTION_EMOJI[normalizeText(repairPrototypeText(section))] ?? "🍽️";

const resolveImage = (name: string) => {
  const fixedName = repairPrototypeText(name);
  const byName = cardapioTestePhotoLibrary[fixedName as keyof typeof cardapioTestePhotoLibrary];
  return byName ?? null;
};

function buildUnit(unitKey: CardapioTesteUnitKey) {
  const source = cardapioTesteUnits[unitKey];
  const items = source.items.map(([name, section, price, description, featured], index) => ({
    id: `${unitKey}-${index + 1}-${slugify(name)}`,
    name: repairPrototypeText(name),
    section: repairPrototypeText(section),
    price: repairPrototypeText(price),
    description: repairPrototypeText(description),
    featured: featured === 1,
    image: resolveImage(name),
  }));

  const sections: PreviewSection[] = source.sections
    .map((section) => {
      const fixedSection = repairPrototypeText(section);
      return {
        name: fixedSection,
        slug: slugify(section),
        emoji: resolveSectionEmoji(section),
        items: items.filter((item) => item.section === fixedSection),
      };
    })
    .filter((section) => section.items.length > 0);

  return {
    ...source,
    label: repairPrototypeText(source.label),
    short: repairPrototypeText(source.short),
    description: UNIT_SUMMARY[unitKey],
    items,
    sections,
  };
}

const previewUnits = {
  jundiai: buildUnit("jundiai"),
  scs: buildUnit("scs"),
  cervejaria: buildUnit("cervejaria"),
};

function UnitTab({
  active,
  unitKey,
  onClick,
}: {
  active: boolean;
  unitKey: CardapioTesteUnitKey;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[20px] border px-4 py-3 text-left transition-all duration-300 ${
        active
          ? "border-white/28 bg-white text-[#071008] shadow-[0_20px_40px_rgba(0,0,0,0.28)]"
          : "border-white/10 bg-white/5 text-white/76 hover:border-white/20 hover:bg-white/9"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className={`inline-flex rounded-full bg-gradient-to-r px-3 py-1 text-[10px] font-bold uppercase tracking-[0.28em] ${UNIT_ACCENT[unitKey]}`}>
          {unitKey === "scs" ? "SCS" : unitKey === "jundiai" ? "JDI" : "BRW"}
        </div>
        {active ? <div className="h-2.5 w-2.5 rounded-full bg-[#071008]" /> : <div className="h-2.5 w-2.5 rounded-full bg-white/20" />}
      </div>
      <div className="mt-3 text-sm font-semibold uppercase tracking-[0.12em]">{UNIT_TAB_LABEL[unitKey]}</div>
    </button>
  );
}

function SectionChip({
  active,
  emoji,
  label,
  count,
  onClick,
}: {
  active: boolean;
  emoji: string;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] transition ${
        active
          ? "border-[#d6a24a]/45 bg-[#d6a24a] text-[#071008]"
          : "border-white/10 bg-white/5 text-white/74 hover:border-[#d6a24a]/35 hover:bg-[#d6a24a]/10 hover:text-[#f5d596]"
      }`}
    >
      <span>{emoji}</span>
      <span>{SECTION_SHORT_LABEL[normalizeText(label)] ?? label}</span>
      <span className={`rounded-full px-2 py-0.5 text-[10px] ${active ? "bg-[#071008]/12 text-[#071008]" : "bg-white/8 text-white/52"}`}>{count}</span>
    </button>
  );
}

function ProductRow({ product }: { product: PreviewProduct }) {
  return (
    <article className="grid grid-cols-[88px_minmax(0,1fr)] gap-4 rounded-[24px] border border-white/10 bg-[#0a140f] p-3 shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
      {product.image ? (
        <div className="h-[88px] w-[88px] overflow-hidden rounded-[18px] border border-white/10 bg-[#071008]">
          <img src={product.image} alt={product.name} className="h-full w-full object-cover" loading="lazy" decoding="async" />
        </div>
      ) : (
        <div className="flex h-[88px] w-[88px] items-center justify-center rounded-[18px] border border-dashed border-white/10 bg-[#071008] text-3xl">
          {resolveSectionEmoji(product.section)}
        </div>
      )}

      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-xl font-bold leading-tight text-white">{product.name}</h3>
              {product.featured ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#d6a24a]/30 bg-[#d6a24a]/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f5d596]">
                  <Star size={11} />
                  destaque
                </span>
              ) : null}
            </div>
            <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/42">
              {resolveSectionEmoji(product.section)} {product.section}
            </div>
          </div>

          <div className="shrink-0 rounded-full border border-[#d6a24a]/25 bg-[#d6a24a]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#f5d596]">
            {product.price}
          </div>
        </div>

        {product.description ? (
          <p className="mt-3 text-sm leading-6 text-white/68">{product.description}</p>
        ) : (
          <p className="mt-3 text-sm leading-6 text-white/45">Sem descrição detalhada no protótipo original.</p>
        )}
      </div>
    </article>
  );
}

function SectionPanel({ section }: { section: PreviewSection }) {
  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[#d6a24a]">Seção ativa</div>
          <h2 className="mt-2 font-serif text-3xl font-bold text-white">
            {section.emoji} {section.name}
          </h2>
        </div>
        <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/56">
          {section.items.length} itens
        </div>
      </div>

      <div className="grid gap-3">
        {section.items.map((product) => (
          <ProductRow key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

export default function CardapioTestePage() {
  const [activeUnit, setActiveUnit] = useState<CardapioTesteUnitKey>("jundiai");
  const [activeSectionSlug, setActiveSectionSlug] = useState(previewUnits.jundiai.sections[0]?.slug ?? "");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const unit = previewUnits[activeUnit];
  const query = normalizeText(deferredSearch);

  useEffect(() => {
    setActiveSectionSlug(previewUnits[activeUnit].sections[0]?.slug ?? "");
  }, [activeUnit]);

  const filteredSections = useMemo(() => {
    return unit.sections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => {
          if (!query) return true;
          const haystack = normalizeText(`${item.name} ${item.section} ${item.description} ${item.price}`);
          return haystack.includes(query);
        }),
      }))
      .filter((section) => section.items.length > 0);
  }, [query, unit.sections]);

  const activeSection =
    filteredSections.find((section) => section.slug === activeSectionSlug) ??
    filteredSections[0] ??
    null;

  const featuredProducts = useMemo(() => unit.items.filter((item) => item.featured && item.image).slice(0, 3), [unit.items]);
  const totalVisibleItems = filteredSections.reduce((acc, section) => acc + section.items.length, 0);

  return (
    <div className="min-h-screen bg-[#050805] text-white">
      <SiteSeo
        title="Holy Water | Cardápio Teste"
        description="Preview isolado do novo conceito de cardápio mobile da Holy Water."
        canonicalPath="/cardapio-teste"
        noindex
      />

      <main className="mx-auto max-w-5xl px-3 pb-24 pt-3 sm:px-4">
        <div className="overflow-hidden rounded-[32px] border border-[#d6a24a]/14 bg-[radial-gradient(circle_at_top_left,rgba(214,162,74,0.16),transparent_28%),linear-gradient(180deg,#08110c_0%,#050805_100%)] shadow-[0_40px_120px_rgba(0,0,0,0.34)]">
          <div className="border-b border-white/8 px-4 pb-4 pt-4 sm:px-6">
            <div className="grid grid-cols-3 gap-2 md:gap-3">
              {UNIT_ORDER.map((unitKey) => (
                <div key={unitKey} className="min-w-0">
                  <UnitTab
                    active={activeUnit === unitKey}
                    unitKey={unitKey}
                    onClick={() =>
                      startTransition(() => {
                        setActiveUnit(unitKey);
                        setSearch("");
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="sticky top-0 z-20 border-b border-white/8 bg-[#07100b]/95 px-4 py-3 backdrop-blur sm:px-6">
            <div className="space-y-4">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-white/40" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={`Buscar pratos e bebidas em ${unit.label}`}
                  className="w-full rounded-[18px] border border-white/10 bg-white/5 py-3 pl-11 pr-4 text-sm text-white outline-none transition focus:border-[#d6a24a]/45 focus:bg-white/[0.07]"
                />
              </label>

              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-[#d6a24a]/35 scrollbar-track-transparent">
                {filteredSections.map((section) => (
                  <SectionChip
                    key={section.slug}
                    active={section.slug === activeSection?.slug}
                    emoji={section.emoji}
                    label={section.name}
                    count={section.items.length}
                    onClick={() => setActiveSectionSlug(section.slug)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="px-4 py-4 sm:px-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#d6a24a]">{unit.short}</div>
                <div className="mt-1 font-serif text-2xl font-bold text-white">{unit.label}</div>
              </div>
              <div className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/56">
                {totalVisibleItems} itens
              </div>
            </div>

            {featuredProducts.length ? (
              <div className="mb-5 flex gap-3 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-[#d6a24a]/35 scrollbar-track-transparent">
                {featuredProducts.map((product) => (
                  <div key={product.id} className="min-w-[240px] rounded-[20px] border border-white/10 bg-white/5 p-3">
                    <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-3">
                      <div className="h-[64px] w-[64px] overflow-hidden rounded-[14px] border border-white/10 bg-[#071008]">
                        <img src={product.image ?? ""} alt={product.name} className="h-full w-full object-cover" loading="lazy" decoding="async" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-serif text-lg font-bold text-white">{product.name}</div>
                        <div className="mt-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#f5d596]">{product.price}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div>
              {activeSection ? (
                <SectionPanel section={activeSection} />
              ) : (
                <div className="rounded-[30px] border border-dashed border-white/14 bg-white/[0.03] px-6 py-12 text-center">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-white/38">Sem resultados</div>
                  <h2 className="mt-4 font-serif text-3xl font-bold text-white">Nenhum item encontrado.</h2>
                  <p className="mt-3 text-sm leading-6 text-white/64">Limpe a busca para voltar ao catálogo completo desta unidade.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
