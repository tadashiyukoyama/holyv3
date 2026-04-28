export type BreweryBeerCard = {
  title: string;
  description: string;
  abv: string;
  image: string;
  productUrl?: string;
};

export type BreweryBeerCollection = {
  id: string;
  label: string;
  subtitle: string;
  introImage: string;
  introTitle: string;
  introDescription: string;
  items: BreweryBeerCard[];
};

export const breweryBeerCollection: BreweryBeerCollection = {
  id: "brewery",
  label: "Cervejaria Holy Water",
  subtitle: "Carta da fábrica com estilos artesanais e fotos reais.",
  introImage: "/wp-content/uploads/2024/09/PremiumLager.webp",
  introTitle: "Carta da fábrica",
  introDescription: "Sele??o de 15 r?tulos artesanais, com fotos reais e informa??es da casa.",
  items: [
    {
      title: "Premium Lager",
      description: "Cerveja premium puro malte, clara, n?o filtrada e de longa matura??o.",
      abv: "4,8%",
      image: "/wp-content/uploads/2024/09/PremiumLager.webp",
      productUrl: "https://holywaterbeer.com/produto/holy-premium-lager/",
    },
    {
      title: "Weissbier",
      description: "Cerveja clara de trigo com notas de cravo e banana.",
      abv: "6,2%",
      image: "/wp-content/uploads/2024/10/Weiss.jpg",
      productUrl: "https://holywaterbeer.com/produto/holy-weissbier/",
    },
    {
      title: "Witbier",
      description: "Cerveja clara de trigo com semente de coentro e raspas de laranja bahia.",
      abv: "4,6%",
      image: "/wp-content/uploads/2024/10/5.jpg",
      productUrl: "https://holywaterbeer.com/produto/holy-witbier/",
    },
    {
      title: "IPA (Indian Pale Ale)",
      description: "Cerveja âmbar, malte caramelo com aromas cítricos e frutados.",
      abv: "6,8%",
      image: "/wp-content/uploads/2024/10/Ipa-_1_.webp",
      productUrl: "https://holywaterbeer.com/produto/holy-ipa/",
    },
    {
      title: "APA (American Pale Ale)",
      description: "Cerveja âmbar, malte caramelo com aromas cítricos e frutados.",
      abv: "6,8%",
      image: "/wp-content/uploads/2024/10/Apa.jpg",
      productUrl: "https://holywaterbeer.com/produto/holy-apa/",
    },
    {
      title: "Juicy Ipa",
      description: "Cerveja clara turva, encorpada, com notas de manga, abacaxi, pêssego e compota de frutas.",
      abv: "8,0%",
      image: "/wp-content/uploads/2024/10/Juicy-Ipa.jpg",
      productUrl: "https://holywaterbeer.com/produto/holy-juice-ipa/",
    },
    {
      title: "Sour Frutas Vermelhas",
      description: "Cerveja levemente ácida com framboesa, amora, pitaya, cereja e groselha.",
      abv: "6,0%",
      image: "/wp-content/uploads/2024/10/SourFV.webp",
      productUrl: "https://holywaterbeer.com/produto/holy-sour-frutas-vermelhas/",
    },
    {
      title: "Sour Frutas Amarelas",
      description: "Cerveja levemente ácida com adição de maracujá, abacaxi e goiaba.",
      abv: "6,0%",
      image: "/wp-content/uploads/2024/09/TropicalSour.webp",
      productUrl: "https://holywaterbeer.com/produto/holy-sour-frutas-amarelas/",
    },
    {
      title: "Fogo do Norte - Gose",
      description: "Cerveja clara estilo gose de caju, sal e pimenta malagueta.",
      abv: "7,0%",
      image: "/wp-content/uploads/2024/09/Fogo-do-norte.webp",
      productUrl: "https://holywaterbeer.com/produto/holy-gose-fogo-do-norte/",
    },
    {
      title: "Stout",
      description: "Cerveja escura com notas de cacau, café e tostados.",
      abv: "5,8%",
      image: "/wp-content/uploads/2023/11/Stout-scaled.jpg",
    },
    {
      title: "RIS Russian Imperial Stout - Blackout",
      description: "Cerveja escura, opaca com notas de chocolate, café e rapadura.",
      abv: "12,5%",
      image: "/wp-content/uploads/2023/11/Blackout-scaled.jpg",
    },
    {
      title: "RIS Russian Imperial Stout - Cake Beer",
      description: "Cerveja escura com notas de chocolate, amendoim, nuts e lactose.",
      abv: "12,5%",
      image: "/wp-content/uploads/2024/01/MG_4426-3.jpg",
    },
    {
      title: "Session NE IPA Enigma",
      description: "Cerveja clara turva com notas de manga, abacaxi, pêra e melão.",
      abv: "6,0%",
      image: "/wp-content/uploads/2024/01/Enigma-Session-NE-Eldorado-Sorachi-2-scaled.jpg",
    },
    {
      title: "Session NE IPA Eldorado",
      description: "Cerveja clara turva com notas de manga, abacaxi, pêra e melão.",
      abv: "6,0%",
      image: "/wp-content/uploads/2024/01/Enigma-Session-NE-Eldorado-Sorachi-5-scaled.jpg",
    },
    {
      title: "Sour Barrel Aged",
      description: "Cerveja à base da Sour, envelhecida 22 meses em barril de carvalho americano de Bourbon Woodford.",
      abv: "13%",
      image: "/wp-content/uploads/2024/01/MG_4430-scaled.jpg",
    },
  ],
};
