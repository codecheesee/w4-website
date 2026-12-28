# W4 — Designed to work

Static marketing concept site for **W4** with zero runtime npm dependencies, local subsetted web fonts, interactive previews, and a dev/prod CI/CD pipeline.

> **Status:** Concept / testing preview. All interactive controls show illustrative previews rather than live backend integrations.

## Live Test Deployment (GitHub Pages)

- **Production branch (`main`):** https://codecheesee.github.io/w4-website/

## Local Development

Requires **Node.js 20+** (for checks & build) and Python 3 (or any static server) for local preview.

```bash
# Run syntax, asset, anchor, secret, and reference-asset checks
npm run check

# Build the production static bundle into dist/
npm run build:prod

# Preview the built site locally on http://localhost:8080/
npm run preview
```

On Windows without `python3`, run `py -m http.server 8080 --directory dist`.

## Branches & CI/CD Pipeline

| Branch / Event | Workflow | What it runs |
| --- | --- | --- |
| Push to `develop`, or PR to `develop` / `main` | `.github/workflows/ci-dev.yml` | `npm run check` → `npm run build:dev` → verifies `dist/` → uploads build artifact (`w4-dev-dist-*`, 14-day retention) |
| Push to `main`, or manual dispatch | `.github/workflows/deploy-pages.yml` | `npm run check` → `npm run build:prod` → deploys `dist/` to **GitHub Pages** |

## Project Structure

- `index.html` — semantic markup, hero, interactive builder, connected hub, stacked discipline cards, closing section
- `atelier.css` — responsive layout, local `@font-face` definitions, color tokens, motion & reduced-motion rules
- `atelier.js` — spring-physics hero mark, scroll progress, chapter rail, interactive previews
- `planner.js` — auto-routing engine across 5 diagnostic tools + live browser DoH DNS & RDAP domain checks
- `report.html` / `report.css` / `report.js` — dedicated shareable diagnostic hub (live DNS/mail audit, time-leak calculator, launch checklist, SEO/AI visibility audit, reliability risk audit, and lead invite)
- `worker/audit-api.js` — optional Cloudflare Worker backend for PageSpeed Insights, HTML/robots inspection, Workers AI summaries, and lead capture
- `assets/` — subsetted `.woff` + fallback `.ttf` fonts, SIL OFL licenses, responsive WebP images, `grain.png`, adaptive `favicon.svg`, and untouched reference SVGs
- `scripts/check.mjs` — zero-dependency static verification script
- `scripts/build.mjs` — outputs deploy-ready `dist/` (including `.nojekyll`, Cloudflare-ready `_headers`, and `build-info.json`)
- `SHA256SUMS.txt` — original reference asset integrity manifest

## Migrating to Cloudflare Pages Later

All paths in `index.html`, `atelier.css`, and `atelier.js` are relative, and `scripts/build.mjs` already writes `dist/_headers` with security and cache headers. To move from GitHub Pages to Cloudflare Pages:

1. Connect this GitHub repository in **Cloudflare Dashboard → Workers & Pages → Create**.
2. Set **Build command** to `npm run build:prod` and **Build output directory** to `dist`.
3. Optionally uncomment the `deploy-cloudflare` job in `.github/workflows/deploy-pages.yml` and add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets.
