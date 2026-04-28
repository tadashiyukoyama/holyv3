export type ScsMenuItem = {
  name: string;
  desc: string;
  image?: string;
};

export type ScsMenuCategory = {
  id: string;
  label: string;
  subtitle: string;
  items: ScsMenuItem[];
};

const localImage = (path: string) => `/menu-real/${path}`;
const pageCover = (file: string) => localImage(`scs-pages/${file}`);
const item = (name: string, desc: string, image?: string): ScsMenuItem => (image ? { name, desc, image } : { name, desc });

export const scsPremiumCategories: ScsMenuCategory[] = [
  {
    id: "drinks-autorais",
    label: "Drinks autorais",
    subtitle: "Nosso xarope é feito na casa com frutas naturais, exceto maçã verde.",
    items: [
      item(
        "1898",
        "Rum, xarope artesanal de morango, licor fino triple sec, suco de limão, espuma de gengibre e hortelã.",
        pageCover("autorais-gin.webp"),
      ),
      item(
        "Butterfly",
        "Gin, infusão de chá azul, água de flor de laranjeira, mix de limões, espuma de baunilha e laranja caramelizada.",
      ),
      item(
        "Chillimango",
        "Tequila Jose Cuervo Gold, purê artesanal de manga, mel e especiarias e mix de limões. Servido com borda de sal e chilli.",
      ),
      item(
        "Honeygin",
        "Gin, infusão de ameixas vermelhas, mel e especiarias feito na casa, xarope de menta, suco de limão e espuma de gengibre.",
      ),
    ],
  },
  {
    id: "gin-tonica",
    label: "Gin tônica",
    subtitle: "Nosso xarope é feito na casa com frutas naturais, exceto maçã verde.",
    items: [
      item("Cucumber", "Gin, água tônica, limão siciliano, pepino e zimbro.", pageCover("autorais-gin.webp")),
      item("Hibisco com Especiarias", "Gin, água tônica, hibisco e xarope de hibisco feito na casa."),
      item("Limão Siciliano", "Gin, água tônica, limão siciliano, ginger e hortelã."),
      item(
        "Morango",
        "Gin, água tônica, morangos frescos, xarope de morango artesanal feito na casa, limão siciliano e canela.",
      ),
      item("Tradicional", "Gin, água tônica, limão taiti, limão siciliano, zimbro e alecrim."),
      item(
        "Tropical Holy Water",
        "Gin, Red Bull tropical, xarope de maracujá com especiarias feito na casa e laranja bahia.",
      ),
    ],
  },
  {
    id: "caipirinhas",
    label: "Caipirinhas",
    subtitle: "Frutas naturais.",
    items: [
      item("Caipirinha de Abacaxi", "Abacaxi, hortelã, limão siciliano e açúcar.", pageCover("caipirinhas.webp")),
      item("Caipirinha de Lima da Pérsia com Abacaxi", "Lima da Pérsia, abacaxi, hortelã e açúcar."),
      item("Caipirinha de 3 Limões", "Limões taiti, siciliano e lima da Pérsia e açúcar."),
      item("Caipirinha de Maracujá", "Maracujá, pimenta dedo de moça e açúcar."),
      item("Caipirinha de Morango", "Morango, manjericão e açúcar."),
      item("Caipirinha de Morango com Gengibre", "Morango, gengibre, maracujá e açúcar."),
      item("Caipirinha de Tangerina", "Tangerina, limão siciliano, manjericão e açúcar."),
      item("Caipirinha Tradicional", "Limão taiti, açúcar e gelo."),
      item("Caipirinha de Uva", "Uva verde, uva roxa, manjericão e açúcar."),
    ],
  },
  {
    id: "cocktails-classicos",
    label: "Cocktails clássicos",
    subtitle: "Ícones da coquetelaria em versão Holy Water.",
    items: [
      item("Aperol Spritz Italiano", "Aperol, espumante, zest de laranja e splash de água com gás.", pageCover("cocktails.webp")),
      item("Aperol Spritz Italiano com Cerveja APA", "Aperol, cerveja APA e zest de laranja."),
      item("Basil Smash Gin", "Gin, suco de limão siciliano, xarope de açúcar e manjericão."),
      item("Bloody Mary", "Vodka, suco de tomate, suco de limão, molho inglês, tabasco e sal temperado com mix de pimentas."),
      item("Boulevardier", "Bitter italiano Campari, bourbon, vermouth rosso e zest de laranja."),
      item("Carajillo", "Café expresso gelado com Licor 43."),
      item("Bloody Mary", "Vodka, suco de tomate, suco de limão, molho inglês, tabasco e sal temperado com mix de pimentas."),
      item("Dry Martini Holy Water", "Gin Hendricks, vermouth Noilly Prat e azeitonas verdes."),
      item("Expresso Martini", "Vodka Absolut, café expresso, xarope de café da casa aromatizado com laranja bahia."),
      item("Fitzgerald", "Gin, angostura bitter, suco de limão, xarope de açúcar e gelo."),
      item("Manhattan", "Bourbon, vermouth Carpano clássico, angostura bitter e cereja marrasquino."),
      item("Margarita Blue", "Tequila, triple sec, curaçao blue, suco de limão siciliano, suco de limão taiti e gelo."),
      item("Margarita Tradicional", "Tequila, triple sec, suco de limão siciliano, suco de limão taiti e gelo."),
      item("Mojito", "Rum, água com gás, limão, hortelã e açúcar."),
      item("Moscow Mule", "Vodka, limão taiti, xarope de açúcar, espuma de gengibre, refrigerante de gengibre e angostura bitter."),
      item("Negroni", "Bitter italiano Campari, gin, vermouth Carpano clássico e zest de laranja."),
      item(
        "Negroni Defumado HW",
        "Bitter italiano Campari, gin, vermouth Carpano clássico e zest de laranja defumado com canela em pau.",
      ),
      item("Old Cuban", "Rum envelhecido, espumante, mix de limão e hortelã."),
      item("Old Fashioned", "Bourbon, angostura bitter, zest de laranja, cereja marrasquino, açúcar e gelo."),
      item("Rabo de Galo - Releitura HW", "Cachaça envelhecida, vermouth rosso, Cynar e Jägermeister."),
      item("Penicilin", "Whisky bourbon, suco de limão siciliano, goma de gengibre, mel e gelo."),
      item("Piña Colada", "Rum Bacardi, purê artesanal de abacaxi com coco feito na casa."),
      item("Whiskey Sour", "Bourbon, suco de limão, aquafaba e angostura bitter."),
    ],
  },
  {
    id: "soft-drinks",
    label: "Soft drinks",
    subtitle: "Frutas naturais.",
    items: [
      item("Sucos Especiais", "Frutas vermelhas, Pink lemonade, laranja e morango e chá matte com limão.", pageCover("soft-drinks.webp")),
      item("Suco de Tomate Temperado", "Suco de tomate com tempero especial."),
      item("Sodas Italianas", "Gengibre, limão siciliano, maçã verde ou morango."),
    ],
  },
  {
    id: "nao-alcoolicos",
    label: "Não alcoólicos",
    subtitle: "Frutas naturais.",
    items: [
      item("Água Jarra 500ml", "Natural ou gaseificada.", pageCover("soft-drinks.webp")),
      item("Sucos Naturais", "Abacaxi, abacaxi com hortelã, laranja, limão, maracujá ou morango."),
      item("Suco de Uva Integral (Kids)", "Opção integral para o público infantil."),
      item("Água Tônica Schweppes", "Original ou sem açúcar."),
      item("Refrigerante", "Coca-Cola, Guaraná, Schweppes Citrus e Sprite."),
      item("Heineken Zero", "Cerveja sem álcool."),
      item("Energético (Red Bull)", "Original ou sem açúcar."),
      item("Café Nespresso", "Espresso Nespresso."),
    ],
  },
  {
    id: "destilados",
    label: "Destilados",
    subtitle: "Whiskies, vodkas, cachaças e licores.",
    items: [
      item("J. Walker Red Label", "Whisky escocês clássico para dose ou garrafa.", pageCover("destilados.webp")),
      item("J. Walker Black Label", "Whisky escocês equilibrado e encorpado."),
      item("J. Walker Double Black", "Whisky escocês de perfil intenso."),
      item("J. Walker Gold Label Reserve", "Whisky escocês para dose ou garrafa."),
      item("Gentleman Jack", "Bourbon filtrado em carvão, suave e aromático."),
      item("Dewars 12 anos", "Blended Scotch whisky envelhecido."),
      item("Bulleit", "Bourbon americano de perfil seco e robusto."),
      item("Smirnoff", "Vodka clássica para coquetelaria e dose."),
      item("Absolut", "Vodka sueca com perfil limpo e versátil."),
      item("Grey Goose", "Vodka premium de perfil refinado."),
      item("Weber Haus Extra Premium", "Cachaça premium para apreciadores."),
      item("Artesanal Prata", "Cachaça artesanal cristalina para dose."),
      item("Artesanal Ouro", "Cachaça artesanal ouro para dose."),
      item("Licor 43", "Licor espanhol cremoso e aromático."),
      item("Amarula", "Licor cremoso com notas de fruta e caramelo."),
      item("Baileys", "Licor cremoso irlandês."),
      item("Cointreau", "Licor de laranja para coquetelaria."),
      item("Drambuie", "Licor escocês de whisky, mel e especiarias."),
      item("Jagermeister", "Licor alemão herbáceo e intenso."),
    ],
  },
  {
    id: "aperitivos",
    label: "Aperitivos",
    subtitle: "Campari, aperol, rum, tequila e gin.",
    items: [
      item("Campari", "Bitter italiano de amargor marcante.", pageCover("destilados.webp")),
      item("Aperol", "Bitter leve e cítrico para spritz."),
      item("Steinhäger Schlichte", "Destilado alemão aromático com zimbro."),
      item("Rum Bacardi Carta Branca", "Rum branco clássico para coquetéis."),
      item("Tequila José Cuervo Ouro", "Tequila clássica para shots e drinks."),
      item("Gin Hendricks", "Gin premium de perfil botânico."),
    ],
  },
  {
    id: "petiscos-entradas",
    label: "Petiscos e entradas",
    subtitle: "Clássicos da casa em porções para compartilhar.",
    items: [
      item(
        "Picolé Crocante de Cupim",
        "Desfiado com mandioca no palito. Servido com molho da casa (4 unidades).",
        localImage("entradas/01-picole-de-cupim.jpg"),
      ),
      item(
        "Saudosa Maloca",
        "Bolinho de milho verde e parmesão coberto com carne seca e catupiry. Servido com molho da casa (6 unidades).",
        localImage("entradas/02-saudosa-maloca.jpg"),
      ),
      item(
        "Pastéis de Camarão",
        "Recheio de camarão ao tempero especial da HW. Servido com molho da casa (6 unidades).",
        localImage("entradas/03-pasteis-de-camarao.jpg"),
      ),
      item(
        "Pastéis de Queijo Meia-Cura",
        "Com alho frito e orégano. Servido com molho da casa (6 unidades).",
        localImage("entradas/04-pasteis-de-queijo-meia-cura.jpg"),
      ),
      item(
        "Coxinha de Frango sem Massa",
        "Crocante por fora e cremosa por dentro. Servida com molho da casa (6 unidades).",
        localImage("entradas/05-coxinha-de-frango-sem-massa.jpg"),
      ),
      item("Bolinho de Bacalhau", "Bacalhau desfiado, batata e azeite (6 unidades).", localImage("entradas/06-bolinho-de-bacalhau.jpg")),
      item("Dadinho de Tapioca", "Acompanha geleia agridoce da casa (08 unidades).", localImage("entradas/07-dadinho-de-tapioca.jpg")),
      item(
        "Arancini Caprese",
        "Bolinho de risoto recheado com mussarela e parmesão. Servido com molho pesto e passata de tomate (6 unidades).",
        localImage("entradas/08-arancini-caprese.jpg"),
      ),
      item("Bruschetta de Búfala", "Pão de fermentação natural c/ levedura de nossa cerveja lager, coberto com a suave e cremosa mussarela de búfala, molho de tomates frescos e manjericão. (4 unidades)."),
      item("Burrata", "Mozzarella cremosa de búfala, casca levemente firme, recheio cremoso, com tomates frescos, molho pesto e folhas de rúcula. Servido com pão de fermentação natural c/ levedura de nossa cerveja lager."),
      item(
        "Carpaccio de Carne",
        "Coberto com molho de mostarda e alcaparras, queijo parmesão e rúcula fresca. Servido com fatias de pães de fermentação natural com levedura de nossa cerveja lager.",
        localImage("entradas/10-carpaccio-de-carne.jpg"),
      ),
      item(
        "Steak Tartare",
        "Filet mignon picado na ponta da faca com tempero HW. Servido com fatias de pães de fermentação natural com levedura de nossa cerveja lager.",
        localImage("entradas/11-steak-tartare.jpg"),
      ),
      item("Fish & Chips", "Tradicional prato londrino, peixe branco empanado crocante acompanhado de batata rústica e molho da casa."),
      item(
        "Filé Zóla",
        "Iscas de filé mignon com molho cremoso de gorgonzola servido separado. Acompanhado de crispy de cebola e fatias de pães de fermentação natural com levedura de nossa cerveja lager.",
        localImage("entradas/13-file-zola.jpg"),
      ),
      item("Parrillada", "Chapa de picanha, linguiça, frango, vinagrete e fatias de pães de fermentação natural com levedura de nossa cerveja lager."),
      item(
        "Mix de Linguiça Artesanal",
        "Mix de linguiça artesanal calabresa pura, toscana pura e toscana orégano e queijo. Acompanhado de chimichurri e fatias de pães de fermentação natural com levedura de nossa cerveja lager.",
        localImage("entradas/14-mix-de-linguica-artesanal.jpg"),
      ),
      item(
        "Torresmo de Barriga de Porco",
        "Preparado assado na casa, depois frito e crocante.",
        localImage("entradas/09-torresmo-de-barriga-de-porco.jpg"),
      ),
      item("Batata Rústica", "Batata cremosa e saborosa.", localImage("entradas/15-batatas-rusticas.jpg")),
    ],
  },
  {
    id: "carnes-especiais",
    label: "Grelhados",
    subtitle: "Escolha 2 acompanhamentos. Serve 2 a 3 pessoas.",
    items: [
      item("Tornedor de Mignon", "Parte mais nobre do filé mignon, com máxima suculência e maciez.", pageCover("grelhados.jpg")),
      item("Baby Beef", "Muito macio e saboroso, proveniente do coração do alcatra."),
      item(
        "Bife Ancho Angus",
        "Muito suculento e macio, graças ao marmoreio superior. Retirado da parte dianteira do contra filé, é considerado por especialistas um dos melhores cortes bovinos.",
        localImage("carnes-especiais/01-bife-ancho-angus.jpg"),
      ),
      item(
        "Bife de Chorizo Angus",
        "Extraído da parte dianteira do contra filé bovino, vizinho do bife ancho e da alcatra. Possui uma camada concentrada de gordura lateral e ideal marmoreio.",
      ),
      item(
        "Ojo del Bife Angus",
        "Apresenta uma camada de gordura no meio, que garante maciez, suculência e sabor intenso.",
        localImage("carnes-especiais/02-ojo-del-bife-angus.jpg"),
      ),
      item(
        "Maminha Angus",
        "Textura macia e sabor suave, corte nobre e mais macio do alcatra.",
      ),
      item(
        "Picanha Angus",
        "Macia, com sabor autêntico, extremamente marmorizada e com capa de gordura na medida para acentuar seu sabor e suculência.",
        localImage("carnes-especiais/04-picanha-angus.jpg"),
      ),
      item(
        "Fraldinha Red Angus",
        "Também chamada de vacio, é um corte da parte traseira, perto das costelas. Muito apreciado pelos amantes de carne vermelha pela sua suculência e sabor.",
        localImage("carnes-especiais/05-fraldinha-red-angus.png"),
      ),
      item(
        "Posta de Salmão",
        "Grelhada na perfeição é uma opção leve e saborosa.",
        localImage("pratos-especiais/01-lombo-de-salmao.jpg"),
      ),
    ],
  },
  {
    id: "steak",
    label: "Steak",
    subtitle: "Individual.",
    items: [
      item("Baby Beef", "Muito macio e saboroso, proveniente do coração do alcatra.", pageCover("steak.jpg")),
      item(
        "Bife Ancho Angus",
        "Muito suculento e macio, graças ao marmoreio superior. Retirado da parte dianteira do contra filé, é considerado por especialistas um dos melhores cortes bovinos.",
        localImage("carnes-especiais/01-bife-ancho-angus.jpg"),
      ),
      item(
        "Bife de Chorizo Angus",
        "Extraído da parte dianteira do contra filé bovino, vizinho do bife ancho e da alcatra. Possui uma camada concentrada de gordura lateral e ideal marmoreio.",
      ),
      item("Maminha Angus", "Textura macia e sabor suave, corte nobre e mais macio do alcatra."),
      item(
        "Picanha Angus",
        "Macia, com sabor autêntico, extremamente marmorizada e com capa de gordura na medida para acentuar seu sabor e suculência.",
        localImage("carnes-especiais/04-picanha-angus.jpg"),
      ),
      item(
        "Fraldinha Red Angus",
        "Também chamada de vacio, é um corte da parte traseira, perto das costelas. Muito apreciado pelos amantes de carne vermelha pela sua suculência e sabor.",
        localImage("carnes-especiais/05-fraldinha-red-angus.png"),
      ),
      item("1/2 Costelinha de Porco", "Deliciosa costelinha de porco com molho barbecue especial.", localImage("carnes-especiais/07-costelinha-de-porco.jpg")),
      item(
        "Posta de Salmão",
        "Grelhada na perfeição é uma opção leve e saborosa.",
        localImage("pratos-especiais/01-lombo-de-salmao.jpg"),
      ),
    ],
  },
  {
    id: "acompanhamentos",
    label: "Acompanhamentos",
    subtitle: "Guarnições e adicionais para fechar a mesa.",
    items: [
      item("Arroz Branco", "Arroz soltinho e saboroso.", pageCover("acompanhamentos.jpg")),
      item("Arroz Biro Biro", "Arroz branco, bacon, ovo, salsinha e batata palha.", localImage("acompanhamentos/01-arroz-biro-biro.jpg")),
      item("Arroz com Brócolis", "Arroz branco com brócolis."),
      item("Farofa Especial do Holy", "Farinha de mandioca grossa com cebola tostada e bacon.", localImage("acompanhamentos/02-farofa-especial-do-holy.jpg")),
      item("Farofa Crocante de Banana", "Farinha panco, pimenta de cheiro e banana.", localImage("acompanhamentos/03-farofa-crocante-de-banana.jpg")),
      item("Legumes ao Vapor", "Seleção de legumes."),
      item("Cesta de Fatias de Pães Holy Water", "Pão especial artesanal fermentado com a levedura da nossa cerveja."),
      item("Batata Rústica", "Batata cremosa e saborosa.", localImage("acompanhamentos/04-batata-assada-rustica.jpg")),
      item("Batata Palito Frita", "Batata frita crocante e saborosa."),
    ],
  },
  {
    id: "pratos-especiais",
    label: "Pratos especiais",
    subtitle: "Receitas de destaque com acabamento premium.",
    items: [
      item(
        "Medalhão de Filé Mignon",
        "Grelhado ao molho roti elaborado com cogumelos frescos. Servido com couve crispy e purê de cará com sálvia.",
        localImage("pratos-especiais/02-medalhao-de-file-mignon.jpg"),
      ),
      item(
        "Salmão com Crosta de Pistache",
        "Lombo de salmão grelhado coberto com crosta de pistache, aspargos frescos envoltos em prosciutto e purê de mandioquinha.",
        localImage("pratos-especiais/01-lombo-de-salmao.jpg"),
      ),
      item(
        "Filé Mignon à Parmegiana",
        "Filé mignon empanado coberto com queijo gratinado, molho especial e parmesão. Acompanha arroz e fritas.",
        localImage("pratos-especiais/04-file-mignon-a-parmegiana.jpg"),
      ),
      item(
        "Costelinha Barbecue",
        "Deliciosa costelinha de porco com molho barbecue especial. Acompanha arroz e fritas. Serve 2 a 3 pessoas.",
        localImage("scs-pages/costelinha-barbecue.jpg"),
      ),
    ],
  },
  {
    id: "massas-risotos",
    label: "Massas e risotos",
    subtitle: "Texturas cremosas e pratos para compartilhar.",
    items: [
      item("Risoto de Queijo Brie e Parma", "Arroz arbóreo, caldo natural, queijo brie, crispy de prosciutto e parmesão.", pageCover("massas-risotos.jpg")),
      item(
        "Risoto ao Funghi e Aspargos",
        "Arroz arbóreo, funghi secchi, cogumelos paris frescos na manteiga, aspargos escalfados, caldo natural e parmesão.",
        localImage("massas-risotos/03-risoto-ao-funghi-e-aspargos.jpg"),
      ),
      item(
        "Risoto de Salmão e Alho Poró",
        "Arroz arbóreo, lascas de salmão salteadas na manteiga, alho poró, caldo natural e parmesão.",
        localImage("massas-risotos/05-risoto-de-salmao-e-alho-poro.jpg"),
      ),
      item("Fettuccine a Carbonara", "Receita tradicional italiana que leva bacon, ovos e queijo parmesão."),
      item(
        "Spaghetti al Pomodoro",
        "Um clássico da cozinha italiana com o toque do chefe, molho pomodoro, stracciatela e pesto genovese.",
      ),
      item("Ravioli de Carne ao Sugo", "Massa fresca recheada com carne, molho vermelho e manjericão."),
      item("Nhoque ao Gorgonzola", "Nhoque de batata ao molho cremoso de queijo gorgonzola."),
    ],
  },
  {
    id: "vegetarianos",
    label: "Vegetarianos",
    subtitle: "Opções sem carne e bem servidas.",
    items: [
      item(
        "Arancini Caprese",
        "Bolinho de risoto recheado com mussarela e parmesão. Acompanhado de molho pesto e passata de tomate (6 unidades).",
        localImage("entradas/08-arancini-caprese.jpg"),
      ),
      item("Batata Rústica", "Batata cremosa e saborosa.", localImage("entradas/15-batatas-rusticas.jpg")),
      item("Dadinho de Tapioca", "Acompanha geleia agridoce. (08 unidades).", localImage("entradas/07-dadinho-de-tapioca.jpg")),
      item("Bruschetta de Búfala", "Pão de fermentação natural c/ levedura de nossa cerveja lager, coberto com a suave e cremosa mussarela de búfala, molho de tomates frescos e manjericão. (4 unidades)."),
      item("Burrata", "Mozzarella cremosa de búfala, casca levemente firme, recheio cremoso, com tomates frescos, molho pesto e folhas de rúcula. Servido com pão de fermentação natural c/ levedura de nossa cerveja lager."),
      item("Pastéis de Queijo Meia-Cura", "Com alho frito e orégano. (6 unidades).", localImage("entradas/04-pasteis-de-queijo-meia-cura.jpg")),
      item("Veggie Burguer", "Falafel burguer, queijo prato e molho de cebola caramelizada no pão pretzel. Acompanha batata frita com um toque de lemon pepper.", localImage("hamburgueres/08-veggie-burguer.jpg")),
      item("Spaghetti al Pomodoro", "Um clássico da cozinha italiana com o toque do chefe, molho pomodoro, stracciatela e pesto genovese."),
      item(
        "Risoto ao Funghi e Aspargos",
        "Arroz arbóreo, funghi secchi, cogumelos paris frescos na manteiga, aspargos escalfados, caldo natural e parmesão.",
        localImage("massas-risotos/03-risoto-ao-funghi-e-aspargos.jpg"),
      ),
    ],
  },
  {
    id: "hamburgueres",
    label: "Hambúrgueres/Lanches",
    subtitle: "Hambúrgueres e lanches da casa.",
    items: [
      item(
        "Clássico",
        "Hambúrguer de Angus (180g), queijo prato, tomate fatiado, fatias de cebola roxa, picles suave, alface e maionese especial no pão pretzel. Acompanha batata frita com um toque de lemon pepper.",
        localImage("hamburgueres/02-classico.jpg"),
      ),
      item(
        "Do Holy",
        "Hambúrguer de Angus (180g), queijo prato, fatias de bacon, cogumelos Paris na manteiga e mostarda de ervas no pão pretzel. Acompanha batata frita com um toque de lemon pepper.",
        localImage("hamburgueres/03-do-holy.jpg"),
      ),
      item(
        "Normandia",
        "Hambúrguer de Angus (180g), fatias de bacon e queijo prato, queijo brie empanado e molho de cebola caramelizada servido no pão pretzel. Acompanha batata frita com um toque de lemon pepper.",
        localImage("hamburgueres/05-normandia.jpg"),
      ),
      item(
        "Holy Picanha",
        "Hambúrguer de Picanha (180g), queijo prato, bacon crispy, cebola flambada e maionese no pão pretzel. Acompanha batata frita com um toque de lemon pepper.",
        localImage("hamburgueres/06-holy-picanha.jpg"),
      ),
      item(
        "Veggie Burguer",
        "Falafel burguer, queijo prato, tomate fatiado, alface e molho de cebola caramelizada no pretzel. Acompanha batata frita com um toque de lemon pepper.",
        localImage("hamburgueres/08-veggie-burguer.jpg"),
      ),
      item(
        "Choripan",
        "Típico na Argentina e Uruguai, linguiça especial toscana com orégano e queijo, queijo prato, vinagrete e chimichurri no pão ciabatta. Acompanha batata frita com um toque de lemon pepper.",
      ),
    ],
  },
  {
    id: "saladas",
    label: "Saladas",
    subtitle: "Frescor e equilíbrio em receitas completas.",
    items: [
      item(
        "Francesa",
        "Mix de folhas, tomate cereja, coração de alcachofra, azeitonas pretas, lâminas de cebola roxa, crispy de prosciutto e nozes. Servida com molho de mostarda e mel.",
        localImage("saladas/01-francesa.jpg"),
      ),
      item(
        "Juliana",
        "Alface americana, tomate picado, cenoura ralada, palmito, batata palha e parmesão. Servida com molho da casa.",
        localImage("saladas/03-juliana.jpg"),
      ),
      item(
        "Caprese",
        "Fatiadas de tomate, mussarela de búfala, folhas de rúcula, molho pesto e manjericão fresco.",
      ),
      item(
        "Veggie c/ Falafel",
        "Mix de folhas verdes, tomate cereja, coração de alcachofra, azeitonas pretas, lâminas de cebola roxa, acompanhada de tiras de falafel e molho de mostarda e mel.",
        localImage("saladas/02-veggie.jpg"),
      ),
      item(
        "Caesar c/ Frango Grelhado",
        "Alface americana, croutons, queijo parmesão ralado e tiras de frango grelhado, com molho caesar Holy Water.",
        localImage("saladas/04-do-holy.jpg"),
      ),
    ],
  },
  {
    id: "sobremesas",
    label: "Sobremesas",
    subtitle: "Final doce para a experiência da mesa.",
    items: [
      item(
        "Crostata de Chocolate",
        "Massa crocante e recheio cremoso de chocolate Callebaut® com pistache e um toque de laranja.",
        localImage("sobremesas/01-crostata-de-chocolate.jpg"),
      ),
      item("Petit Gateau", "Clássica sobremesa francesa, bolo de chocolate consistente por fora e cremoso por dentro, servido com sorvete de baunilha francesa."),
      item("Banoffee", "Massa crocante, banana caramelizada, doce de leite argentino La Sereníssima®, chantilly com toque de cacau."),
      item("Brownie", "Brownie da casa, servido com sorvete de baunilha francesa e calda de chocolate."),
      item("Gelato de Baunilha", "Gelato clássico de baunilha.", pageCover("sobremesas.jpg")),
    ],
  },
];
