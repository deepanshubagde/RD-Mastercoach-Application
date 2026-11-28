# RD Monkhood Master Coach Application

Mobile-optimized application form with live Google Sheets lead tracking and an instant personalized confirmation page.

## Cloudflare Pages Deployment Settings

Connect your GitHub repository in **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git** and use these settings:

| Setting | Value |
| --- | --- |
| **Framework preset** | `Vite` |
| **Build command** | `npm run build` |
| **Build output directory** | `dist` |
| **Node.js version** | Auto-detected from `.node-version` (`22.14.0`) |

### Optional Environment Variable
- `VITE_GOOGLE_SHEETS_WEBHOOK_URL` — Deployed Google Apps Script Web App URL (defaults to the already-connected Monkhood Sheet webhook if left unset).

## Local Development

```bash
npm install
npm run dev
```

## Production Build Verification

```bash
npm run lint
npm run build
npm run preview
```

## Google Sheets Live Sync Script
The full v2 Google Apps Script (supporting live `Filling Form...` → `Submitted` row upserts) is included in [`google-apps-script.gs`](./google-apps-script.gs).
