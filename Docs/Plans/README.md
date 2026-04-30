# Saved Plans

Use this folder to store approved plans and plan drafts that must be reviewed before execution.

## Operational truth boundary

- Plans in this folder are historical execution snapshots.
- They may contain old domains, old menu-link policies, and intermediate architectural decisions that were correct only at the time.
- Do not use `Docs/Plans/` as the current operational source of truth.
- Current operational truth lives in:
  - [CURRENT-STATE.md](../Operations/CURRENT-STATE.md)
  - [DEPLOY-RUNBOOK.md](../Operations/DEPLOY-RUNBOOK.md)
  - [RELEASE-LOG.md](../Operations/RELEASE-LOG.md)

## Audits
- `Holywater-Auditoria-Conversa-VPS-2026-04-19.md`: factual comparison of the latest live site chat reservation transcript
- `Holywater-Auditoria-Conversa-VPS-2026-04-19-checklist.md`: saved checklist for the same audit
- `Holywater-Central-Atendimento-Rebuild-Enterprise-audit.md`: audit of deterministic fallback surfaces still present in the public flow

## Active plans
- `Holiwater-LAB-V2-Plano-Mestre.md`: master plan for the LAB V2 hardening and execution sequence, based on the latest diagnostic report and current repo state
- `Holiwater-LAB-V2-Plano-Mestre-checklist.md`: complete execution checklist for the LAB V2 master plan, covering secrets, auth/RBAC, product core, channels, AI, CI/CD and LAB readiness
- `Holiwater-Plano-Mestre-Executivo-V2.md`: executive master plan for V2 decomposition, inventory parity, modular boundaries and phase-by-phase refactor governance; review version for the Inventory Guardian
- `Holiwater-Plano-Mestre-Executivo-V2-checklist.md`: execution checklist for the executive master plan, covering Phase 1 architecture docs, Phase 2 smoke, Phase 2.5 snapshot and the stop-before-Phase-3 rule
- `Holywater-Profissionalizacao-Chats-Enterprise-2026-04-23.md`: active quality-first plan to professionalize WhatsApp, site chat and Instagram with channel adapters, webhook intake, inbound queue, IA-first orchestrator, isolated state, domain tools, premium composer, reliable outbox, real-time central UI and regression transcripts
- `Holywater-Profissionalizacao-Chats-Enterprise-2026-04-23-checklist.md`: execution checklist and validation gates for the chat professionalization plan
- `Holywater-Central-Atendimento-Rebuild-Enterprise.md`: current enterprise rebuild plan for site chat, WhatsApp and Instagram around one central orchestrator, premium AI-first responses, real-time central UI, and outbox-based mutations
- `Holywater-Central-Atendimento-Rebuild-Enterprise-checklist.md`: execution checklist for the enterprise rebuild stages and validation gates
- Current checkpoint for the enterprise rebuild: live VPS smoke is green for `site_chat` and WhatsApp, full local test suite is green, Instagram remains blocked only by external Meta outbound credentials, and the only open internal validation gap is a full local HTTP smoke with a reachable local DB.
- `Holywater-Regras-De-Trabalho-Enterprise.md`: operating rules for continuous, audit-ready execution, escalation to WhatsApp/Telegram when required, and anti-regression guardrails
- `Holywater-Central-Atendimento-Arquitetura-Alvo.md`: target architecture objective for rebuilding WhatsApp, site and Instagram around one central orchestrator with thin channel adapters and separated domain modules
- `Holywater-Atendimento-Chats-IA-Primeiro-Premium.md`: current plan to make the chats premium and AI-first, with the backend acting as executor and safety layer instead of primary speaker
- `Holywater-Atendimento-Chats-IA-Primeiro-Premium-checklist.md`: execution checklist for the AI-first premium chat refactor and regression guardrails
- `Holywater-Central-Atendimento-IA-Principal-Humana.md`: plan to make the IA the principal voice of the central, keep tools and rules behind it, and leave the deterministic generator only as technical fallback
- `Holywater-Central-Atendimento-IA-Principal-Humana-checklist.md`: execution checklist for the IA-first central refactor stages
- `Holywater-Polimento-UI-Profissional.md`: professional UI polish plan for shell, dashboard, operational pages, attendance, settings, responsiveness, and accessibility; execution in progress
- `Holywater-Polimento-UI-Profissional-checklist.md`: operational checklist for stage-by-stage UI polish execution
- `Holywater-Cardapios-Premium-Unificados.md`: premium unification plan for the three public cardapios using the first menu as the visual baseline and removing customer-facing links to the old site
- `Holywater-Cardapios-Premium-Unificados-checklist.md`: execution checklist for the premium menu unification stages
- `Holywater-Central-De-Atendimento-Profissional-Expansao-Setores.md`: expansion plan for the premium central to multisetor service, complaint/suggestion flows, and automatic customer capture
- `Holywater-Central-De-Atendimento-Profissional-Expansao-Setores-checklist.md`: execution checklist for the central expansion stages

## Completed plans
- `Holywater-Central-Atendimento-Arquitetura-Enterprise.md`: refactor to split conversation state, normalization, policy, response composition, domain services, observability and enterprise handoff while keeping existing routes; completed and validated on the VPS
- `Holywater-Central-Atendimento-Arquitetura-Enterprise-checklist.md`: execution checklist for the enterprise architecture stages; fully completed and validated on the VPS
- `Holywater-Site-Profissionalizacao-SEO-Infra-Sociais.md`: public site professionalization for SEO, Search Console, social presence, and infra hygiene with stage checkpoints; stage 3, 4, and 5 completed, stage 2 intentionally deferred by user request and the plan closed
- `Holywater-Site-Profissionalizacao-SEO-Infra-Sociais-checklist.md`: execution checklist for the site professionalization stages; social presence, infra hygiene, and closure marked complete
- `Holywater-Remediacao-Fluxos-Publicos-Handoff-Dedupe-Suporte-Legado.md`: public-flow remediation plan for WhatsApp, Instagram, and site chat across the three houses; implemented and validated in the workspace
- `Holywater-Remediacao-Fluxos-Publicos-Handoff-Dedupe-Suporte-Legado-checklist.md`: completion checklist for the public-flow remediation plan
- `WhatsApp-Telegram-Instagram.md`: unified attendance and manager assistant plan
- `WhatsApp-Telegram-Instagram-modelo.md`: architecture model and data map for step 1
- `WhatsApp-Telegram-Instagram-persistencia.md`: persistence base and migration notes for step 2
- `WhatsApp-Telegram-Instagram-servico.md`: unified messaging service and webhook notes for step 3
- `WhatsApp-Telegram-Instagram-reservas.md`: reservation rules and validation notes for step 4
- `WhatsApp-Telegram-Instagram-painel-configuracoes.md`: unified panel and settings notes for step 5
- `WhatsApp-Telegram-Instagram-validacao-final.md`: final validation and closure notes for step 6
- `Holywater-Refino-Base-Real.md`: incremental refino of the real app for panel, mesas, reservas, central and brand
- `Holywater-Refino-Textos-Reservas-Cupons-Marca.md`: text cleanup, daily reservations, coupons, responsive tabs and logo upload
- `Holywater-Saneamento-Completo-Do-App.md`: remediation plan driven by the official validation report, completed and excluding the support OpenAI auth issue
- `Holywater-Verificacao-Fluxos-Gerente-Telegram-Carga-Simulados.md`: verification plan for simulated conversations, Telegram manager flows, load, and duplicate-flow audit without live providers
- `Holywater-Integracoes-Reais-Canais.md`: real provider integrations and webhook delivery for WhatsApp, Instagram, Telegram, and site chat (approved, completed)
- `Holywater-Validacao-Completa-Do-App.md`: end-to-end validation plan for logic, structure, functionality, security, and persistence
- `Holywater-Validacao-Total-Operacional-Site-App.md`: live end-to-end validation plan for the current public site, app, VPS, chat, reservations, tables, queue, OpenAI-only replies, and structural regressions
- `Holywater-Validacao-Total-Operacional-Site-App-checklist.md`: execution checklist for the live total validation plan
- `Holywater-Plano-Final-Tempo-Real-e-Fluxos-Operacionais.md`: consolidated master plan for real-time responses, manual handoff, reservation arrival confirmation, operational incoherences, and final validation; completed and closed
- `Holywater-Plano-Final-Tempo-Real-e-Fluxos-Operacionais-checklist.md`: stage-by-stage checklist for the consolidated master plan; completed and closed
- `Holywater-Consolidacao-Fluxos-Duplicados.md`: consolidation plan for duplicated site UI and overlapping public routes, with compatibility preserved during migration
- `Holywater-Consolidacao-Fluxos-Duplicados-checklist.md`: execution checklist for the consolidation plan and stage-by-stage saves
- `Holywater-Site-Integracao-Completa.md`: public site as the restaurant home page, with Holywater as source of truth for login, events, reservations, WhatsApp and chat; completed, validated, and deployed to the VPS
- `Holywater-Site-Integracao-Completa-checklist.md`: checklist for the site-to-app integration stages and final validation; completed and deployed to the VPS
- `Holywater-Fechamento-Operacional-Total.md`: final operating readiness plan for reservations, site chat, simulated WhatsApp, OpenAI key, login access, and full app smoke; completed and consolidated
- `Holywater-Fechamento-Operacional-Total-checklist.md`: operational checklist for the final readiness stages; completed and consolidated

## Superseded drafts
- `Holywater-Respostas-Tempo-Real-Central-Handoff-Manual.md`
- `Holywater-Melhoria-Final-Fluxos-Operacionais.md`
- These drafts were consolidated into `Holywater-Plano-Final-Tempo-Real-e-Fluxos-Operacionais.md`.

## Rule
- Every saved plan must follow `Docs/WORKFLOW.md`
- Every saved plan must include the real app state, steps, validation, docs, memory, and completion criteria
