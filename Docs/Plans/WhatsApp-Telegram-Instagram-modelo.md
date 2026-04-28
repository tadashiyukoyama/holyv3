# Modelo Unificado - WhatsApp, Telegram e Instagram

## Contexto real do app
O app atual ja possui base funcional para reservas, clientes, configuracoes e suporte interno:
- `customers` guarda nome, telefone e notas
- `reservations` guarda a reserva e o campo `source`
- `settings` guarda configuracoes operacionais em pares chave/valor
- `supportMessages` e `supportAudit` guardam o chat interno do suporte
- `memoryShort` e `memoryLong` existem como apoio de contexto
- `whatsapp.ts` ainda e um placeholder
- `support.ts` ainda nao unifica canais externos

## Decisao de arquitetura
### Canais publicos do restaurante
- WhatsApp
- Instagram
- Chat do site

### Canal interno do gerente
- Telegram

### Funcao de cada canal
- WhatsApp, Instagram e chat do site entram no mesmo atendimento publico
- Telegram entra como assistente pessoal e operacional do gerente
- O atendimento publico gera e atualiza cliente, conversa, reserva e alerta
- O Telegram recebe avisos, lembretes, excesso de lotacao, reservas grandes e tarefas operacionais

## Reuso do que ja existe
### Reuso direto
- `customers` como base inicial de identidade do cliente
- `reservations` como persistencia da reserva final
- `settings` como base para horario de funcionamento, perfil do restaurante e credenciais de integracao
- `supportMessages` para suporte interno, nao para a fila publica dos clientes
- `supportAudit` para rastreio operacional interno

### Reuso como apoio, nao como fonte principal
- `memoryShort` e `memoryLong` podem ajudar o assistente a lembrar contexto
- Esses registros nao substituem a persistencia real do cliente e da conversa

## Lacunas que precisam de novas estruturas
O app ainda nao tem entidades proprias para:
- canal de origem do contato
- identidade unificada do cliente por canal
- conversa persistente entre cliente e restaurante
- mensagens individuais por conversa
- preferencias do cliente
- alertas para gerente
- configuracao especifica de integracao de canais

## Regra de verdade dos dados
- O cadastro permanente do cliente fica no banco
- A conversa fica no banco
- A reserva fica no banco
- As preferencias ficam no banco
- O estado operacional da integracao fica no banco ou em settings, conforme for simples e seguro
- O texto da conversa nao deve depender apenas de memoria curta

## Regras funcionais confirmadas
- So pode reservar dentro do horario de funcionamento
- Reserva com mais de 10 pessoas gera aviso para o gerente
- O cliente deve ser reconhecido quando voltar por qualquer canal
- O historico da conversa deve ser reaproveitado para atendimento personalizado
- O sistema deve coletar dados de contato e origem para enriquecer a base do restaurante

## Saida desta etapa
O resultado da Etapa 1 e este mapa de arquitetura:
- atendimento publico unificado em WhatsApp, Instagram e site chat
- assistente interno do gerente em Telegram
- clientes e reservas persistidos no banco
- historico e preferencias persistidos no banco
- suporte interno mantido separado do atendimento publico
- settings usado para horarios e configuracoes do restaurante
