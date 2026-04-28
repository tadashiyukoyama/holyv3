# Refino da base real do app

## Fluxo do plano
Este plano segue `Docs/WORKFLOW.md` e exige aprovacao antes da execucao.
- Primeiro olhar o app real e os pontos de impacto reais no codigo.
- Depois salvar o plano.
- Em seguida apresentar o plano para aprovacao.
- Depois da aprovacao, executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Se houver interrupcao ou pedido de ajuste, salvar o estado atual antes de mudar o rumo.

## Status do plano
- Concluido.

## Objetivo
- Refino incremental da base real do app, sem redesenhar tudo do zero.
- Mostrar no painel um card pequeno por canal com nome e bolinha verde ou vermelha.
- Melhorar o mapa de mesas com juntar, separar e desocupar mesas, mantendo a fila sempre atualizada.
- Expor edicao e exclusao da reserva selecionada, reaproveitando o que o app ja possui.
- Diferenciar os canais da central de atendimento com os logos oficiais permitidos de cada canal.
- Permitir configurar o prompt automatico de cada canal de atendimento.
- Incluir configuracoes de marca para que qualquer restaurante possa usar o app com sua propria identidade.

## Estado real do app
- `Source\holywater-reservas\client\src\pages\Mesas.tsx` ja trabalha com mover mesa por drag and drop e alocar reserva/cliente em mesa.
- `Source\holywater-reservas\client\src\pages\Reservas.tsx` ja tem criar reserva com formulario suspenso e botao de cancelar.
- `Source\holywater-reservas\server\routes\reservations.ts` ja possui atualizacao de reserva por `PUT`, validacao de horario e alerta para reservas grandes.
- `Source\holywater-reservas\server\routes\tables.ts` ja possui mover mesa e associar alocacao, entao o refino de mesas deve extender o fluxo atual.
- `Source\holywater-reservas\client\src\pages\WhatsApp.tsx` ja funciona como central unificada, mas os canais ainda estao muito genericos na apresentacao.
- `Source\holywater-reservas\client\src\pages\Configuracoes.tsx` ja guarda operacao, restaurante e canais, sendo o ponto natural para marca, logo e prompts.
- `Source\holywater-reservas\server\db\schema.ts` ja tem settings, mesas, reservas e estruturas de mensageria que podem ser reaproveitadas.
- `Source\holywater-reservas\server\routes\settings.ts` ja persiste valores de configuracao em formato simples, o que pode suportar marca e prompt sem criar complexidade desnecessaria.

## Escopo
### Entra nesta entrega
- Card compacto por canal no painel com status on ou off.
- Juncao, separacao e desocupacao de mesas no mapa.
- Remocao de cliente ou reserva da fila ao alocar mesa.
- Edicao e exclusao da reserva selecionada.
- Logos oficiais ou identidades visuais permitidas por canal na central.
- Prompt configuravel por canal de atendimento automatico.
- Configuracoes de marca, logo e identidade do restaurante.
- Atualizacao de docs e memoria ao longo do trabalho.

### Fica fora desta entrega
- Redesenho completo do app.
- Troca desnecessaria de banco ou reescrita de servicos que ja funcionam.
- Integracoes externas novas sem necessidade real do fluxo.
- Criacao de telas novas fora do escopo pedido.

## Etapas
1. Padronizar a base white-label
   - O que muda:
     - Adicionar nome da marca, logo e cores do restaurante em `Configuracoes`.
     - Fazer o shell do app usar essa identidade para nao depender de nome fixo.
     - Manter um default seguro quando nao houver configuracao salva.
   - Como testar:
     - Salvar marca e recarregar o app.
     - Confirmar que header, sidebar e paginas principais leem a identidade salva.
   - Como validar:
     - Um restaurante consegue configurar sua propria marca sem editar codigo.
     - O app continua abrindo normalmente sem marca personalizada.
   - O que atualizar em docs e memoria:
     - Registrar os novos campos de marca em `Docs/RUNBOOK.md`.
     - Atualizar `Memory/memory.md` e `Memory/memory.json` com a regra white-label.

2. Melhorar o painel com status compacto dos canais
   - O que muda:
     - Trocar a apresentacao generica por cards pequenos com nome do canal e bolinha verde ou vermelha.
     - Ler o status real da configuracao dos canais ja existente no app.
   - Como testar:
     - Alterar o estado do canal e verificar a mudanca visual no card.
     - Recarregar a pagina e confirmar que o status permanece correto.
   - Como validar:
     - A equipe identifica on ou off rapidamente sem poluicao visual.
     - O painel continua leve e legivel.
   - O que atualizar em docs e memoria:
     - Registrar a regra dos cards de status em `Docs/RUNBOOK.md`.
     - Anotar a decisao na memoria.

3. Evoluir o mapa de mesas sem quebrar o fluxo atual
   - O que muda:
     - Permitir juntar mesas ao arrastar proximas.
     - Permitir separar mesas depois de juntas.
     - Permitir desocupar mesa quando o cliente sair.
     - Ao alocar cliente ou reserva numa mesa, remover da fila para a fila ficar atualizada.
     - Preservar o drag and drop e a alocacao atual que ja existem em `Mesas.tsx`.
   - Como testar:
     - Arrastar mesas para perto e confirmar a acao de juntar.
     - Separar mesas juntas e confirmar o retorno ao estado individual.
     - Alocar reserva em mesa e confirmar a retirada da fila.
     - Desocupar mesa e confirmar que ela volta para disponivel.
   - Como validar:
     - Estado de mesa, ocupacao e fila continuam consistentes apos cada acao.
     - O primeiro da fila permanece sendo o proximo a atender.
   - O que atualizar em docs e memoria:
     - Documentar as regras do ciclo de mesa em `Docs/RUNBOOK.md`.
     - Atualizar a memoria com o comportamento de juntar, separar e desocupar.

4. Expor edicao e exclusao de reservas na interface
   - O que muda:
     - Adicionar botao para editar reserva.
     - Adicionar botao para apagar a reserva selecionada.
     - Manter o botao de criar reserva que ja existe no formulario suspenso.
     - Reaproveitar o `PUT` de reserva e o fluxo de cancelamento ou exclusao existente, se ele servir.
   - Como testar:
     - Criar, editar e apagar uma reserva.
     - Confirmar que a lista se atualiza depois de cada acao.
     - Validar se a regra de horario continua valendo nas alteracoes.
   - Como validar:
     - A reserva persistida reflete o que a tela mostra.
     - Nao ficam linhas antigas ou dados fora de sincronia.
   - O que atualizar em docs e memoria:
     - Registrar o fluxo de edicao e exclusao em `Docs/RUNBOOK.md`.
     - Salvar na memoria o mapeamento dos botoes novos.

5. Diferenciar canais na central de atendimento e permitir prompt por canal
   - O que muda:
     - Mostrar o logo oficial ou a identidade visual permitida de cada canal.
     - Permitir configurar o prompt automatico de cada canal de atendimento.
     - Ligar esses prompts ao servico de mensageria para cada canal falar com sua propria regra.
   - Como testar:
     - Abrir cada canal e confirmar a identidade visual correta.
     - Salvar prompts diferentes por canal e verificar a leitura pelo servico.
     - Enviar teste e confirmar que o comportamento usa o prompt salvo.
   - Como validar:
     - O time identifica o canal sem duvida.
     - O prompt por canal fica persistido e reaproveitavel.
   - O que atualizar em docs e memoria:
     - Documentar os campos de prompt e identidade em `Docs/RUNBOOK.md`.
     - Registrar a regra de canal especifico na memoria.

6. Fechar com validacao completa
   - O que muda:
     - Rodar checagem final das telas e dos endpoints afetados.
     - Confirmar que docs e memoria foram atualizados em cada etapa.
     - Fechar o plano com o estado final registrado.
   - Como testar:
     - Rodar `npm run check`.
     - Rodar `npm run build`.
     - Fazer smoke test no navegador para painel, mesas, reservas, central e configuracoes.
   - Como validar:
     - Os fluxos atuais continuam funcionando com os refinos novos.
     - Marca, mesas, reservas e canais permanecem persistentes.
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

## Execucao atual
- Etapa 1: concluida. A base white-label foi adicionada ao shell, ao login neutro, ao formulario de configuracoes e ao prompt da central.
- Etapa 2: concluida. O dashboard ganhou cards compactos de canais com indicador On/Off.
- Etapa 3: concluida. O mapa de mesas ganhou unir, separar e desocupar mesas, com fila sincronizada e reserva concluida ao liberar a mesa.
- Etapa 4: concluida. A lista de reservas ganhou selecao, edicao em dialogo compartilhado e exclusao real da reserva selecionada.
- Etapa 5: concluida. A central agora diferencia os canais com logos/badges visiveis e a aba Canais ganhou prompt automatico por canal.
- Etapa 6: concluida. `npm run check`, `npm run build` e a validacao no navegador passaram.
- Proxima etapa: nenhuma; plano concluido.