# Tables UI Browser Audit

Last reviewed: `2026-05-03`

## Scope

This audit documents the browser validation done for the `Mesas` screen in the LAB V2 app, with emphasis on:

- room/salon selection
- `Status automatico`
- `Criar mesa`
- `Limpar selecao`
- visible state changes after interaction
- backend requests triggered by the screen

This file is meant for future UI work and for the architect review trail.

## Environment

- LAB V2 host: `holywater-lab-v2`
- LAB V2 IP: `45.39.210.196`
- LAB root: `/opt/holiwater-lab`
- LAB commit validated in this audit: `b55a6b8ec0d6eafa3da73540b2b9d1a60219ea86`
- Browser surface used: Chromium/Playwright via shell fallback

## Method

1. Opened the app login page.
2. Logged in with the temporary LAB admin user.
3. Navigated to `/mesas`.
4. Checked whether the screen controls were enabled.
5. Triggered `Criar mesa` and verified the prompt.
6. Triggered `Status automatico` and `Limpar selecao`.
7. Observed API requests emitted by the screen.
8. Cross-checked the earlier visual browser session for the room selector behavior.

## Test Matrix

| Test | Action | Observed result | Notes |
| --- | --- | --- | --- |
| Login | Submit credentials on `/login` | Login succeeded and navigation continued into the app | Login form works with the real LAB user. |
| Mesas page load | Open `/mesas` after login | Page rendered successfully | No runtime crash or blank screen. |
| Room selector | Inspect the salon selector behavior | The selector is operational; an earlier visual browser session showed the room label changing from `Holy Water Jundiaí` to `FULL_AUDIT_2026_05_02_150329 Room` | The control is not a plain native `<select>` in the current headless run; it behaves like a custom dropdown/trigger. |
| `Status automatico` | Click the button | Button responded without error | The screen refreshed the operational state. |
| `Criar mesa` | Click the button | Prompt opened with `Codigo da mesa (ex: M01)` | Confirms the action is wired. No mesa was created because the prompt was dismissed. |
| `Limpar selecao` | Click the button | The screen responded normally and selection cleared | No error or freeze. |
| API requests | Observe network requests from the screen | Requests returned `200` for `/api/auth/me`, `/api/tables`, `/api/tables/rooms`, `/api/reservations`, `/api/waitlist`, `/api/settings`, `/api/occupancy` | Confirms the page is talking to the backend correctly. |

## Key Evidence

### UI behavior confirmed

- The room/salon control is functional in the browser.
- The action buttons are functional in the browser.
- `Criar mesa` opens the expected prompt instead of silently failing.
- `Status automatico` and `Limpar selecao` both respond to clicks.

### Network requests observed

- `/api/auth/login` -> `200`
- `/api/auth/me` -> `200`
- `/api/tables` -> `200`
- `/api/tables/rooms` -> `200`
- `/api/reservations?date=2026-05-03` -> `200`
- `/api/waitlist` -> `200`
- `/api/settings` -> `200`
- `/api/occupancy?date=2026-05-03&time=20:00` -> `200`
- `/api/tables?roomId=8abf4ff6-93b9-45a1-a436-08da6f331202` -> `200`
- `/api/waitlist?roomId=8abf4ff6-93b9-45a1-a436-08da6f331202` -> `200`
- `/api/reservations?date=2026-05-03&roomId=8abf4ff6-93b9-45a1-a436-08da6f331202` -> `200`
- `/api/occupancy?date=2026-05-03&time=20:00&roomId=8abf4ff6-93b9-45a1-a436-08da6f331202` -> `200`

## False Lead Discarded

During browser validation, a page-context fetch to `/api/auth/me` returned `401 missing_token` in an earlier attempt. That was not treated as a product failure, because it did not include the app session token. The actual UI login and subsequent authenticated network requests worked.

## Findings

1. The button wiring is not the source of the observed issue.
2. The salon selector is also not the source of the observed issue.
3. The current UI appears to use a custom selector/trigger instead of a native `<select>`.
4. The login form can be used, but the inputs are not especially friendly for automation/accessibility because labels are not as explicit as they could be.

## UI Follow-up Suggestions

If the architect wants to improve the screen further, the likely UI refinements are:

- add clearer labels/test ids for the login inputs and salon selector
- make the current salon state more explicit after selection
- give more direct feedback after `Criar mesa`
- consider a more obvious affordance for `Status automatico` vs manual refresh
- keep the map/panel selection feedback visually stronger when a table is selected

## Conclusion

The browser audit does not indicate a broken button wire-up or a broken salon selector. If a user still reports trouble, the next place to inspect is the state transition after click, the visual feedback around selection, or a UX improvement rather than the event handlers themselves.
