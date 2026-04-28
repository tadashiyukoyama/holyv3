# WhatsApp, Telegram e Instagram

## Fluxo do plano
Este plano segue `Docs/WORKFLOW.md` e exige aprovacao antes da execucao.
- Sempre estudar o app real antes de planejar.
- Salvar o plano antes de executar qualquer mudanca.
- Apresentar o plano para aprovacao do usuario.
- Depois da aprovacao, executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Se o usuario interromper ou pedir ajuste, salvar o estado atual antes de mudar o rumo.

## Objetivo
- Criar uma central unificada de atendimento para WhatsApp, Instagram e chat do site.
- Criar um assistente do gerente no Telegram para avisos, agenda, compras, documentos e alertas.
- Fazer o atendimento parecer humano e natural em qualquer canal.
- Persistir reservas no banco de dados.
- Persistir clientes, conversas, historico e preferencias para reconhecer o cliente quando ele voltar.
- Coletar dados de contato e origem para enriquecer a base do restaurante.
- Permitir reservas somente dentro do horario de funcionamento.
- Avisar o gerente quando uma reserva tiver mais de 10 pessoas.
- Avisar quando faltar capacidade ou mesas para um dia ou horario.
- Expor no painel a area de configuracao das integracoes de cada canal.

## Estado real do app
- `Source\holywater-reservas\server\routes\whatsapp.ts` ainda e um placeholder com `/status` e `/send-test`.
- `Source\holywater-reservas\server\routes\support.ts` atende ferramentas internas e chat operacional, mas nao unifica canais externos.
- `Source\holywater-reservas\server\db\schema.ts` ja tem `customers`, `reservations`, `settings`, `supportMessages`, `supportAudit`, `memoryShort` e `memoryLong`.
- `Source\holywater-reservas\server\routes\reservations.ts` salva reservas, mas ainda nao valida horario de funcionamento nem gera alerta de gerente.
- `Source\holywater-reservas\server\routes\customers.ts` salva clientes, mas ainda nao guarda identidade por canal nem historico unificado de conversa.
- `Source\holywater-reservas\client\src\pages\WhatsApp.tsx` e apenas uma tela de status e teste.
- `Source\holywater-reservas\client\src\pages\Suporte.tsx` e uma tela interna separada.
- `Source\holywater-reservas\client\src\pages\Configuracoes.tsx` so expoe `tempo_medio_mesa`.
- `Source\holywater-reservas\client\src\App.tsx` e `Source\holywater-reservas\client\src\components\DashboardLayout.tsx` nao mostram Telegram, Instagram ou uma central unificada.
- `Source\holywater-reservas\server\_core\index.ts` registra WhatsApp e suporte, mas nao possui adaptadores unificados para os canais pedidos.

## Escopo
### Entra nesta entrega
- Base de dados para contatos, conversas, mensagens, preferencias e alertas do atendimento unificado.
- Servico unificado para receber e responder mensagens de WhatsApp, Instagram e chat do site.
- Fluxo do Telegram para o gerente, com avisos e organizacao operacional.
- Regras de reserva por horario de funcionamento e aviso para reservas acima de 10 pessoas.
- Tela unica de atendimento no painel.
- Area de configuracao para integracoes e dados do restaurante.
- Preservar os fluxos atuais durante a transicao.

### Fica fora desta entrega
- Troca do banco atual apenas por necessidade deste fluxo.
- Reescrever o resto do sistema que nao participa do atendimento unificado.
- Integracao com provedores reais sem credenciais ou acesso do restaurante.

## Etapas
1. Mapear o modelo unificado
   - O que muda:
     - Definir a estrutura do atendimento unico a partir do app real.
     - Separar claramente o fluxo publico de clientes e o fluxo do Telegram para o gerente.
     - Definir quais dados ficam em `settings`, quais ficam em novas tabelas e quais podem reutilizar `customers`, `reservations`, `supportMessages` e `memory_*`.
     - Definir os tipos de identidade por canal, historico, preferencias, origem do contato e alertas.
   - Como testar:
     - Revisar o mapa do fluxo contra os arquivos reais do app antes de codar.
     - Conferir se cada requisito do usuario tem lugar claro no modelo.
   - Como validar:
     - Nao deixar requisito sem destino tecnico.
     - Nao misturar suporte interno com atendimento externo.
   - O que atualizar em docs e memoria:
     - Registrar a decisao do modelo em `Memory/memory.md` e `Memory/memory.json`.
     - Ajustar `Docs/RUNBOOK.md` se surgir alguma regra nova de operacao.

2. Montar a base de persistencia
   - O que muda:
     - Criar as tabelas ou extensoes necessarias para contatos, canais, conversas, mensagens, preferencias e alertas.
     - Reaproveitar `settings` para dados do restaurante, horario de funcionamento e credenciais de integracao.
     - Garantir que o cadastro de cliente e a reserva fiquem ligados ao historico do canal.
     - Manter `memoryShort` e `memoryLong` apenas como apoio de contexto, sem virar fonte principal da verdade.
   - Como testar:
     - Rodar migrations.
     - Rodar `npm run check`.
     - Rodar `npm run build`.
   - Como validar:
     - Inserir e ler contato, conversa, mensagem e alerta sem erro.
     - Confirmar indices e relacoes basicas funcionando.
   - O que atualizar em docs e memoria:
     - Documentar novas tabelas e keys em `Docs/RUNBOOK.md`.
     - Atualizar a memoria com a leitura do novo esquema.

3. Criar o servico unificado de mensagens
   - O que muda:
     - Criar a camada que normaliza mensagens vindas de WhatsApp, Instagram e chat do site.
     - Criar o fluxo do Telegram separado para o gerente.
     - Salvar o contato na primeira interacao e atualizar o mesmo contato quando ele voltar.
     - Recuperar conversas anteriores e preferencias para atendimento personalizado.
     - Registrar toda nova interacao no banco.
   - Como testar:
     - Simular payloads dos canais.
     - Verificar se o mesmo contato reaparece com o mesmo historico.
     - Verificar se respostas e eventos ficam persistidos.
   - Como validar:
     - Um contato real deve ser reconhecido ao voltar.
     - O historico deve aparecer da forma correta para atendimento e analise interna.
   - O que atualizar em docs e memoria:
     - Registrar os contratos do mensageiro em `Docs/RUNBOOK.md`.
     - Atualizar memoria com as regras de identidade e historico.

4. Aplicar as regras de negocio das reservas
   - O que muda:
     - Permitir criar reserva a partir do atendimento dos canais.
     - Bloquear reserva fora do horario de funcionamento.
     - Avisar o gerente quando a reserva tiver mais de 10 pessoas.
     - Avisar quando nao houver capacidade ou mesas para o horario.
     - Reforcar a ligacao entre cliente, reserva e canal de origem.
   - Como testar:
     - Tentar reservar dentro e fora do horario.
     - Tentar reservar acima de 10 pessoas.
     - Tentar reservar em cenario de lotacao ou sem mesa.
   - Como validar:
     - Reserva salva no banco somente quando a regra permitir.
     - Alerta do gerente criado quando o caso exigir.
     - Origem do canal gravada na reserva.
   - O que atualizar em docs e memoria:
     - Documentar as regras de atendimento e reserva em `Docs/RUNBOOK.md`.
     - Registrar a regra de >10 pessoas na memoria.

5. Construir o painel unificado e as configuracoes
   - O que muda:
     - Criar a central unificada de atendimento no painel.
     - Expor a configuracao de WhatsApp, Telegram, Instagram e chat do site.
     - Expor os dados do restaurante como nome do chefe, estrutura, horario, localizacao e eventos.
     - Decidir se as telas atuais de `WhatsApp` e `Suporte` viram atalhos, abas ou telas de transicao.
   - Como testar:
     - Abrir o painel e navegar pela central e pelas configuracoes.
     - Salvar e recarregar dados das configuracoes.
   - Como validar:
     - O restaurante consegue configurar as integracoes sem editar codigo.
     - A equipe consegue ver atendimento, perfil do cliente e alertas em um unico lugar.
   - O que atualizar em docs e memoria:
     - Atualizar `Docs/RUNBOOK.md` com o uso do painel.
     - Atualizar a memoria com a decisao de navegacao e organizacao da interface.

6. Fechar com validacao completa
   - O que muda:
     - Rodar validacao final de build e qualidade.
     - Verificar os fluxos principais do atendimento e da reserva.
     - Confirmar que os docs e a memoria foram atualizados.
     - Criar backup do estado final se necessario.
   - Como testar:
     - Rodar `npm run check`.
     - Rodar `npm run build`.
     - Fazer smoke test no navegador dos fluxos principais.
   - Como validar:
     - Atendimento unificado funcionando.
     - Telegram do gerente com as regras definidas.
     - Reserva persistindo e respeitando horario.
     - Cliente e conversa sendo lembrados.
   - O que atualizar em docs e memoria:
     - Registrar o fechamento em `Docs/RUNBOOK.md`.
     - Fechar a memoria com o estado final da entrega.

## Interrupcao
- Se houver interrupcao, salvar o estado atual em Memory, Logs ou Jobs antes de mudar de rumo.
- Retomar exatamente da etapa em andamento.
- Nao perder a thread do plano aprovado.

## Criterio de conclusao
- Todas as etapas executadas.
- Testes e validacoes concluidos.
- Docs e memoria atualizados.
- Plano fechado sem perder o historico do atendimento unificado.

## Execucao atual
- Etapa 1: concluida.
- Etapa 2: concluida.
- Etapa 3: concluida.
- Etapa 4: concluida. Reservas passaram a respeitar horario de funcionamento, reservas maiores que 10 notificam o gerente sem quebrar a reserva, e o smoke test autenticado confirmou mesa em reserva dentro do horario.
- Etapa 5: concluida. A central unificada e as configuracoes foram implementadas e validadas visualmente no browser.
- Etapa 6: concluida. A entrega foi fechada com check, build e validacao no browser.
- Nota da etapa 4: `Docs/Plans/WhatsApp-Telegram-Instagram-reservas.md`.
- Nota da etapa 5: `Docs/Plans/WhatsApp-Telegram-Instagram-painel-configuracoes.md`.
- Nota da etapa 6: `Docs/Plans/WhatsApp-Telegram-Instagram-validacao-final.md`.
- Proxima etapa: nenhuma; plano concluido.


