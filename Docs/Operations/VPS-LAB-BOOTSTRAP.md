# VPS LAB Bootstrap

Status: concluido e revalidado por SSH administrativo no host novo, sem deploy do app HoliWater.

## Objetivo

Preparar uma VPS LAB nova e separada para uso futuro do Docker LAB do HoliWater, sem tocar na VPS Klaus e sem executar deploy da aplicacao.
Antes de qualquer acao futura no LAB, consultar [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md).

## Host confirmado

- Hostname: `holywater-lab-v2`
- IP publico: `45.39.210.196`
- SSH administrativo: usado na revalidacao final
- Sistema operacional: Ubuntu 24.04.4 LTS
- Kernel: `6.8.0-110-generic`
- Virtualizacao: KVM
- Memoria: `7.7 GiB` total / `6.8 GiB` disponivel no momento da coleta
- Disco: `48G` total / `38G` livre em `/`
- Nao e a VPS Klaus (`45.39.210.21`)

## Bootstrap executado

- `git` instalado e validado
- `docker.io` instalado e validado
- `docker-compose-v2` instalado e validado
- Docker service habilitado e ativo
- `hello-world` executado com sucesso
- Diretorio `/opt/holiwater-lab` criado e confirmado
- Usuario `deploy` confirmado
- `deploy` adicionado ao grupo `docker`
- Acesso SSH administrativo por senha validado nesta retomada

## Validacao

- `git --version` -> `2.43.0`
- `docker --version` -> `29.1.3`
- `docker compose version` -> `2.40.3+ds1-0ubuntu1~24.04.1`
- `hostname` -> `holywater-lab-v2`
- `docker run --rm hello-world` -> sucesso
- `getent group docker` -> `deploy` presente
- A fronteira Klaus x LAB continua separada e documentada em [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md)

## Acesso e riscos

- O acesso administrativo principal nesta retomada foi via SSH root/password.
- O SSH por chave nao foi necessitado para fechar esta etapa.
- Nenhum deploy do app foi executado.
- Nenhum `docker compose` do app foi executado.
- Nenhum segredo real foi commitado.

## Portas e logs

- Nenhuma porta nova foi aberta neste bootstrap.
- Portas planejadas para o LAB app continuam pendentes da etapa de deploy futuro.
- Logs relevantes no host:
  - `/var/log/auth.log`
  - `journalctl -u ssh`
  - `journalctl -u docker`

## Cleanup e reversal

Como esta VPS e nova, o rollback e basicamente limpeza do bootstrap:

- `systemctl disable --now docker`
- `apt-get remove --purge git docker.io docker-compose-v2`
- `apt-get autoremove --purge`
- remover `/opt/holiwater-lab`
- remover `deploy` do grupo `docker` se necessario
- remover o usuario `deploy` se o LAB for desfeito antes do deploy
- restaurar qualquer ajuste temporario de SSH ou debug, se houver

## Proximos passos

- preparar `docker-compose.lab.yml` e `Dockerfile.lab` se o LAB app for habilitado depois
- definir `env.lab` fora do repo
- definir portas do app e firewall
- documentar backup e rollback do stack real
- validar healthchecks do futuro LAB app
