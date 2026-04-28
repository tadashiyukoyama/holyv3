// Cardapio real extraido do site antigo holywaterbeer.com/cardapio-hw
// Gerado a partir do HTML publicado em 2026-04-17.

export type MenuItem = {
  name: string;
  desc: string;
  image?: string;
  sourceImage?: string;
};

export type MenuCategory = {
  id: string;
  label: string;
  items: MenuItem[];
};

const baseRealMenuCategories: MenuCategory[] = [
  {
    id: "entradas",
    label: "Entradas",
    items: [
      {
        name: "Picolé de Cupim",
        desc: "Desfiado com mandioca no palito. Servido com molho de mostarda com chimichurri (4 unidades).",
        image: "/menu-real/entradas/01-picole-de-cupim.jpg",
        sourceImage: "/menu-real/entradas/01-picole-de-cupim.jpg",
      },
      {
        name: "Saudosa Maloca",
        desc: "Bolinho de milho verde e parmesão recheado com carne seca e catupiry. Servido com molho de alho caramelizado (6 unidades).",
        image: "/menu-real/entradas/02-saudosa-maloca.jpg",
        sourceImage: "/menu-real/entradas/02-saudosa-maloca.jpg",
      },
      {
        name: "Pastéis de Camarão",
        desc: "Com tomate, leite de coco e cheiro verde. Servidos com purê de pimenta biquinho (6 unidades).",
        image: "/menu-real/entradas/03-pasteis-de-camarao.jpg",
        sourceImage: "/menu-real/entradas/03-pasteis-de-camarao.jpg",
      },
      {
        name: "Pastéis de Queijo Meia Cura",
        desc: "Alho frito e orêgano. Servidos com molho Chilli de goiabada (6 unidades).",
        image: "/menu-real/entradas/04-pasteis-de-queijo-meia-cura.jpg",
        sourceImage: "/menu-real/entradas/04-pasteis-de-queijo-meia-cura.jpg",
      },
      {
        name: "Coxinha de Frango Sem Massa",
        desc: "Crocante por fora e cremosa por dentro. Acompanhada de ketchup do chef (6 unidades)",
        image: "/menu-real/entradas/05-coxinha-de-frango-sem-massa.jpg",
        sourceImage: "/menu-real/entradas/05-coxinha-de-frango-sem-massa.jpg",
      },
      {
        name: "Bolinho de Bacalhau",
        desc: "Bacalhau desfiado, batata e azeite (6 unidades).",
        image: "/menu-real/entradas/06-bolinho-de-bacalhau.jpg",
        sourceImage: "/menu-real/entradas/06-bolinho-de-bacalhau.jpg",
      },
      {
        name: "Dadinho de Tapioca",
        desc: "Acompanha geleia agridoce de cerveja fogo do norte (caju com pimenta) (10 unidades).",
        image: "/menu-real/entradas/07-dadinho-de-tapioca.jpg",
        sourceImage: "/menu-real/entradas/07-dadinho-de-tapioca.jpg",
      },
      {
        name: "Arancini Caprese",
        desc: "Bolinho de risoto recheado com mussarela de búfala. Acompanhado de molho pesto e passata de tomate (6 unidades).",
        image: "/menu-real/entradas/08-arancini-caprese.jpg",
        sourceImage: "/menu-real/entradas/08-arancini-caprese.jpg",
      },
      {
        name: "Torresmo de Barriga de Porco",
        desc: "Assado e frito.",
        image: "/menu-real/entradas/09-torresmo-de-barriga-de-porco.jpg",
        sourceImage: "/menu-real/entradas/09-torresmo-de-barriga-de-porco.jpg",
      },
      {
        name: "Carpaccio de Carne",
        desc: "Coberto com molho de mostarda e alcaparras, queijo parmesão e rúcula fresca. Servido com pães especiais da Holy.",
        image: "/menu-real/entradas/10-carpaccio-de-carne.jpg",
        sourceImage: "/menu-real/entradas/10-carpaccio-de-carne.jpg",
      },
      {
        name: "Steak Tartare",
        desc: "Filet mignon picado na ponta da faca e tempero especial Holy Water. Servido com torradas.",
        image: "/menu-real/entradas/11-steak-tartare.jpg",
        sourceImage: "/menu-real/entradas/11-steak-tartare.jpg",
      },
      {
        name: "Tartar de Salmão",
        desc: "Picado na ponta da faca, temperado com mostarda e ervas, limão siciliano, cebola roxa picada e endro. Servido com pães especiais da Holy.",
        image: "/menu-real/entradas/12-tartar-de-salmao.jpg",
        sourceImage: "/menu-real/entradas/12-tartar-de-salmao.jpg",
      },
      {
        name: "Filé Zola",
        desc: "Iscas de filet mignon cobertas com molho cremoso de gorgonzola. Acompanhado de crispy de cebola e pães especiais da Holy.",
        image: "/menu-real/entradas/13-file-zola.jpg",
        sourceImage: "/menu-real/entradas/13-file-zola.jpg",
      },
      {
        name: "Mix de Linguiça Artesanal",
        desc: "Mix de linguiça artesanal calabresa pura, toscana pura e toscana orégano e queijo. Acompanhado de chimichurri e pães especiais da Holy.",
        image: "/menu-real/entradas/14-mix-de-linguica-artesanal.jpg",
        sourceImage: "/menu-real/entradas/14-mix-de-linguica-artesanal.jpg",
      },
      {
        name: "Batatas Rústicas",
        desc: "Assadas com um toque de azeite trufado.",
        image: "/menu-real/acompanhamentos/04-batata-assada-rustica.jpg",
        sourceImage: "/menu-real/acompanhamentos/04-batata-assada-rustica.jpg",
      },
      {
        name: "Batatas Soufflé",
        desc: "Batata estufada, crocante e saborosa.",
        image: "/menu-real/acompanhamentos/05-batata-souffle.jpg",
        sourceImage: "/menu-real/acompanhamentos/05-batata-souffle.jpg",
      },
    ],
  },
  {
    id: "carnes-especiais",
    label: "Carnes Especiais",
    items: [
      {
        name: "Bife Ancho Angus",
        desc: "Corte nobre da parte dianteira do contra filé (300g ou 600g).",
        image: "/menu-real/carnes-especiais/01-bife-ancho-angus.jpg",
        sourceImage: "/menu-real/carnes-especiais/01-bife-ancho-angus.jpg",
      },
      {
        name: "Ojo del Bife angus",
        desc: "Corte do centro do bife ancho (600g).",
        image: "/menu-real/carnes-especiais/02-ojo-del-bife-angus.jpg",
        sourceImage: "/menu-real/carnes-especiais/02-ojo-del-bife-angus.jpg",
      },
      {
        name: "Assado de Tiras Angus",
        desc: "Corte mais nobre da costela (300g ou 600g)",
        image: "/menu-real/carnes-especiais/03-assado-de-tiras-angus.jpg",
        sourceImage: "/menu-real/carnes-especiais/03-assado-de-tiras-angus.jpg",
      },
      {
        name: "Picanha Angus",
        desc: "Corte nobre e suculento da carne bovina (300g ou 600g).",
        image: "/menu-real/carnes-especiais/04-picanha-angus.jpg",
        sourceImage: "/menu-real/carnes-especiais/04-picanha-angus.jpg",
      },
      {
        name: "Fraldinha Red Angus",
        desc: "Corte saboroso e sem gordura (300g ou 600g).",
        image: "/menu-real/carnes-especiais/05-fraldinha-red-angus.png",
        sourceImage: "/menu-real/carnes-especiais/05-fraldinha-red-angus.png",
      },
      {
        name: "T-Bone Angus",
        desc: "Combinação da maciez do miolo do filet mignon e a suculência do bife chorizo.",
        image: "/menu-real/carnes-especiais/06-t-bone-angus.jpg",
        sourceImage: "/menu-real/carnes-especiais/06-t-bone-angus.jpg",
      },
      {
        name: "Costelinha de Porco",
        desc: "Com molho barbecue. Acompanhada de batata rústica (600g)",
        image: "/menu-real/carnes-especiais/07-costelinha-de-porco.jpg",
        sourceImage: "/menu-real/carnes-especiais/07-costelinha-de-porco.jpg",
      },
    ],
  },
  {
    id: "hamburgueres",
    label: "Hambúrgueres",
    items: [
      {
        name: "Tradicional",
        desc: "Hambúrguer de Angus (180g), queijo prato e maionese especial, servido no pão pretzel. Acompanha batatas fritas com um toque de lemon pepper.",
        image: "/menu-real/hamburgueres/01-tradicional.jpg",
        sourceImage: "/menu-real/hamburgueres/01-tradicional.jpg",
      },
      {
        name: "Clássico",
        desc: "Hambúrguer de Angus (180g), queijo prato, tomate fatiado, fatias de cebola roxa, picles suave, alface e maionese especial no pão pretzel. Acompanha batatas fritas com um toque de lemon pepper.",
        image: "/menu-real/hamburgueres/02-classico.jpg",
        sourceImage: "/menu-real/hamburgueres/02-classico.jpg",
      },
      {
        name: "Do Holy",
        desc: "Hambúrguer de Angus (180g), queijo prato, fatias de bacon, cogumelos Paris na manteiga e mostarda de ervas no pão pretzel. Acompanha batatas fritas com um toque de lemon pepper.",
        image: "/menu-real/hamburgueres/03-do-holy.jpg",
        sourceImage: "/menu-real/hamburgueres/03-do-holy.jpg",
      },
      {
        name: "Mr. Crispy",
        desc: "Hambúrguer de Angus (180g), fatias de bacon e queijo prato, catupiry e crispy de cebola no pão pretzel. Acompanha batatas fritas com um toque de lemon pepper.",
        image: "/menu-real/hamburgueres/04-mr-crispy.jpg",
        sourceImage: "/menu-real/hamburgueres/04-mr-crispy.jpg",
      },
      {
        name: "Normandia",
        desc: "Hambúrguer de Angus (180g), fatias de bacon, queijo prato e catupiry, servido com pesto rosso e batatas rústicas.",
        image: "/menu-real/hamburgueres/05-normandia.jpg",
        sourceImage: "/menu-real/hamburgueres/05-normandia.jpg",
      },
      {
        name: "Holy Picanha",
        desc: "Hambúrguer de Picanha (180g), queijo prato, bacon crispy, cebola flambada e baconese no pão pretzel. Acompanha batatas fritas com um toque de lemon pepper.",
        image: "/menu-real/hamburgueres/06-holy-picanha.jpg",
        sourceImage: "/menu-real/hamburgueres/06-holy-picanha.jpg",
      },
      {
        name: "Holy Bacon Cheddar",
        desc: "Hambúrguer de Angus (180g), queijo cheddar, bacon empanado no malte caramel, cebola caramelizada na cerveja stout e maionese defumada no pão pretzel. Acompanha batatas fritas com um toque de lemon pepper.",
        image: "/menu-real/hamburgueres/07-holy-bacon-cheddar.jpg",
        sourceImage: "/menu-real/hamburgueres/07-holy-bacon-cheddar.jpg",
      },
      {
        name: "Veggie Burguer",
        desc: "Falafel burguer, queijo prato e molho de cebola caramelizada no pão pretzel. Acompanha batatas fritas com um toque de lemon pepper.",
        image: "/menu-real/hamburgueres/08-veggie-burguer.jpg",
        sourceImage: "/menu-real/hamburgueres/08-veggie-burguer.jpg",
      },
      {
        name: "Zolá Burguer",
        desc: "Hambúrguer de Angus (180g), queijo gorgonzola e rúcula no pão pretzel. Acompanha batatas fritas com um toque de lemon pepper.",
        image: "/menu-real/hamburgueres/09-zola-burguer.jpg",
        sourceImage: "/menu-real/hamburgueres/09-zola-burguer.jpg",
      },
      {
        name: "Smash Burguer (kids)",
        desc: "Hambúrguer de Angus (100g) com queijo prato no brioche. Servido com batatas fritas.",
        image: "/menu-real/menu-kids/05-smash-burguer.jpg",
        sourceImage: "/menu-real/menu-kids/05-smash-burguer.jpg",
      },
    ],
  },
  {
    id: "acompanhamentos",
    label: "Acompanhamentos",
    items: [
      {
        name: "Arroz Biro Biro",
        desc: "Arroz branco, bacon, ovo, salsinha e batata palha.",
        image: "/menu-real/acompanhamentos/01-arroz-biro-biro.jpg",
        sourceImage: "/menu-real/acompanhamentos/01-arroz-biro-biro.jpg",
      },
      {
        name: "Farofa Especial do Holy",
        desc: "Farinha de mandioca grossa com cebola tostada e bacon.",
        image: "/menu-real/acompanhamentos/02-farofa-especial-do-holy.jpg",
        sourceImage: "/menu-real/acompanhamentos/02-farofa-especial-do-holy.jpg",
      },
      {
        name: "Farofa Crocante de Banana",
        desc: "Farinha panco, pimenta de cheiro e banana.",
        image: "/menu-real/acompanhamentos/03-farofa-crocante-de-banana.jpg",
        sourceImage: "/menu-real/acompanhamentos/03-farofa-crocante-de-banana.jpg",
      },
      {
        name: "Batata Assada Rústica",
        desc: "Com azeite trufado.",
        image: "/menu-real/acompanhamentos/04-batata-assada-rustica.jpg",
        sourceImage: "/menu-real/acompanhamentos/04-batata-assada-rustica.jpg",
      },
      {
        name: "Batata Soufflé",
        desc: "Batata estufada, crocante e saborosa.",
        image: "/menu-real/acompanhamentos/05-batata-souffle.jpg",
        sourceImage: "/menu-real/acompanhamentos/05-batata-souffle.jpg",
      },
    ],
  },
  {
    id: "pratos-especiais",
    label: "Pratos Especiais",
    items: [
      {
        name: "Lombo de Salmão",
        desc: "Com crosta crocante de pistache, grelhado com aspargos frescos envoltos em prosciutto e purê de mandioquinha.",
        image: "/menu-real/pratos-especiais/01-lombo-de-salmao.jpg",
        sourceImage: "/menu-real/pratos-especiais/01-lombo-de-salmao.jpg",
      },
      {
        name: "Medalhão de Filé Mignon",
        desc: "Grelhado ao molho roti elaborado com cogumelos frescos. Servido com couve crispy e purê de cará com sálvia.",
        image: "/menu-real/pratos-especiais/02-medalhao-de-file-mignon.jpg",
        sourceImage: "/menu-real/pratos-especiais/02-medalhao-de-file-mignon.jpg",
      },
      {
        name: "Stinco de Cordeiro",
        desc: "Corte nobre da paleta assado lentamente no molho roti ao vinho bordeaux. Servido com purê de mandioquinha e cebolas échalote tostadas.",
        image: "/menu-real/pratos-especiais/03-stinco-de-cordeiro.jpg",
        sourceImage: "/menu-real/pratos-especiais/03-stinco-de-cordeiro.jpg",
      },
      {
        name: "Filé Mignon a Parmegiana",
        desc: "Filé mignon empanado coberto com queijo gratinado, molho especial e parmesão. Acompanha arroz e fritas.",
        image: "/menu-real/pratos-especiais/04-file-mignon-a-parmegiana.jpg",
        sourceImage: "/menu-real/pratos-especiais/04-file-mignon-a-parmegiana.jpg",
      },
    ],
  },
  {
    id: "massas-risotos",
    label: "Massas & Risotos",
    items: [
      {
        name: "Risoto de Queijo Brie com Parma",
        desc: "",
        image: "/menu-real/massas-risotos/01-risoto-de-queijo-brie-com-parma.jpg",
        sourceImage: "/menu-real/massas-risotos/01-risoto-de-queijo-brie-com-parma.jpg",
      },
      {
        name: "Sorrentino de Brie ao Molho Negro",
        desc: "Massa fresca artesanal recheada com queijo brie e damasco salteado com manteiga sálvia. Finalizado com pesto de alho negro.",
        image: "/menu-real/massas-risotos/02-sorrentino-de-brie-ao-molho-negro.jpg",
        sourceImage: "/menu-real/massas-risotos/02-sorrentino-de-brie-ao-molho-negro.jpg",
      },
      {
        name: "Risoto ao Funghi e Aspargos",
        desc: "Arroz arbóreo, funghi secchi, cogumelos paris frescos na manteiga, aspargos escalfados, vinho tinto, caldo natural de carne, parmesão e salsa.",
      },
      {
        name: "Risoto Veggie",
        desc: "Arroz arbóreo, açafrão, coração de alcachofra, aspargos escalfados, cogumelos paris frescos no azeite, vinho branco, caldo natural de legumes, parmesão e ervas finas.",
        image: "/menu-real/massas-risotos/04-risoto-veggie.jpg",
        sourceImage: "/menu-real/massas-risotos/04-risoto-veggie.jpg",
      },
      {
        name: "Risoto de Salmão e Alho Poró",
        desc: "Arroz arbóreo, lascas de salmão salteadas na manteiga, alho poró, caldo natural de camarão, vinho branco, parmesão, endro e raspas de limão siciliano.",
      },
    ],
  },
  {
    id: "saladas",
    label: "Saladas",
    items: [
      {
        name: "Salada Caesar",
        desc: "Alface americana, parmesão, croutons crocantes e molho Caesar.",
        image: "/menu-real/saladas/01-caesar.jpg",
        sourceImage: "/menu-real/saladas/01-caesar.jpg",
      },
      {
        name: "Veggie",
        desc: "Mix de folhas verdes, tomate cereja, coração de alcachofra, azeitonas pretas, lâminas de cebola roxa, acompanhada de tiras de falafel e molho de mostarda e mel.",
        image: "/menu-real/saladas/02-veggie.jpg",
        sourceImage: "/menu-real/saladas/02-veggie.jpg",
      },
      {
        name: "Juliana",
        desc: "Alface americana, tomate picado, cenoura ralada, palmito, batata palha e parmesão. Servida com molho da casa.",
        image: "/menu-real/saladas/03-juliana.jpg",
        sourceImage: "/menu-real/saladas/03-juliana.jpg",
      },
    ],
  },
  {
    id: "menu-kids",
    label: "Menu Kids",
    items: [
      {
        name: "Espaguete na Manteiga",
        desc: "Acompanhado de tiras de filé de frango ou tiras de filé mignon.",
        image: "/menu-real/menu-kids/03-file-mignon.jpg",
        sourceImage: "/menu-real/menu-kids/03-file-mignon.jpg",
      },
      {
        name: "Espaguete ao Pomodoro",
        desc: "Acompanhado de tiras de filé de frango ou tiras de filé mignon.",
        image: "/menu-real/menu-kids/02-espaguete-ao-pomodoro.jpg",
        sourceImage: "/menu-real/menu-kids/02-espaguete-ao-pomodoro.jpg",
      },
      {
        name: "Filé Mignon",
        desc: "Arroz branco com tiras de filé mignon e batata frita.",
        image: "/menu-real/menu-kids/03-file-mignon.jpg",
        sourceImage: "/menu-real/menu-kids/03-file-mignon.jpg",
      },
      {
        name: "Filé de Frango",
        desc: "Arroz branco com tiras de filé de frango e batata frita.",
      },
      {
        name: "Smash Burguer",
        desc: "Hambúrguer de Angus (100g) com queijo prato no pão brioche. Servido com batatas fritas.",
        image: "/menu-real/menu-kids/05-smash-burguer.jpg",
        sourceImage: "/menu-real/menu-kids/05-smash-burguer.jpg",
      },
    ],
  },
  {
    id: "sobremesas",
    label: "Sobremesas",
    items: [
      {
        name: "Crostata de Chocolate",
        desc: "Massa crocante e recheio cremoso de chocolate Callebaut® com pistache e um toque de laranja. Finalizado com xerém de pistache, cereja amarena e chantilly.",
        image: "/menu-real/sobremesas/01-crostata-de-chocolate.jpg",
        sourceImage: "/menu-real/sobremesas/01-crostata-de-chocolate.jpg",
      },
      {
        name: "Petit Gateau",
        desc: "",
        image: "/menu-real/sobremesas/02-petit-gateau.jpg",
        sourceImage: "/menu-real/sobremesas/02-petit-gateau.jpg",
      },
      {
        name: "Brownie com Gelato",
        desc: "Brownie de chocolate com gelato e finalização especial.",
        image: "/menu-real/sobremesas/03-brownie-com-gelato.jpg",
        sourceImage: "/menu-real/sobremesas/03-brownie-com-gelato.jpg",
      },
    ],
  },
];

const upscaleMenuPath = (assetPath?: string) => assetPath?.replace("/menu-real/", "/menu-real-hd/");

export const realMenuCategories: MenuCategory[] = baseRealMenuCategories.map((category) => ({
  ...category,
  items: category.items.map((item) => ({
    ...item,
    image: upscaleMenuPath(item.image),
    sourceImage: upscaleMenuPath(item.sourceImage),
  })),
}));
