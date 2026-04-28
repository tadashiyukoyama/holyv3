# Holywater Fechamento Operacional Total - Checklist

## 0. Baseline
- [ ] Confirmar hosts publicos e HTTPS
- [ ] Confirmar acesso ao login do app
- [x] Confirmar que o host do app esta publico e abrindo o login do sistema
- [ ] Garantir que nenhuma credencial foi escrita em Docs ou Memory

## 1. Reservas pelo site
- [ ] Criar reserva pelo site
- [ ] Conferir persistencia no banco
- [ ] Conferir reflexo no app
- [ ] Conferir validacao de horario e capacidade

## 2. Chat do site
- [ ] Enviar mensagem pelo site
- [ ] Conferir persistencia da conversa
- [ ] Conferir criacao/atualizacao do contato
- [ ] Conferir resposta humanizada

## 3. WhatsApp simulado
- [ ] Enviar payload de teste
- [ ] Conferir idempotencia
- [ ] Conferir persistencia
- [ ] Conferir ausencia de duplicidade

## 4. OpenAI key
- [ ] Configurar a chave em runtime seguro
- [ ] Testar o suporte/assistente
- [ ] Confirmar que a chave nao aparece no browser ou docs

## 5. Login e aplicativo
- [ ] Entrar no app com a conta admin fornecida
- [ ] Validar dashboard
- [ ] Validar mesas
- [ ] Validar reservas
- [ ] Validar fila
- [ ] Validar clientes
- [ ] Validar eventos
- [ ] Validar cupons
- [ ] Validar configuracoes
- [ ] Validar atendimento
- [ ] Validar suporte

## 6. Fechamento
- [ ] Rodar check/build
- [ ] Fazer sweep desktop/mobile
- [ ] Atualizar docs e memoria
- [ ] Registrar apontamentos tecnicos se houver falhas
