# Holy Water Jundia? - TODO

## Site Principal
- [x] Design global: cores #0A2F02 (verde escuro) e #B08548 (dourado), tipografia luxuosa
- [x] Navbar responsiva com logo e navegação (scroll detection, menu mobile)
- [x] Hero section com animações, partículas e CTAs
- [x] Seção Sobre (história, missão, valores, estatísticas)
- [x] Seção Cardápio (categorias interativas: entradas, principais, drinks, sobremesas)
- [x] Seção Eventos (cards de eventos com destaque para música ao vivo)
- [x] Seção Fábrica de Cerveja (processo artesanal em 4 etapas + tour)
- [x] Seção Cervejas Artesanais (portfólio interativo com 6 cervejas)
- [x] Seção Contato/Reservas (formulário integrado ao banco + mapa)
- [x] Footer completo com informações, links e redes sociais

## Agente de IA (Chatbot)
- [x] Widget de chat flutuante no site (botão dourado, janela premium)
- [x] Sistema de sessão por UUID persistente no localStorage (sem login)
- [x] Integração com LLM (invokeLLM) com contexto completo do restaurante
- [x] Histórico de conversa por sessão no banco de dados
- [x] Integração bidirecional com webhook externo (mensageiro)
- [x] Fallback para LLM interno quando webhook n?o configurado ou falhar
- [x] Quick actions para perguntas frequentes
- [x] Extração automática de nome/telefone do cliente das mensagens

## Banco de Dados
- [x] Tabela chat_sessions (sessionId, clientName, clientPhone, clientEmail, lastActivity)
- [x] Tabela chat_messages (sessionId, role, content, sentToWebhook, webhookResponse)
- [x] Tabela reservations (clientName, clientPhone, date, time, partySize, status)
- [x] Tabela system_settings (key/value para webhook_url, webhook_token)

## Painel Administrativo
- [x] Rota /admin com autenticação via Manus OAuth
- [x] Verificação de role admin (acesso negado para usuários comuns)
- [x] Aba de configuração do webhook/mensageiro (URL + token)
- [x] Aba de visualização de reservas com gestão de status
- [x] Aba de histórico de sessões do chat
- [x] Documentação do formato do payload e resposta esperada

## Testes
- [x] Testes do chatbot e sessões (sendMessage, getHistory)
- [x] Testes do painel admin (getSettings, setSetting, RBAC)
- [x] Testes das rotas de reservas (create, list, RBAC)
- [x] Testes de autenticação (logout, me)
- [x] Total: 17 testes passando
