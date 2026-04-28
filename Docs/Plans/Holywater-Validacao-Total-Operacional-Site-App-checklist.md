# Checklist de Validacao Total Operacional

Use esta lista junto com `Holywater-Validacao-Total-Operacional-Site-App.md`.

## Etapa 0 - baseline tecnico e inventario
- [ ] Site publico abre em `https://meugerenciador.pro`
- [ ] App abre em `https://app.meugerenciador.pro`
- [ ] Login do app responde corretamente
- [ ] Health da API responde sem erro
- [ ] MySQL da VPS responde e persiste dados
- [ ] Rotas principais foram inventariadas
- [ ] O erro atual do chat publico foi reproduzido ou descartado com prova
- [ ] Caracteres acentuados aparecem corretos na UI e nas respostas

## Etapa 1 - chat publico do site
- [ ] Quick actions do chat nao derrubam a UI
- [ ] Envio manual de mensagem funciona
- [ ] Resposta vem humanizada
- [ ] Nenhum fallback generico aparece quando OpenAI esta disponivel
- [ ] Conversa, contato e mensagens ficam persistidos
- [ ] Reload nao perde o historico
- [ ] Conversa longa preserva contexto completo sem truncar
- [ ] Depois de enviar a mensagem, o input continua em foco
- [ ] A mesma sessao do site nao se divide em multiplos bundles/conversas sem motivo tecnico
- [ ] Pedido de reserva coleta nome e telefone antes de confirmar
- [ ] Pedido de atendimento humano gera badge no dashboard, alerta na central e aviso Telegram ao gerente

## Etapa 2 - reservas do site e central
- [ ] Reserva criada no site aparece no banco
- [ ] Reserva aparece na central de atendimento
- [ ] Conversa do site aparece com o contato correto
- [ ] A reserva aparece no dia e horario certos
- [ ] Reload nao perde o vinculo entre chat e reserva
- [ ] Reserva conversacional nao re-pergunta dados ja informados
- [ ] A central mostra a thread completa da conversa, nao apenas as ultimas mensagens
- [ ] A mesma origem da conversa continua no mesmo bundle na central
- [ ] Cliente inbound do site chat e dos canais publicos aparece ou atualiza na base

## Etapa 3 - mesas, fila e ocupacao
- [ ] Mesa ocupada fica vermelha
- [ ] Mesa liberada volta a disponivel
- [ ] Reserva pode ser arrastada para a mesa correta
- [ ] Fila existe de forma real e nao e apenas visual
- [ ] Fila nao mistura dias diferentes
- [ ] Reserva de outro dia nao aparece na fila errada
- [ ] Mapa do salao continua utilizavel para sala grande

## Etapa 4 - canais e OpenAI
- [ ] WhatsApp simulado segue o mesmo padrao de atendimento
- [ ] Instagram segue o mesmo padrao de atendimento
- [ ] Telegram segue o mesmo padrao de atendimento
- [ ] Site chat segue o mesmo padrao de atendimento
- [ ] Todas as respostas humanas passam pela OpenAI
- [ ] Nao existe resposta core/fallback quando a IA e obrigatoria
- [ ] A origem do canal continua registrada apos reload
- [ ] Pedido de atendimento humano dispara sinal no dashboard, destaque na central e aviso Telegram ao gerente

## Etapa 5 - estrutura, seguranca e regressao
- [ ] Nao ha rotas duplicadas sem motivo tecnico
- [ ] Rotas privadas negam acesso sem auth
- [ ] Webhooks e secrets estao coerentes
- [ ] Nenhuma credencial sensivel aparece na UI
- [ ] A causa raiz de qualquer caractere quebrado foi identificada e documentada
- [ ] `npm run check` passa
- [ ] `npm run build` passa
- [ ] Desktop, tablet e mobile permanecem legiveis

## Etapa 6 - fechamento tecnico
- [ ] Todos os casos verdes foram documentados
- [ ] Todos os defeitos foram apontados com localizacao exata
- [ ] O arquivo oficial de apontamentos foi atualizado
- [ ] A memoria foi atualizada com o resultado final
- [ ] O usuario recebeu o fechamento com o estado real do sistema
