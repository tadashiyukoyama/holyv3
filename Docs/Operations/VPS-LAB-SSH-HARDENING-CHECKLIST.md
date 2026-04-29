# VPS LAB SSH Hardening Checklist

## Confirmacoes de partida

- [x] Host confirmado como nao Klaus
- [x] Hostname e IP confirmados
- [x] Sistema operacional identificado
- [x] Usuario operacional `deploy` existente

## Chave e permissoes

- [x] Chave publica `holiwater-lab-vps` instalada em `deploy`
- [x] `~/.ssh` com permissao `700`
- [x] `authorized_keys` com permissao `600`
- [x] Ownership correto do usuario `deploy`

## SSH

- [x] `AuthorizedKeysFile` reabilitado via include minimo
- [x] `sshd -t` passou
- [x] `systemctl reload ssh` executado
- [x] SSH por chave para `deploy` validado

## Operacao do LAB

- [x] `deploy` esta no grupo `sudo`
- [x] `deploy` esta no grupo `docker`
- [x] `docker --version` validado
- [x] `docker compose version` validado
- [x] `docker run --rm hello-world` validado
- [x] `/opt/holiwater-lab` acessivel

## Documentacao

- [x] `Docs/Operations/VPS-LAB-SSH-HARDENING.md` criado
- [x] `Docs/Operations/README.md` atualizado

## Guardrails mantidos

- [x] Nenhum deploy do app foi executado
- [x] Nenhum `docker compose` do app foi executado
- [x] Nenhuma migration foi executada
- [x] Nenhum dominio ou TLS foi configurado
- [x] A VPS Klaus nao foi tocada
- [x] Senha de `root` nao foi removida nesta etapa

## Nota operacional

O acesso por chave agora funciona para o usuario operacional `deploy`, e o acesso por senha foi mantido como fallback temporario para evitar lockout antes do primeiro deploy remoto.
