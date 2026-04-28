export type CardapioPreviewPage = {
  image: string;
  label: string;
  caption: string;
  note?: string;
};

export type CardapioPreviewSection = {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  pages: CardapioPreviewPage[];
};

const buildFoodPage = (pageNumber: number): CardapioPreviewPage => ({
  image:
    pageNumber <= 6
      ? `/menu-preview/holywater-food-p${pageNumber}.png`
      : `/menu-preview/holywater-food-p${String(pageNumber).padStart(2, "0")}.png`,
  label: `Pagina ${pageNumber}`,
  caption:
    pageNumber <= 6
      ? `Página ${pageNumber} do cardápio principal da Holy Water.`
      : `Página ${pageNumber} do cardápio original, mantida na prévia mobile.`,
});

const buildBeerPage = (pageNumber: number): CardapioPreviewPage => ({
  image: `/menu-preview/holywater-beers-p${pageNumber}.png`,
  label: `Pagina ${pageNumber}`,
  caption: `Página ${pageNumber} da carta de cervejas.`,
});

const foodPages = Array.from({ length: 22 }, (_, index) => buildFoodPage(index + 1));
const beerPages = Array.from({ length: 2 }, (_, index) => buildBeerPage(index + 1));

export const cardapioMobilePreviewSections: CardapioPreviewSection[] = [
  {
    id: "cardapio-holy",
    kicker: "Sessao 1",
    title: "Cardapio Holy",
    subtitle: "Cards da sessao principal, com preço e descrição preservados como no material original.",
    pages: foodPages,
  },
  {
    id: "cervejas-holy-water",
    kicker: "Sessao 2",
    title: "Cervejas Holy Water",
    subtitle: "Carta de cervejas artesanais em formato mobile, com leitura ampliada e zoom.",
    pages: beerPages,
  },
];
