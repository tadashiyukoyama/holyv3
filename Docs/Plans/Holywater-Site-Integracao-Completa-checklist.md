# Holywater Site Integracao Completa - Checklist

## Status final
- Status: completed locally
- Validation date: 2026-04-08
- Verified in browser: public home, login CTA, live WhatsApp, live events, public reservations, and chat bridge
- Verified by API: Holywater snapshot, reservation creation, chat reply, and cleanup of the test reservation
- Preview path: `D:\HolywaterJundiai\Temp\holy_water_jundiai-preview`
- Main app path: `D:\HolywaterJundiai\Source\holywater-reservas`

## Preflight
- [ ] Confirmar que o site repo local esta acessivel e roda em preview.
- [ ] Confirmar que o app principal Holywater esta acessivel localmente.
- [ ] Confirmar o login target do sistema principal.
- [ ] Confirmar o numero de WhatsApp `11970207853`.
- [ ] Confirmar o limite de eventos visiveis no site.
- [ ] Confirmar que o bridge vai manter segredo apenas no servidor.

## Etapa 0 - Baseline e mapa de contratos
- [ ] Mapear arquivos de navbar, footer, eventos, reservas, chat e login do site.
- [ ] Mapear settings, events, reservations, messaging e webhooks do Holywater.
- [ ] Fechar quem fornece endereco, horarios, eventos, reservas e respostas.
- [ ] Registrar o mapa de contratos em memory e docs.

## Etapa 1 - Contrato publico e bridge server-side
- [ ] Definir os endpoints que o site vai consumir do Holywater.
- [ ] Definir como o site envia reservas para o sistema principal.
- [ ] Definir como o site envia mensagens de chat para `site_chat`.
- [ ] Validar que nenhum segredo chega ao browser.

## Etapa 2 - Shell publico, login e contato rapido
- [ ] Colocar o site como home publica principal.
- [ ] Adicionar botao de login para o sistema.
- [ ] Atualizar WhatsApp para `11970207853`.
- [ ] Atualizar endereco e horarios no header, hero e footer.
- [ ] Validar desktop, tablet e mobile.

## Etapa 3 - Eventos do app no site
- [ ] Trocar eventos estaticos por leitura real do Holywater.
- [ ] Limitar a janela de exibicao.
- [ ] Garantir que o item mais antigo saia quando a janela lotar.
- [ ] Validar empty state.

## Etapa 4 - Reservas do site no sistema principal
- [ ] Fazer o formulario do site criar reserva no Holywater.
- [ ] Usar horarios e regras oficiais do app.
- [ ] Confirmar persistencia no banco do Holywater.
- [ ] Confirmar retorno claro de sucesso ou erro.

## Etapa 5 - Chat do site com resposta humanizada
- [ ] Fazer o chat do site falar com o mesmo motor do app.
- [ ] Persistir sessao e historico.
- [ ] Confirmar tom humano e coerente com o restaurante.
- [ ] Validar continuidade apos reload.

## Etapa 6 - Validacao final e prontidao para VPS
- [ ] Navegar pelo site como cliente real.
- [ ] Testar login, WhatsApp, eventos, reservas e chat.
- [ ] Confirmar que o padrao de atendimento e o mesmo em todos os canais.
- [ ] Rodar `check` e `build` nos repositorios afetados, se necessario.
- [ ] Atualizar docs e memory com o estado final.

## Criterio final
- [ ] Site pronto como pagina inicial publica.
- [ ] Sistema acessivel pelo botao de login.
- [ ] WhatsApp, eventos, reservas e chat integrados ao Holywater.
- [ ] Nenhuma duplicacao de regra sem justificativa.
- [ ] Memoria e documentacao salvas antes de iniciar a implementacao.
