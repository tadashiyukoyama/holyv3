export type DigitalMenuSection = {
  title: string;
  images: string[];
};

export type DigitalMenuPack = {
  id: string;
  label: string;
  subtitle: string;
  sections: DigitalMenuSection[];
};

const section = (title: string, ...images: string[]): DigitalMenuSection => ({
  title,
  images,
});

export const digitalMenuPacks: DigitalMenuPack[] = [
  {
    id: "jundiai",
    label: "Jundiai",
    subtitle: "Cardapio digital da unidade, com cervejas, drinks e cozinha completa.",
    sections: [
      section(
        "Cervejas",
        "https://holywaterbeer.com/wp-content/uploads/2024/06/Cardapio-Cerveja-Maio-FINALIZADO_.png",
        "https://holywaterbeer.com/wp-content/uploads/2024/06/Cardapio-Cerveja-Maio-FINALIZADO.png"
      ),
      section(
        "Autorais & Gin Tonica",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0001_1-724x1024.webp"
      ),
      section(
        "Caipirinhas",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0004_4-724x1024.webp"
      ),
      section(
        "Cocktails Classicos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0002_2.webp",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0003_3.webp"
      ),
      section(
        "Nao Alcoolicos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0005_5-724x1024.webp"
      ),
      section(
        "Destilados & Aperitivos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0006_6-724x1024.webp"
      ),
      section(
        "Petiscos & Entradas",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0007_7.webp",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0008_8.webp"
      ),
      section(
        "Da Parrilla",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0009_9-724x1024.webp"
      ),
      section(
        "Steak",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0010_10-724x1024.webp"
      ),
      section(
        "Acompanhamentos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0011_11-724x1024.webp"
      ),
      section(
        "Pratos Especiais",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0012_12-724x1024.webp"
      ),
      section(
        "Massas & Risotos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0013_13-724x1024.webp"
      ),
      section(
        "Vegetarianos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0014_14-724x1024.webp"
      ),
      section(
        "Hamburgueres",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0015_15-1-724x1024.webp"
      ),
      section(
        "Saladas",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0016_16-724x1024.webp"
      ),
      section(
        "Sobremesas",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-12.24-JUNDIAI-09-12-24_page-0017_17-724x1024.webp"
      ),
    ],
  },
  {
    id: "scs",
    label: "Sao Caetano",
    subtitle: "Cardapio digital da unidade SCS, com a mesma linguagem visual premium.",
    sections: [
      section(
        "Cervejas",
        "https://holywaterbeer.com/wp-content/uploads/2024/06/Cardapio-Cerveja-Maio-FINALIZADO-1.png",
        "https://holywaterbeer.com/wp-content/uploads/2024/06/Cardapio-Cerveja-Maio-FINALIZADO_-1.png"
      ),
      section(
        "Autorais & Gin Tonica",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0001_1-724x1024.webp"
      ),
      section(
        "Caipirinhas",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0004_4-724x1024.webp"
      ),
      section(
        "Cocktails Classicos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0002_2.webp",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0003_3.webp"
      ),
      section(
        "Nao Alcoolicos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0005_5-724x1024.webp"
      ),
      section(
        "Destilados & Aperitivos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0006_6-724x1024.webp"
      ),
      section(
        "Petiscos & Entradas",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0007_7.webp",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0008_8.webp"
      ),
      section(
        "Carnes Especiais",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0009_9-724x1024.webp"
      ),
      section(
        "Steak",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0010_10-1-724x1024.webp"
      ),
      section(
        "Acompanhamentos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0011_11-724x1024.webp"
      ),
      section(
        "Pratos Especiais",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0012_12-724x1024.webp"
      ),
      section(
        "Massas & Risotos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0013_13-724x1024.webp"
      ),
      section(
        "Vegetarianos",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0014_14-724x1024.webp"
      ),
      section(
        "Hamburgueres",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0015_15-724x1024.webp"
      ),
      section(
        "Saladas",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0016_16-724x1024.webp"
      ),
      section(
        "Sobremesas",
        "https://holywaterbeer.com/wp-content/uploads/2025/01/Cardapio-Atualizado-SCS-01-25-2_page-0017_17-724x1024.webp"
      ),
    ],
  },
];
