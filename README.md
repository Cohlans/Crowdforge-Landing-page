# CrowdForge Pro landing page
All files sit at the top level. Payment code is the single file _worker.js (no functions folder).

Static site in `public/`, serverless API in `functions/api/`. No database.

## Setup (about 15 minutes)
1. **Paystack (Naira account)**: Products > Plans: create Monthly, Quarterly and Annual plans in NGN (at N1,410/$: 844600, 2113600, 7048600 kobo). Copy each PLN_ code. Lifetime ($129.99 = 18328600 kobo) needs no plan. Page shows USD; Paystack charges NGN. Set PLAN_* and AMOUNT_* variables to match (see .dev.vars.example).
2. **Resend** (free tier is fine): verify a sending domain, create an API key. This emails licence keys and renewal keys.
3. **Cloudflare Pages**: upload this folder (Direct Upload or Git). Build command: none. Output directory: `public`.
4. Pages > Settings > Variables and Secrets (add as *secrets*): see `.dev.vars.example`. `LICENSE_SECRET_HEX` is the 32-byte Ed25519 seed (64 hex chars) matching the public key inside your add-on's licensing.py.
5. Paystack > Settings > API Keys & Webhooks: Webhook URL = `https://YOUR-SITE/api/webhook`.
6. Edit `SUPPORT_EMAIL` at the top of `public/app.js`. Add `public/assets/demo.mp4` (and optional `poster.jpg`).
7. Test with `sk_test_` keys first, then switch to live keys.
