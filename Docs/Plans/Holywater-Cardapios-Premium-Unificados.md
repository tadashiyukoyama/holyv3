# Plano: Cardápios Premium Unificados

## Fluxo de trabalho
- Estudar o app real antes de mudar qualquer cardápio.
- Trabalhar sobre o código atual em `Source/holywater-reservas`.
- Salvar entre etapas.
- Em cada etapa: implementar, testar, validar, atualizar docs e memória.
- Se aparecer uma decisão de produto ou uma escolha de fonte de imagem, parar e perguntar antes de improvisar.

## Objetivo
Unificar os três cardápios públicos do site - cardápio da casa, cervejaria Holy Water e unidade São Caetano - sob o mesmo padrão visual premium do primeiro cardápio, com fotos reais, leitura limpa e sem links públicos para o site antigo.

## Estado real do app
- `site/client/src/components/MenuSection.tsx` já é a melhor base editorial visual.
- `site/client/src/components/DigitalMenusSection.tsx` ainda precisa ficar no mesmo padrão do primeiro cardápio.
- `site/client/src/data/brewery-beer-menu.ts` mistura algumas imagens boas com outras ainda fracas.
- `site/client/src/data/digital-menus.ts` concentra os dois cardápios digitais que precisam do mesmo tratamento visual.
- `site/client/src/pages/Home.tsx` renderiza os menus na home pública.
- O site antigo será desativado, então nada visível no cliente pode depender dele.

## Etapas

### Etapa 0 - Baseline e referência
- Congelar o estado visual atual dos três cardápios.
- Mapear quais componentes, dados e imagens alimentam cada cardápio.
- Registrar o cardápio da casa como referência visual principal.
- Validar quais textos internos ainda aparecem no cliente.

Validação:
- revisão visual do estado atual.
- inventário dos arquivos envolvidos.

Docs e memória:
- salvar o plano e o checklist.
- registrar o baseline na memória.

### Etapa 1 - Shell único e alternância dos três cardápios
- Criar uma apresentação única para os três cardápios, usando um toggle com três opções.
- Manter o cardápio da casa, a cervejaria e São Caetano no mesmo padrão estrutural.
- Centralizar a troca entre os três sem navegar para fora da página.

Validação:
- alternar entre os três modos sem quebrar layout, scroll ou carregamento.

Docs e memória:
- salvar checkpoint da etapa.

Checkpoint:
- Etapa 1 concluída em 2026-04-17: a Home passou a usar uma vitrine única com três modos no mesmo shell premium, usando o cardápio da casa como base visual.

### Etapa 2 - Imagens em alta qualidade
- Trocar qualquer imagem fraca ou miniatura por fonte original ou versão de maior qualidade.
- Priorizar o acervo real já extraído, evitando thumbnails e pages menores.
- Se alguma imagem não tiver versão boa, parar antes de usar fallback ruim.

Validação:
- conferir carregamento visual e nitidez em desktop e mobile.

Docs e memória:
- registrar a decisão da fonte de imagem usada.

Checkpoint:
- Etapa 2 concluída em 2026-04-17: as cervejas da coleção premium passaram a usar originais do acervo do WordPress, a unidade São Caetano ficou com o rótulo correto, os cards de páginas passaram a usar contenção para preservar a leitura, e o bloco legado da fábrica foi removido da Home.

### Etapa 3 - Padroniza?o visual premium
- Aplicar o mesmo padrão do primeiro card?pio aos outros dois.
- Padronizar hero, grid, cards, sombras, tipografia, espa?amento e overlays.
- Remover textos de bastidor do cliente final.

Valida?o:
- os tr?s card?pios precisam parecer parte da mesma fam?lia visual.

Docs e mem?ria:
- atualizar plano, checklist e mem?ria com o checkpoint.

Checkpoint:
- Etapa 3 conclu?da em 2026-04-17: a vitrine premium foi simplificada, os r?tulos internos vis?veis ao cliente foram removidos, o shell ficou uniforme entre os tr?s modos, e os textos do card?pio ficaram limpos.

### Etapa 4 - Limpeza de legado vis?vel
- Remover qualquer a?o p?blica que leve o cliente ao site antigo.
- Manter refer?ncias hist?ricas apenas no c?digo/dados internos, se forem necess?rias.
- Garantir que o cliente veja s? o card?pio novo dentro do site atual.

Valida?o:
- grep/inspe?o visual para confirmar aus?ncia de links p?blicos antigos.

Docs e mem?ria:
- salvar o checkpoint e registrar a remo?o de legado vis?vel.

Checkpoint:
- Etapa 4 conclu?da em 2026-04-17: os links p?blicos para o site antigo foram removidos da vitrine premium, o shell passou a depender s? da experi?ncia nova, e não ficou nenhuma a?o vis?vel apontando para o legado.

### Etapa 5 - Responsividade e smoke
- Testar os três cardápios em desktop, tablet e mobile.
- Conferir se as imagens continuam legíveis e se o toggle funciona bem.
- Rodar `check`, `build` e smoke visual no navegador.

Validação:
- não pode haver overflow, corte de conteúdo ou quebra de navegação.

Docs e memória:
- salvar o resultado do smoke.

### Etapa 6 - Deploy e publicação
- Publicar a versão final na VPS.
- Confirmar que o bundle novo entrou no site público.
- Validar que os três cardápios aparecem com o mesmo padrão.

Validação:
- build remoto ativo.
- smoke no site publicado.

Docs e memória:
- marcar a etapa como concluída.

## Critério de conclusão
- Os três cardápios usam o mesmo padrão visual premium.
- O toggle entre os três fica claro e estável.
- Não existe link público para o site antigo.
- As imagens estão em qualidade adequada.
- O site passa em `check`, `build` e smoke visual.
- Plano, checklist e memória ficam atualizados.
