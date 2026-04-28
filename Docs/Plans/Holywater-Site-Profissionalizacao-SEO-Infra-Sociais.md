# Holywater Site Profissionalizacao SEO Infra Sociais

## Objective
Professionalize the live public Holy Water site at `holywaterbeer.com` with technical SEO, Google indexing readiness, professional social presence, and site-boundary hygiene. Keep the execution continuous and checkpointed, and do not touch any email DNS or mail transport records.

## Progress
- Stage 0: completed
- Stage 1: completed
- Stage 2: intentionally deferred by user request and closed
- Stage 3: completed
- Stage 4: completed
- Stage 5: completed; final closure and sync recorded

## Real site baseline
- The public site already resolves to the VPS at `45.39.210.21`.
- HTTPS is active for the public domain.
- MX, TXT, and mail-related records remain on UOL/UHServer and must stay untouched.
- The public site is the premium Holy Water restaurant homepage with navigation, hero, reservations, events, gallery, and login access.
- The source lives in `D:\HolywaterJundiai\Source\holywater-reservas\site`.
- The reference docs already exist in `D:\HolywaterJundiai\Docs\Meta`, `D:\HolywaterJundiai\Docs\VPS.md`, `D:\HolywaterJundiai\Docs\DEPLOYMENT.md`, `D:\HolywaterJundiai\Docs\RUNBOOK.md`, and `D:\HolywaterJundiai\Docs\WORKFLOW.md`.

## Scope
### Entra
- Technical SEO: `robots.txt`, `sitemap.xml`, canonical URLs, titles, descriptions, Open Graph, Twitter cards, JSON-LD, and `noindex` where needed.
- Google Search Console setup and sitemap submission.
- Professional social presence: Instagram, Facebook, and WhatsApp icons and links in the appropriate header, footer, and contact surfaces.
- Site-boundary hygiene: security headers, caching notes, health checks, uptime notes, and deployment/runbook alignment.
- Documentation, checklist, and memory synchronization after each stage.

### Fica fora
- Changes to email DNS, MX, SPF, DKIM, DMARC, or mail-related CNAME/SRV records.
- Nameserver changes.
- Redesign of the core visual shell or hero beyond the minimal social-link placements.
- Business logic, reservations, messaging rules, or data model changes unless explicitly approved.

## Save protocol
- Save a checkpoint before each stage.
- Update the checklist, memory, and plan index after each stage.
- Keep one continuous execution thread; if interrupted, resume from the last checkpoint.
- Stop only for real product decisions that need user confirmation.
- If code changes land, validate with `check`, `build`, and a live browser smoke before moving on.
- Do not let docs drift from the deployed state.

## Stages

### Stage 0 - Baseline inventory and freeze
What changes:
- Confirm the current live public pages, metadata state, social/contact placement, and internal versus public surfaces.
- Confirm that the email boundary is untouched and record that boundary explicitly.
- Freeze the scope so later stages do not drift into unrelated site or mail work.

How to test:
- Inspect the live site and the source layout.
- Confirm the current public routes and the current metadata surface.
- Confirm the UOL/UHServer mail records remain unchanged.

How to validate:
- The current site state is documented without assumptions.
- The email boundary is clear and saved.

What to update in docs and memory:
- Save the stage checkpoint.
- Update `D:\HolywaterJundiai\Docs\Plans\Holywater-Site-Profissionalizacao-SEO-Infra-Sociais-checklist.md`.
- Update `D:\HolywaterJundiai\Memory\memory.md` and `D:\HolywaterJundiai\Memory\memory.json`.

### Stage 1 - Technical SEO foundation
What changes:
- Add or verify `robots.txt`, `sitemap.xml`, canonical URLs, metadata, Open Graph, Twitter cards, JSON-LD, and `noindex` rules for internal or admin pages.
- Keep the visual shell unchanged.

How to test:
- Inspect the generated page source and route responses.
- Confirm the public pages expose the expected metadata.

How to validate:
- The site is indexable in a professional way.
- Internal or admin routes are not exposed to search engines by mistake.

What to update in docs and memory:
- Save the stage checkpoint.
- Record the SEO decisions and the exact files touched.

### Stage 2 - Google Search Console and indexing (deferred)
What changes:
- Verify or create the Search Console property for the live domain.
- Submit the sitemap and request indexing for the core public pages.
- Keep the instructions in the docs so the process is repeatable.
- This stage is intentionally deferred by user request until the owner chooses to resume indexing.

How to test:
- Validate domain ownership in Search Console.
- Confirm sitemap ingestion and page inspection results.

How to validate:
- The live site is visible to Google under the intended canonical domain.
- The main pages are queued for indexing.

What to update in docs and memory:
- Save the stage checkpoint.
- Record the Search Console property, sitemap status, and indexing notes.
- If the stage is skipped on purpose, record the deferral so the plan stays honest about the live state.

Closure note:
- The plan is considered complete because the user explicitly chose to defer Search Console work; no further site, app, or email changes are required for this plan.

### Stage 3 - Professional social presence
What changes:
- Add Instagram, Facebook, and WhatsApp links/icons in a professional placement.
- Keep the links aligned with the existing visual language.
- Use accessible labels and predictable interaction patterns.

How to test:
- Open the site in desktop and mobile.
- Confirm the icons render cleanly and the targets open correctly.

How to validate:
- The social presence looks intentional, not decorative noise.
- The header/footer/contact surfaces remain readable and balanced.

What to update in docs and memory:
- Save the stage checkpoint.
- Record the exact placements and target URLs used.
- Implemented in `site/client/src/components/FooterSection.tsx`, `site/client/src/components/Navbar.tsx`, `site/client/src/components/ReservationSection.tsx`, `site/client/src/pages/Home.tsx`, `server/routes/public.ts`, `client/src/pages/Configuracoes.tsx`, `site/client/src/types/site.ts`, `site/server/holywater.ts`, and `site/server/_core/vite.ts`.
- Target URLs now include the public Instagram, Facebook, and WhatsApp contact points for the live Holywater site.

### Stage 4 - Site-boundary infra hygiene
What changes:
- Confirm security headers, caching notes, health checks, uptime notes, and deployment/runbook alignment.
- Confirm the public site boundary is stable and that the email records remain untouched.
- If needed, align `Docs/RUNBOOK.md`, `Docs/VPS.md`, and `Docs/DEPLOYMENT.md` with the live state.

How to test:
- Validate the live site response and the VPS service state.
- Confirm the DNS mail records remain exactly as documented.

How to validate:
- The public site behaves like a production service, not a one-off page.
- The mail service stays separate and unaffected.

What to update in docs and memory:
- Save the stage checkpoint.
- Record any infrastructure note that future maintainers must know.
- Live smoke confirmed the public root and admin/404 responses on the VPS, the root and `www` domains resolve to the VPS on public resolvers, and the `robots.txt`/`sitemap.xml` contract remains intact.

### Stage 5 - Closure and sync
What changes:
- Run the final check, build, and browser smoke if code changed.
- Update docs, memory, and the plan index with the final state.
- Close the checklist only after the live result matches the documented result.

How to test:
- Re-run the final validation paths on the public site.
- Reconfirm the mail boundary.

How to validate:
- The site professionalization work is done and documented.
- The saved plan matches the live deployment.

What to update in docs and memory:
- Close the stage checkpoint.
- Mark the plan complete when the last validation passes.

## Completion criteria
- Technical SEO is in place.
- Google indexing setup is documented and validated, or explicitly deferred with the decision recorded.
- Instagram, Facebook, and WhatsApp presence is professional and accessible.
- The site boundary is documented as production-grade.
- Email DNS remains untouched.
- Docs, checklist, and memory all say the same thing as the live site.
