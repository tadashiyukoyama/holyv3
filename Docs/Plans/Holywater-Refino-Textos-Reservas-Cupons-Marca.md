# Refino de Textos, Reservas, Cupons e Marca

## Fluxo do plano
Este plano segue `Docs/WORKFLOW.md` e exige aprovacao antes da execucao.
- Primeiro olhar o app real e mapear os pontos confirmados no navegador e no codigo.
- Depois salvar o plano.
- Em seguida apresentar o plano para aprovacao.
- Depois da aprovacao, executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Se houver interrupcao ou pedido de ajuste, salvar o estado atual antes de mudar o rumo.

## Status do plano
- Concluido. Etapa 1, Etapa 2, Etapa 3, Etapa 4, Etapa 5 e Etapa 6 concluidas.

## Progresso
- Etapa 1 concluida: textos quebrados normalizados nas telas confirmadas no navegador.
- Etapa 2 concluida: a tela Mesas agora mostra Reservas do dia separada da fila arrastavel.
- Etapa 3 concluida: os cupons agora carregam percentual real e a regra de aniversariante para reservas de 15 pessoas ou mais, com resposta publica alinhada no site chat, WhatsApp e Instagram.
- Etapa 4 concluida: cards da central ficaram mais compactos e os tabs continuam legiveis em tablet e celular.
- Etapa 5 concluida: o campo de logo virou upload real com preview, fallback de iniciais e validacao no navegador em desktop e mobile.
- Etapa 6 concluida: a validacao final passou e o ambiente foi fechado sem mock.
- Nenhuma; plano concluido.

## Objetivo
- Corrigir os textos quebrados que aparecem em telas reais do app sem inventar copy nova.
- Fazer o mapa de mesas mostrar as reservas do dia em vez de deixar a area vazia quando nao ha itens alocaveis.
- Transformar cupons em algo real, com desconto percentual e regra de aniversariante/free bill para reservas grandes.
- Melhorar a leitura de cards e abas em tablet e celular para evitar cortes, botao esmagado e labels invisiveis.
- Trocar o campo de logo por upload real, mantendo o white-label do restaurante no app.

## Estado real do app
- `client/src/pages/Reservas.tsx` exibe a lista e o painel de edicao, mas ainda ha textos com delimitadores quebrados na linha da reserva selecionada e na lista.
- `client/src/pages/WhatsApp.tsx` ja mostra a central unificada, logos/badges e prompts por canal, mas alguns textos de status estao com delimitadores quebrados e os cards da conversa precisam ficar mais compactos em larguras menores.
- `client/src/pages/Mesas.tsx` ja usa `useReservations(selectedDate)`, mas o card de "Arrastar e soltar" mostra apenas itens sem mesa; por isso a area pode ficar vazia mesmo quando existem reservas do dia.
- `client/src/pages/Cupons.tsx` e `server/routes/coupons.ts` hoje guardam apenas `code`, `description` e `active`; nao existe percentual, valor, regra de aniversario ou beneficio real aplicado ao fluxo.
- `server/db/schema.ts` nao tem campos de promocao/cupom suficientes para representar desconto real, aniversario ou minimo de pessoas.
- `client/src/pages/Configuracoes.tsx` ainda usa `brand_logo_url` como texto; a tela precisa virar upload com preview, sem tirar o fallback de iniciais.
- `client/src/components/ui/tabs.tsx` e os `TabsList` usados em `Configuracoes` e `WhatsApp` precisam ser validados e ajustados para nao esconder labels em telas estreitas.
- `server/messaging/service.ts` ja injeta prompt por canal e e o ponto certo para ensinar WhatsApp, Instagram e site chat sobre cupons, aniversario e regras de atendimento.
- `client/src/pages/Suporte.tsx`, `client/src/pages/Eventos.tsx`, `client/src/pages/Clientes.tsx` e `client/src/pages/NotFound.tsx` estao na mesma base de copy visual e devem ser revisados se ainda houver texto quebrado visivel no navegador.

## Escopo
### Entra nesta entrega
- Normalizacao dos textos quebrados visiveis no navegador.
- Lista de reservas do dia no mapa de mesas, sem depender de fila vazia.
- Cupons com desconto percentual e regra de aniversariante/free bill para reservas grandes.
- Ajuste de prompts/policies para que WhatsApp, Instagram e chat do site saibam da regra.
- Compactacao de cards e ajuste das abas/spacing para tablet e celular.
- Upload do logo do restaurante com preview e persistencia nas configuracoes.
- Validacao completa em browser, desktop e mobile.
- Atualizacao de docs e memoria em cada etapa.

### Fica fora desta entrega
- Redesenho total do sistema.
- Troca de arquitetura sem necessidade real.
- Integracao com gateway externo de upload ou checkout se nao for necessaria para este fluxo.
- Qualquer funcionalidade que nao tenha base no app real ou na regra do usuario.

## Etapas
1. Normalizar textos quebrados e copy visivel
   - O que muda:
     - Corrigir os delimitadores e textos quebrados que aparecem em `Reservas`, `WhatsApp`, `Suporte`, `NotFound` e quaisquer outros pontos confirmados no navegador.
     - Manter a linguagem atual do app, apenas sem mojibake.
   - Como testar:
     - Abrir as telas afetadas no navegador.
     - Conferir se reservas, status, mensagens e avisos aparecem legiveis.
   - Como validar:
     - Nenhum texto quebrado continua aparecendo nas telas impactadas.
     - O conteudo continua igual ao que o app ja dizia, apenas corrigido.
   - O que atualizar em docs e memoria:
     - Registrar as telas corrigidas em `Docs/RUNBOOK.md`.
     - Salvar na memoria a lista de paginas limpas.

2. Mostrar reservas do dia no mapa de mesas
   - O que muda:
     - Adicionar uma area visivel de `Reservas do dia` em `Mesas.tsx` usando o `useReservations(selectedDate)` que ja existe.
     - Manter o bloco `Arrastar e soltar` para os itens realmente alocaveis.
     - Garantir que a tela nao fique vazia quando houver reservas do dia, mesmo que ja estejam com mesa atribuida.
   - Como testar:
     - Abrir `Mesas` em uma data com reservas.
     - Conferir se as reservas do dia aparecem na nova area.
     - Conferir se o item sai da fila correta quando for alocado.
   - Como validar:
     - O time visualiza as reservas do dia sem depender da fila vazia.
     - A area de alocacao continua funcionando como antes.
   - O que atualizar em docs e memoria:
     - Registrar a nova area do mapa em `Docs/RUNBOOK.md`.
     - Anotar na memoria que o mapa agora mostra o dia e a fila separadamente.

3. Tornar cupons reais e ensinar a regra de aniversariante
   - O que muda:
     - Expandir o modelo de cupom para suportar desconto percentual e/ou tipo de beneficio real.
     - Criar a regra de aniversariante/free bill para reservas com 15 pessoas ou mais.
     - Expor esses campos na tela `Cupons` sem depender de codigo fixo.
     - Alimentar o atendimento automatico com essa politica para WhatsApp, Instagram e chat do site.
   - Como testar:
     - Criar um cupom de desconto percentual.
     - Criar uma regra de aniversariante com minimo de 15 pessoas.
     - Simular um contato nos canais publicos e confirmar que a politica aparece na resposta.
   - Como validar:
     - O cupom deixa de ser apenas cadastro visual e passa a carregar regra real.
     - A equipe e os canais publicos conseguem explicar a promocao sem chute.
   - O que atualizar em docs e memoria:
     - Registrar o novo modelo de cupom em `Docs/RUNBOOK.md`.
     - Atualizar a memoria com a regra do aniversariante e do desconto.

4. Compactar cards e corrigir tabs em tablet e celular
   - O que muda:
     - Reduzir a densidade dos cards de conversa em `WhatsApp.tsx` para nao cortar texto em larguras menores.
     - Revisar a navegacao por abas em `Configuracoes` e `WhatsApp` para que labels fiquem visiveis e tocaveis em telas pequenas.
     - Fazer um smoke test de responsividade em desktop, tablet e mobile nas telas mais usadas.
   - Como testar:
     - Abrir `Dashboard`, `Mesas`, `Reservas`, `WhatsApp`, `Configuracoes`, `Cupons` e `Suporte` em larguras de desktop, tablet e celular.
     - Confirmar que nao ha botao esmagado, label invisivel ou card cortado.
   - Como validar:
     - A interface segue legivel em telas pequenas sem perder funcao.
     - Os tabs aparecem de forma clara em vez de ficarem visualmente escondidos.
   - O que atualizar em docs e memoria:
     - Registrar o resultado da revisao responsiva em `Docs/RUNBOOK.md`.
     - Salvar na memoria o pacote de telas validadas.

5. Trocar o logo por upload real
   - O que muda:
     - Substituir o campo de URL do logo por upload com preview em `Configuracoes.tsx`.
     - Persistir o arquivo/imagem no mesmo fluxo de configuracao ja usado pelo app, sem depender de uma integracao nova.
     - Manter o fallback de siglas quando nao existir logo salvo.
   - Como testar:
     - Fazer upload de um logo.
     - Recarregar o app e confirmar que o header, sidebar e preview continuam exibindo a marca.
     - Remover o logo e verificar o fallback.
   - Como validar:
     - O restaurante consegue configurar a propria identidade sem editar codigo.
     - A experiencia white-label continua funcionando no app inteiro.
   - O que atualizar em docs e memoria:
     - Registrar a mudanca de upload em `Docs/RUNBOOK.md`.
     - Atualizar a memoria com a regra definitiva de marca e logo.

6. Fechar com validacao completa
   - O que muda:
     - Rodar as validacoes finais no codigo e no navegador.
     - Confirmar que a nova documentacao e a memoria ficaram alinhadas.
     - Fechar o plano com o estado final registrado.
   - Como testar:
     - Rodar `npm run check`.
     - Rodar `npm run build`.
     - Fazer smoke test nas telas afetadas em desktop, tablet e mobile.
   - Como validar:
     - Nenhum texto quebrado voltou.
     - Mesas, reservas, cupons, central e marca continuam operando.
     - O plano termina com docs e memoria atualizados.
   - O que atualizar em docs e memoria:
     - Registrar o fechamento em `Docs/RUNBOOK.md`.
     - Atualizar `Memory/memory.md` e `Memory/memory.json` com o estado final.

## Interrupcao
- Se houver interrupcao, salvar o estado atual em Memory, Logs ou Jobs antes de mudar de rumo.
- Retomar exatamente da etapa em andamento.
- Nao perder a thread do plano aprovado.

## Criterio de conclusao
- Todas as etapas executadas.
- Testes e validacoes concluidos.
- Docs e memoria atualizados.
- Plano fechado sem perder o historico do trabalho.