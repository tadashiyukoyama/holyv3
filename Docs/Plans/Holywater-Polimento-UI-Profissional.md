# Polimento UI Profissional

## Objetivo
Refinar toda a interface do app com base no estado real capturado no browser, sem mexer em regra de negocio, banco ou integrações. A meta e deixar o painel com leitura executiva, ritmo visual consistente, hierarquia clara e acabamento de produto pronto para uso diario do gerente.

## Base real do trabalho
Audit visual realizado nas rotas principais com browser real, desktop e mobile.

Capturas de referencia:
- Desktop: [dashboard](D:\HolywaterJundiai\Temp\ui-audit-auth\dashboard.png), [mesas](D:\HolywaterJundiai\Temp\ui-audit-auth\mesas.png), [reservas](D:\HolywaterJundiai\Temp\ui-audit-auth\reservas.png), [fila](D:\HolywaterJundiai\Temp\ui-audit-auth\fila.png), [clientes](D:\HolywaterJundiai\Temp\ui-audit-auth\clientes.png), [cupons](D:\HolywaterJundiai\Temp\ui-audit-auth\cupons.png), [atendimento](D:\HolywaterJundiai\Temp\ui-audit-auth\atendimento.png), [suporte](D:\HolywaterJundiai\Temp\ui-audit-auth\suporte.png), [configuracoes](D:\HolywaterJundiai\Temp\ui-audit-auth\configuracoes.png), [eventos](D:\HolywaterJundiai\Temp\ui-audit-auth\eventos.png), [notfound](D:\HolywaterJundiai\Temp\ui-audit-auth\notfound.png)
- Mobile: [dashboard](D:\HolywaterJundiai\Temp\ui-audit-auth-mobile\dashboard.png), [mesas](D:\HolywaterJundiai\Temp\ui-audit-auth-mobile\mesas.png), [atendimento](D:\HolywaterJundiai\Temp\ui-audit-auth-mobile\atendimento.png), [configuracoes](D:\HolywaterJundiai\Temp\ui-audit-auth-mobile\configuracoes.png)

## Estado de execucao
- Etapa 1 concluida: sistema visual compartilhado criado e Dashboard refinado.
- Validacao da etapa 1 concluida com `cmd /c npm run check`, `cmd /c npm run build` e smoke visual real em desktop e mobile.
- Etapa 2 concluida: familia operacional padronizada com header, metric cards, empty states e cards mais consistentes.
- Validacao da etapa 2 concluida com `cmd /c npm run check`, `cmd /c npm run build` e smoke visual real em desktop e mobile.
- Etapa 3 concluida: atendimento, suporte e configuracoes agora seguem a mesma hierarquia executiva e foram validados em desktop e mobile.
- Validacao da etapa 3 concluida com `cmd /c npm run check`, `cmd /c npm run build` e smoke visual real em desktop e mobile.
- Etapa 4 concluida: overflow horizontal ficou zerado em desktop, tablet e mobile; o foco do toggle da sidebar voltou a ser visivel.
- Etapa 5 concluida: `cmd /c npm run check`, `cmd /c npm run build` e o smoke visual final passaram.
- Proxima etapa: nenhuma; plano concluido.

## Visual audit summary
- `Login` e `NotFound` ja foram elevados e servem como baseline de acabamento.
- `Dashboard` ainda esta util, mas continua com cara de snapshot funcional e precisa de linguagem mais executiva.
- `Mesas` e a tela mais densa e mais critica para refinamento; no mobile ela empilha bastante e o mapa fica pesado de ler.
- `Reservas` funciona bem, mas ainda parece lista tecnica e nao painel de operacao com decisao rapida.
- `Fila` esta correta, mas a superficie visual e pequena demais quando vazia.
- `Clientes` e `Eventos` estao coerentes funcionalmente, porem usam uma linguagem visual basica e pouco memoravel.
- `Cupons` e legivel, mas ainda muito neutro para um painel de gerencia.
- `Atendimento` tem muita informacao util, mas o volume visual e alto e a pagina precisa respirar melhor em mobile e desktop.
- `Suporte` funciona, mas a dupla ferramentas + chat pede um tratamento mais premium e mais claro de estado.
- `Configuracoes` concentra muita coisa e precisa de melhor ritmo, agrupamento e foco nas acoes principais.

## Direcao visual
- Manter a identidade light premium ja adotada no shell.
- Reforcar hierarquia com titulo, subtitulo, acao primaria e superficie principal em toda pagina.
- Reduzir variacao visual entre paginas operacionais.
- Usar mais consistencia em radius, sombra, borda, densidade e alinhamento.
- Preservar legibilidade em desktop, tablet e mobile sem overflow horizontal.
- Evitar layout genérico de card isolado com muito espaco vazio sem proposito.
- Priorizar surfaces executivas: resumo no topo, acao clara, lista objetiva, empty state util, feedback visual imediato.

## Escopo desta entrega
### Entra
- Refinar shell e navegação onde ainda houver inconsistencias com o restante das telas.
- Criar ou padronizar componentes compartilhados de pagina: header, action bar, section card, stat card, empty state e badge/status.
- Polir `Dashboard` para ficar como resumo executivo do sistema.
- Polir `Mesas`, `Reservas` e `Fila` como familia operacional do dia a dia.
- Polir `Clientes`, `Eventos` e `Cupons` para terem o mesmo ritmo e peso visual.
- Polir `Atendimento`, `Suporte` e `Configuracoes` para melhorar leitura, densidade e fluxo de operacao.
- Ajustar responsividade, contraste, foco, hover e comportamento de scroll.
- Atualizar docs, checklist e memoria ao fim de cada etapa.

### Fica fora
- Alterar regras de negocio.
- Mudar banco de dados ou contratos de API.
- Reescrever integracoes de canais.
- Criar telas novas fora do fluxo existente.
- Trocar o design system inteiro.

## Padrao de trabalho
- A cada etapa: implementar, testar, validar, registrar resultado e salvar memoria.
- Nao considerar uma pagina pronta se ela estiver visualmente aceitavel mas semanticamente confusa.
- Se a alteracao de UI puder induzir erro operacional, ela nao entra sem ajuste de estado, copia e feedback.
- O plano deve manter o app funcional enquanto o acabamento evolui.

## Etapas

### Etapa 0 - Baseline visual consolidado
Status: concluida na analise real.

O que esta validado:
- Shell geral, login e 404 ja tem acabamento mais forte.
- O app foi auditado em desktop e mobile nas rotas principais.
- O inventario visual foi capturado com screenshots reais.

O que fica como referencia:
- Login e NotFound sao baseline de apresentacao.
- Dashboard, Mesas e Atendimento sao as telas mais importantes para continuar a direcao visual.

### Etapa 1 - Sistema visual compartilhado e Dashboard
O que muda:
- Criar ou normalizar as superfícies compartilhadas que vao reduzir divergencia entre paginas.
- Ajustar dashboard para ficar mais executivo, com melhor hierarquia dos KPIs e menos cara de tela tecnica.
- Padronizar top bars, section headers, action bars, summaries e empty states que se repetem em varias paginas.

Como testar:
- Abrir dashboard em desktop e mobile.
- Conferir se os cards, badges e blocos seguem a mesma linguagem do shell.
- Verificar se a pagina respira melhor e se o CTA fica claro.

Como validar:
- O dashboard passa confiança e mostra situacao operacional sem ruido.
- O sistema visual compartilhado fica pronto para ser repetido nas demais paginas.

Atualizacoes obrigatorias:
- Registrar no checklist o padrao de header, surface e empty state.
- Atualizar memoria com o sistema visual adotado.

### Etapa 2 - Familia operacional do dia a dia
Status: concluida.

Alvo:
- `Mesas`
- `Reservas`
- `Fila`
- `Clientes`
- `Eventos`
- `Cupons`

O que muda:
- Padronizar listas, cards, filtro, empty state, acoes primarias e ações de manutencao.
- Diminuir divergencia visual entre telas de CRUD e telas de operacao.
- Melhorar leitura rapida de status, data, hora, quantidade e acao.
- Refinar a tela de mesas para que o mapa nao seja a unica protagonista em telas pequenas.
- Melhorar a lista de reservas para que a decisao visual seja mais rapida e mais clara.
- Dar mais peso ao empty state da fila.

Como testar:
- Navegar por cada pagina em desktop e mobile.
- Conferir estados vazios, listas com itens, acao primaria, acao de edicao e acao destrutiva.
- Validar se a lista continua legivel com pouco ou muito dado.

Como validar:
- As seis telas parecem parte do mesmo produto.
- A informacao importante fica na frente e as acoes nao competem com o conteudo.

Atualizacoes obrigatorias:
- Registrar qualquer ajuste estrutural no checklist.
- Salvar memoria com os componentes compartilhados ou padrao de repeticao adotado.

O que ficou validado:
- `Mesas`, `Reservas`, `Fila`, `Clientes`, `Eventos` e `Cupons` agora compartilham a mesma leitura visual.
- Desktop e mobile foram validados com as telas operacionais principais.
- Os cards, empty states e headers foram alinhados ao mesmo ritmo visual do restante do painel.

### Etapa 3 - Atendimento, Suporte e Configuracoes
Status: concluida.

Alvo:
- `Atendimento`
- `Suporte`
- `Configuracoes`

O que muda:
- Reduzir peso visual dos blocos laterais quando a tela estiver apertada.
- Melhorar ritmo de leitura das conversas, ferramentas e diagnosticos.
- Organizar configuracoes por prioridade operacional com mais foco em acao principal.
- Melhorar cards de diagnostico, status e mensagens de feedback.
- Reforcar o fluxo de resposta humana no atendimento sem perder densidade de informacao.

Como testar:
- Abrir as telas em desktop e mobile.
- Validar se as colunas e cards continuam usaveis sem excesso de scroll ou ruido.
- Conferir se a acao principal e evidente em cada pagina.

Como validar:
- O gerente entende rapido onde olhar e o que clicar.
- A operacao continua densa em dados, mas mais leve de ler.

Atualizacoes obrigatorias:
- Registrar os refinamentos de fluxo no checklist.
- Atualizar memoria com a regra visual final para operacao e suporte.

O que ficou validado:
- `Atendimento`, `Suporte` e `Configuracoes` agora apresentam topo, metricas e superficies mais alinhados.
- Desktop e mobile foram validados nas tres telas.
- O ruído visual do atendimento e do suporte caiu sem perder densidade de opera?o.

### Etapa 4 - Responsividade, acessibilidade e consistencia
Status: concluida.

O que muda:
- Revisar desktop, tablet e mobile nas rotas principais.
- Ajustar contraste, foco, hit area, tamanho de fonte e legibilidade.
- Garantir que a interface nao force overflow horizontal.
- Validar comportamento de colapsar/expandir a navegacao e a leitura dos cards.

Como testar:
- Rodar navegação em largura ampla e estreita.
- Testar teclado e foco visual.
- Conferir hover e estados ativos.

Como validar:
- A UI continua coesa em todos os tamanhos relevantes.
- O app nao perde utilidade no mobile nem fica apertado no tablet.

Atualizacoes obrigatorias:
- Registrar a matriz de telas validadas no checklist.
- Atualizar memoria com o resultado do sweep visual.

O que ficou validado:
- O sweep de largura em desktop, tablet e mobile ficou em zero nas rotas principais.
- O foco do toggle da sidebar foi restaurado com sinalização visivel.
- O colapso da navegação mobile e a leitura dos cards permaneceram coesos.

### Etapa 5 - Regression final e fechamento
Status: concluida.

O que muda:
- Rodar `cmd /c npm run check`.
- Rodar `cmd /c npm run build`.
- Fazer smoke visual final nas rotas que sofreram polimento.
- Conferir se a documentacao e a memoria refletem o estado real.

Como validar:
- O app permanece funcional depois do polimento.
- O resultado final corresponde ao que foi visto no browser.

Atualizacoes obrigatorias:
- Marcar o checklist como fechado.
- Atualizar memoria com o fechamento do plano.
- Registrar o que ficou pronto e o que ficou como backlog futuro.

O que ficou validado:
- `cmd /c npm run check` passou.
- `cmd /c npm run build` passou.
- O smoke visual final confirmou `Dashboard`, `Reservas`, `Atendimento`, `Suporte` e `Configuracoes` carregando nas larguras desktop e mobile.

## Checklist de execucao
- O checklist operacional fica em [D:\HolywaterJundiai\Docs\Plans\Holywater-Polimento-UI-Profissional-checklist.md](D:\HolywaterJundiai\Docs\Plans\Holywater-Polimento-UI-Profissional-checklist.md)
- Cada etapa deve ser marcada ali com status real depois de implementacao, teste e validacao.

## Criterio de conclusao
- Todas as etapas executadas.
- Visual coerente entre telas.
- Responsividade validada.
- Checklist fechado.
- Memoria e docs alinhadas com o estado final.
