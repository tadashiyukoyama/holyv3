# Persistencia Unificada

## Contexto
A etapa 2 criou a base persistida para WhatsApp, Instagram, chat do site e Telegram do gerente.

## Migration aplicada
- `drizzle/0001_unified_messaging.sql`

## Tabelas novas
### Atendimento publico
- `messaging_channels`: cadastro dos canais e integracoes
- `messaging_contacts`: contato unificado do cliente ou prospecto
- `messaging_channel_identities`: identidade do contato em cada canal
- `messaging_conversations`: historico de atendimento por contato
- `messaging_messages`: mensagens individuais da conversa
- `messaging_preferences`: preferencias explicitas do contato
- `messaging_alerts`: alertas operacionais e avisos ao gerente

### Operacao do gerente
- `manager_contacts`: contatos de fornecedores e parceiros
- `manager_tasks`: agenda, compras, lembretes, relatorios e follow-up
- `manager_documents`: documentos, arquivos e registros organizados

## Reuso mantido
- `customers` segue como base de cadastro de cliente do app
- `reservations` segue como registro oficial das reservas
- `settings` segue como base para horario, configuracao e credenciais
- `supportMessages` e `supportAudit` seguem reservados para suporte interno
- `memoryShort` e `memoryLong` seguem como apoio, nao como verdade principal

## Resultado pratico
- O app agora tem estrutura para reconhecer contatos recorrentes
- O app agora tem estrutura para preservar historico de conversa
- O app agora tem estrutura para criar alertas de gerente
- O app agora tem estrutura para organizar a operacao do Telegram
- O app agora tem estrutura para enriquecer a base de prospectos e clientes
