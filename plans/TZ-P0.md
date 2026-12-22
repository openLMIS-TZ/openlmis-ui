# TZ-P0: Tanzania foundations

Tanzania eLMIS parity plan, phase P0. The full plan is in the eLMIS docs repo:
`react-ui-evaluation/REACT_UI_PARITY_PLAN.md`.

## Scope

- Tanzania branding without the Settings backend: app name, logo and colour theme as build
  settings (`VITE_APP_NAME`, `VITE_DEFAULT_LOGO`, `VITE_DEFAULT_THEME_PRESET`; Docker build args
  `APP_NAME`, `DEFAULT_LOGO`, `DEFAULT_THEME_PRESET`). The fork's image workflows pass `eLMIS`,
  the coat of arms and `teal`. Upstream defaults are unchanged when the settings are empty.
- Main menu in TanzaniaUI order: Requisitions, Orders, BUQ, Stock Management, CCE, Reports, then
  Administration (`src/lib/tz-nav.ts`).
- Container health check: `wget http://localhost/healthz` resolves to `::1` on Alpine, and nginx
  listens on IPv4 only, so every container was reported unhealthy. It now uses `127.0.0.1`.
- `TZ_CHANGES.md`: every upstream file the fork changes.
- `scripts/tz-compare.mjs`: opens page pairs in TanzaniaUI and this UI as one user, with
  screenshots and API errors per page.
- The Verify pass of the parity plan, recorded below.
- Not in scope: a "Try the new UI" link in TanzaniaUI. Who sees it is a pilot decision.

## Summary

The new UI now shows the Tanzania coat of arms, the eLMIS name and the TanzaniaUI teal on the
sign-in page and in the sidebar. The main menu follows TanzaniaUI. Upstream reads branding from
`GET /api/appConfiguration`, which our referencedata does not have yet. An administrator's
branding from that endpoint still wins once it exists.

## Acceptance Criteria

| AC | How it is met | How it is checked |
|---|---|---|
| Sign-in and sidebar show the coat of arms, eLMIS and teal | Build settings; fork workflows pass the TZ values | Browser on the dev server; production build contains `tz-logo.png` |
| An empty setting keeps the OpenLMIS name, logo and blue theme | `|| 'OpenLMIS'`, `|| 'olmis.png'`, preset name check | Upstream `app-configuration` and `theme-presets` tests unchanged and passing |
| Main menu order matches TanzaniaUI, Administration last | `withTzNav` sorts the `nav.menu` group only | `src/lib/tz-nav.test.ts` |
| The container reports healthy | Health check on `127.0.0.1` | On the test server: `127.0.0.1/healthz` 200, `localhost/healthz` refused |

## Verify pass (2026-12-22)

How checked: the new UI source on `develop` (`14c46b3`, upstream `e27bab7`), TanzaniaUI
`develop` and open PRs, and the side-by-side script as `emuya` on 8 page pairs (Home, R&R view,
approve, convert, View Orders, Manage POD, facilities, templates): every page loaded in both
UIs with no API errors. Rows whose behaviour needs a write or a full cycle move to the first
task of their phase.

| Plan row | Result |
|---|---|
| R2 calculations | Upstream has the TZ columns and `enableAvgConsumptionForCurrentPeriod`. Compare values on real R&Rs: first task of P2 |
| R4 skip, priority drugs, malaria | Skip controls present. **Missing:** priority drugs (`ftap.priorityDrug`, `orderable.extraData.priorityDrug`) and the malaria validation tab (`requisitionMalariaValidationViewTab`, `common.malaria_validations`) |
| R6 patients tab | Present (`patients-grid.tsx`, template `patientsTabEnabled`) |
| R7 template settings | `enableAvgConsumptionForCurrentPeriod` present. The beginning balance freeze was reverted in TanzaniaUI (`f311a6a`), nothing to port |
| R9, R10 save status and errors | Different model (device drafts, `requisition-draft-status.tsx`). Compare in P2 |
| R13 approval | Approved quantity is editable in approve and batch approve. TZ second-approval calculations: P2 |
| R14, A10 facility code in pickers | **Missing:** pickers show the name only |
| R15 print, R16 Proceed | Present in code (print API, initiate). Test in P2 |
| R17 report-only, emergency | Present |
| O4 order print | Present (`order-row-buttons.tsx`). Test in P3 |
| B3, B4 BUQ create and approve | Test after P1 |
| B9 BUQ categories, data import | Manage BUQ and Data Import present. Compare in P4 |
| B12 currency | Shown on BUQ screens. Check TZS in P4 |
| A2 primary health care | **Present** upstream (`facility-type-form`). Row closed |
| A3 delete a facility's program | **Missing** |
| A4 processing periods | Edit present. **Missing:** delete (TZ endpoint `/api/tzProcessingPeriods/:id`) |
| A5 requisition groups, zones | Present (new and edit routes). Compare in P5 |
| A6 skip second approval | **Missing** (`supervisoryNode.extraData.skipSecondApproval`) |
| A7 template settings | Patients tab, rejection reasons and average consumption present. TZ "requisition only" flag: check in P5 |
| A9 TZ rights | MOH and PoRALG approval present (`reference-data/lib/roles.ts`). `EDIT_BUQ_ANY_STATUS`, `PREPARE_BUQ`: check in P4 |
| H2 home | Upstream home cards present. **Missing:** reporting rate panel |
| H3 reports, H9 errors | Test in P6 and P2 |
| New: date display | Lists show `Jun 1, 2023`; TanzaniaUI shows `01/06/2023`. Upstream formats display dates by locale. Decide whether to change it |

## Test server change (for whoever owns `ubab/openlmis-deployment`)

After this branch is merged to `develop` and the workflow builds the image:

- `.env`: `OL_UI_VERSION=0.1.0-SNAPSHOT-<new sha8>` (now `0.1.0-SNAPSHOT-52c5f94e`, from
  2026-11-09).
- `settings.env` or the `openlmis-ui` service environment: `SHOW_REQUISITION_LESS_ORDER=true`
  (TanzaniaUI has it on in its build config). `REPORTING_SERVICES` already defaults to
  `common,requisitions`, and `LEGACY_UI_URL` to the same host.
- No nginx or Consul change.
