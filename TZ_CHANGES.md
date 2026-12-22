# Tanzania changes to upstream files

This fork (`openLMIS-TZ/openlmis-ui`) adds Tanzania eLMIS behaviour to the upstream OpenLMIS UI.
The plan is in the eLMIS docs repo: `react-ui-evaluation/REACT_UI_PARITY_PLAN.md`.

Tanzania code lives in its own files where possible: `src/lib/tz-*.ts`, `src/features/tz-*/`,
`public/tz-*`. This file lists every **upstream** file we change, so an upstream merge knows
where to look. Keep it up to date in the same PR as the change.

When you merge upstream `master` into `develop`:

1. Resolve conflicts in the files below, keeping both the upstream change and ours.
2. Run `pnpm build`, `pnpm check`, `pnpm lint:ds` and `pnpm test:run`.
3. Remove a row when upstream ships the same behaviour, and delete our copy.

## Upstream files changed

| File | Change | Why | Upstream PR candidate |
|---|---|---|---|
| `src/lib/config.ts` | `BRAND` reads `VITE_APP_NAME`; `NAV_GROUPS` wrapped in `withTzNav(...)` | Deployment name; TanzaniaUI menu order | Yes (`VITE_APP_NAME`) / No (menu order) |
| `src/lib/app-configuration.ts` | `DEFAULT_LOGO_URL` reads `VITE_DEFAULT_LOGO` | Deployment logo without the Settings backend | Yes |
| `src/lib/theme-presets.ts` | `DEFAULT_THEME_PRESET` reads `VITE_DEFAULT_THEME_PRESET` | Deployment colours (TZ teal) | Yes |
| `Dockerfile` | Build args `APP_NAME`, `DEFAULT_LOGO`, `DEFAULT_THEME_PRESET`; health check uses `127.0.0.1` | Branding at build time; `localhost` resolves to `::1` on Alpine while nginx listens on IPv4 only, so the container was always "unhealthy" | Yes (both) |
| `.env.example` | Documents the three branding variables | - | Yes |
| `.github/workflows/build-develop.yml`, `build-main.yml` | Pass the TZ branding build args (TZ-only files) | - | No |

## Tanzania-only files

| File | What |
|---|---|
| `src/lib/tz-nav.ts`, `src/lib/tz-nav.test.ts` | Main menu order: Requisitions, Orders, BUQ, Stock Management, CCE, Reports, ..., Administration |
| `scripts/tz-compare.mjs`, `scripts/tz-compare.pages.json` | Side-by-side check: opens each page pair in TanzaniaUI and this UI as one user, saves screenshots and API errors |
| `public/tz-logo.png` | Tanzania coat of arms (from TanzaniaUI `branding-tanzania/logo1.png`) |
| `TZ_CHANGES.md` | This file |

## Local development

TZ branding for `pnpm dev` goes in `.env.development.local` (git-ignored), not `.env`, so that
Vitest (mode `test`) keeps the upstream defaults:

```bash
VITE_APP_NAME=eLMIS
VITE_DEFAULT_LOGO=tz-logo.png
VITE_DEFAULT_THEME_PRESET=teal
```

## Side-by-side check

Run against the local `tz_test_env` (TanzaniaUI) and the dev server:

```bash
LEGACY_URL=https://test.elmis.or.tz V2_URL=http://127.0.0.1:9000 \
  node scripts/tz-compare.mjs scripts/tz-compare.pages.json /tmp/tz-compare <username> <password>
```

Each entry in the pages file is `{ "name", "legacy", "v2", "waitMs"? }`, with `legacy` a
TanzaniaUI hash route and `v2` a path in this UI. The output folder gets
`<name>.legacy.png`, `<name>.v2.png` and `results.json` (API errors per page).
