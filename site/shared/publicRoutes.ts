export const PUBLIC_SITE_PATHS = {
  home: "/",
  restaurant: "/restaurante",
  cardapioHw: "/cardapio-hw",
  cardapioTeste: "/cardapio-teste",
  drinks: "/drinks",
  fabrica: "/fabrica",
  unidades: "/unidades",
  cardapioJundiai: "/cardapio-jundiai",
  cardapioScs: "/cardapio-scs",
  eventos: "/eventos",
  loja: "/loja",
  links: "/links",
  hwJundiai: "/hw-jundiai",
} as const;

export const KNOWN_PUBLIC_SITE_PATHS = [
  PUBLIC_SITE_PATHS.home,
  PUBLIC_SITE_PATHS.restaurant,
  PUBLIC_SITE_PATHS.cardapioHw,
  PUBLIC_SITE_PATHS.cardapioTeste,
  PUBLIC_SITE_PATHS.drinks,
  PUBLIC_SITE_PATHS.fabrica,
  PUBLIC_SITE_PATHS.unidades,
  PUBLIC_SITE_PATHS.cardapioJundiai,
  PUBLIC_SITE_PATHS.cardapioScs,
  PUBLIC_SITE_PATHS.eventos,
  PUBLIC_SITE_PATHS.loja,
  PUBLIC_SITE_PATHS.links,
  PUBLIC_SITE_PATHS.hwJundiai,
] as const;

export type PublicSitePath = (typeof KNOWN_PUBLIC_SITE_PATHS)[number];
