# VPS LAB Bootstrap Checklist

## Confirmacoes de partida

- [x] Host confirmado como nao Klaus
- [x] Hostname, IP, OS, kernel, memoria e disco coletados
- [x] Bootstrap revalidado por SSH administrativo no host novo
- [x] Acesso SSH administrativo por senha validado na retomada

## Prerequisitos instalados

- [x] `git` instalado
- [x] `docker.io` instalado
- [x] `docker-compose-v2` instalado
- [x] Docker service habilitado e iniciado
- [x] `docker --version` validado
- [x] `docker compose version` validado
- [x] `git --version` validado
- [x] `docker run --rm hello-world` validado

## Preparacao operacional

- [x] Diretorio `/opt/holiwater-lab` criado
- [x] Usuario `deploy` existe
- [x] Usuario `deploy` tem acesso sudo
- [x] Usuario `deploy` foi adicionado ao grupo `docker`
- [x] Nenhuma porta nova foi aberta
- [x] Nenhum deploy do app foi executado
- [x] Nenhum `docker compose` do app foi executado

## Documentacao

- [x] `Docs/Operations/VPS-LAB-BOOTSTRAP.md` criado
- [x] `Docs/Operations/README.md` atualizado

## Itens ainda pendentes para o LAB real

- [ ] SSH por chave validado de ponta a ponta
- [ ] Portas finais do app definidas
- [ ] Firewall do LAB finalizado
- [ ] Backup do stack real exercitado
- [ ] Rollback do stack real exercitado
- [ ] `env.lab` real definido fora do repo

## Nota operacional

O bootstrap foi concluido e revalidado por SSH administrativo no host novo.
