# Etapa 4 - Regras de reservas

## Objetivo
Aplicar as regras de negocio de reservas diretamente no app real.

## O que foi feito
- Reservas agora validam o horario de funcionamento antes de salvar.
- Reservas acima de 10 pessoas geram alerta para o gerente.
- Reservas sem mesa disponivel ficam pendentes e continuam salvas.
- O alerta do gerente nao derruba a reserva se a insercao do aviso falhar.

## Validacao
- `npm.cmd run check` passou.
- `npm.cmd run build` passou.
- Smoke test autenticado aprovou:
  - reserva dentro do horario com mesa confirmada
  - reserva acima de 10 pessoas com alerta de gerente persistido
  - reserva fora do horario bloqueada com `outside_business_hours`

## Observacao
- O smoke test criou uma sala e mesas de teste no banco local para validar a confirmacao automatica.
