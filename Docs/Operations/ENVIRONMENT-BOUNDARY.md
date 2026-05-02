# Environment Boundary

Fonte canonica da fronteira entre Klaus/producao/V1 e LAB V2.

## Klaus / producao / V1

- Hostname: `klaus-vps-01`
- IP publico: `45.39.210.21`
- Root: `/opt/holyoficialcelso`
- Papel: producao / V1 operacional
- Proibida para testes, auditorias, deploys, migracoes, validacoes ou execucao read-only da Fase 14.7 do LAB V2

## LAB V2

- Hostname canonico: `holywater-lab-v2`
- IP publico: `45.39.210.196`
- Usuario operacional: `deploy`
- Root: `/opt/holiwater-lab`
- Papel: laboratorio real V2
- Pode ser usado apenas em janelas aprovadas e controladas por humano
- Continua separado de Klaus e nao pode ser inferido a partir da VPS de producao

## Regras da fronteira

- V2 deve consultar este arquivo antes de qualquer acao operacional
- Klaus/producao/V1 nao pode ser usado para validacoes, testes, auditorias ou deploys de V2
- LAB V2 nao substitui aprovacao humana nem autoriza migration automaticamente
- Se houver duvida sobre a fonte, bloquear e reconfirmar a fronteira antes de executar
