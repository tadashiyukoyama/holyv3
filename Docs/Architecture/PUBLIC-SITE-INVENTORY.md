# Public Site Inventory

This document inventories the public site surface and keeps it separate from the internal admin app.
It is documentation only and does not start Phase 8.

Use it together with:

- [FUNCTIONAL-FLOW-PARITY-MATRIX.md](FUNCTIONAL-FLOW-PARITY-MATRIX.md)
- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [FLOW-ACCEPTANCE-CRITERIA.md](FLOW-ACCEPTANCE-CRITERIA.md)
- [PRODUCTION-RISK-REGISTER.md](PRODUCTION-RISK-REGISTER.md)

## Public domains

- Public restaurant site: `https://holywaterbeer.com`
- Internal app login: `https://app.meugerenciador.pro/login`

## Public route inventory

| Path | Type | Content | Data source | Notes |
| --- | --- | --- | --- | --- |
| `/` | public home | Hero, menu entrypoints, reservation entrypoint, chat widget, footer | public site copy and content blocks | Main public landing page |
| `/restaurante` | public home alias | Same public home experience | shared public shell | Alias / route family for restaurant home |
| `/cardapio-hw` | public menu | Official restaurant menu | published menus and menu copy | Canonical public menu route |
| `/cardapio-teste` | public menu test / preview | Test menu view used for validation | menu preview content | Should not become the main customer path |
| `/drinks` | public menu / content | Drinks menu family | menu translation and published content | Public menu surface |
| `/fabrica` | public content | Brewery / factory presentation | public content blocks | Public brand page |
| `/unidades` | public content | Unit list and contacts | public copy and maps | Helps customers choose a house |
| `/cardapio-jundiai` | public menu | Jundiai-specific menu family | menu copy and published assets | Public compatibility path |
| `/cardapio-scs` | public menu | Sao Caetano menu family | menu copy and published assets | Public compatibility path |
| `/eventos` | public content | Events landing page | public event data | Public event entrypoint |
| `/loja` | public commerce / content | Store surface | public content blocks | Public site surface |
| `/links` | redirect / hub | Link hub for the unit or brand family | public shell | Keep public and non-sensitive |
| `/hw-jundiai` | public hub | Jundiai-specific public hub | public shell and copy | Compatibility public surface |
| `/admin` | internal / not public | Admin surface for the public-site package | internal app bundle | Must not leak into public metadata |

## Public API inventory

| Path | Purpose | Data returned | Risk |
| --- | --- | --- | --- |
| `/api/public/site/snapshot` | public snapshot for the published site | published content snapshot | high if it leaks internal drafts |
| `/api/public/events` | public event list | current public events | medium |
| `/api/public/reservations` | public reservation intake | reservation result / validation | high because it writes operational data |
| `/api/public/site-chat` | public chat bridge | public reply / chat result | high because it touches messaging and AI |

## Public content and assets

| Area | Examples | Notes |
| --- | --- | --- |
| Site shell | `PublicPageShell`, `SiteSeo`, `Navbar`, `FooterSection` | Should stay clean and responsive |
| Hero / landing | `HeroSection`, `AboutSection`, `Map` | Public-facing brand entrypoints |
| Menu / content | `MenuSection`, `PremiumMenusSection`, `DigitalMenusSection`, `MenuPdfGallery` | Menu content must point to the correct public assets |
| Events | `EventsSection`, event pages | Public event content and CTAs |
| Reservation UI | `ReservationSection`, `ChatWidget` | Public intake bridge; should not expose admin-only behavior |
| Copy source | `site/client/src/lib/publicSiteCopy.ts` | Main source of public copy and language |
| Menu sources | `publishedMenus.ts`, `menuTranslations.ts` | Keep public menu content synchronized |
| Static assets | `site/client/public/house-maps`, `menu-pdf`, `menu-preview`, `menu-real`, `menu-real-hd`, `wp-content/uploads` | Must stay available for public pages |
| SEO / crawl | `robots.txt`, `sitemap.xml` | Search-engine facing assets |
| Debug / version assets | `__manus__/debug-collector.js`, `__manus__/version.json` | Keep internal or low-risk; do not expose private data |

## Mobile / performance / SEO guardrails

- The public site must keep a responsive layout on phone and desktop.
- Hero, menu and chat widgets must not block quick interactions.
- Public assets should continue to be served from the static folders already used by the site.
- The site should keep its SEO metadata and sitemap without exposing internal app routes.

## Restrictions and mocks

- Do not expose admin routes, backend internals or draft-only text on the public site.
- Do not replace production menu data with mocks in customer-facing flows.
- Do not let the public site become a second chat stack; it is a bridge to the main app and messaging domain.
- Keep the public menu and reservation routes factual, not toy/demo content.

## Notes

- The public site package is separate from the internal app, but it still depends on the same operational source of truth for content and reservations.
- Any future settings or content refactor must preserve the public site snapshot and the public reservation/chat bridge.
