# VPS LAB SSH Hardening

Status: concluido para o host LAB novo, sem deploy do app HoliWater.

## Objetivo

Garantir acesso SSH por chave publica para o usuario operacional da VPS LAB nova, reduzindo a dependencia de senha e de root antes do primeiro deploy remoto do app.

## Host confirmado

- Hostname: `holywater-lab-v2`
- IP publico: `45.39.210.196`
- Nao e a VPS Klaus (`45.39.210.21`)
- Sistema operacional: Ubuntu 24.04.4 LTS

## Usuario operacional

- Usuario definido: `deploy`
- Usuario existente antes da mudanca: sim
- Grupo `sudo`: presente
- Grupo `docker`: presente

## Chave autorizada

- Chave publica instalada: `holiwater-lab-vps`
- Fingerprint: `SHA256:YUXXdA9PvpOoFcyU8adj5f1I/KngBuSwJWiWAyh0d4s`
- Arquivo local usado para validacao: `~/.ssh/holiwater_lab`

## O que foi ajustado

- A chave publica foi instalada em `/home/deploy/.ssh/authorized_keys`.
- Permissoes e ownership foram confirmados:
  - `~/.ssh` com `700`
  - `authorized_keys` com `600`
  - ownership do usuario `deploy`
- O `sshd` do host tinha `AuthorizedKeysFile none` no config base.
- Foi criado um include minimo em `/etc/ssh/sshd_config.d/98-holywater-authorized-keys.conf` com:
  - `AuthorizedKeysFile .ssh/authorized_keys .ssh/authorized_keys2`
- O `sshd` foi validado com `sshd -t` e recarregado com `systemctl reload ssh`.

## Validacao

- `ssh` por chave para `deploy` -> sucesso
- `whoami` -> `deploy`
- `hostname` -> `holywater-lab-v2`
- `id` -> `deploy` em `sudo` e `docker`
- `docker --version` -> `29.1.3`
- `docker compose version` -> `2.40.3+ds1-0ubuntu1~24.04.1`
- `docker run --rm hello-world` -> sucesso
- `ls -ld /opt/holiwater-lab` -> diretorio confirmado

## Modelo de acesso

- O usuario operacional para o LAB e `deploy`.
- O acesso por senha de `root` nao foi desativado nesta etapa para evitar lockout antes do primeiro deploy remoto.
- O acesso por chave ja funciona para o usuario operacional.
- O usuario `deploy` nao precisa de `sudo` para operar Docker, porque ja esta no grupo `docker`.

## Riscos restantes

- Acesso por senha ainda permanece habilitado como fallback.
- `root` ainda existe como acesso administrativo de emergencia.
- O primeiro deploy remoto do LAB ainda precisa provar que o acesso por chave segue funcionando apos o cutover.

## Fora do escopo

- Nenhum deploy do app foi executado.
- Nenhum `docker compose` do app foi executado.
- Nenhuma migration foi executada.
- Nenhum dominio ou TLS foi configurado.
- A VPS Klaus nao foi tocada.

## Proximos passos

- manter o acesso por chave como caminho principal
- seguir para o deploy remoto do HoliWater LAB quando autorizado
- endurecer ainda mais o SSH somente depois que o fluxo de deploy remoto estiver validado
