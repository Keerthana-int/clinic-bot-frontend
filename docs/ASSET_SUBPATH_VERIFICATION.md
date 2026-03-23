# Sub-path asset verification (/clinic-bot/portal)

## Why 503 vs 404

| Request URL | Result | Cause |
|-------------|--------|--------|
| `https://<domain>/_next/static/...` | **503** | Request went to domain ROOT. Proxy has no app at `/` (or wrong backend) → Service Unavailable. **Fix:** Ensure no HTML emits root-relative `/_next/...` (basePath + assetPrefix + metadataBase at build time). |
| `https://<domain>/clinic-bot/portal/_next/static/...` | **404** | URL is correct but server returned Not Found. **Causes:** (1) Proxy strips path and forwards only `/_next/...` so Next.js (with basePath) doesn’t match; (2) `.next/static` missing or wrong in container; (3) Wrong file/hash. **Fix:** Proxy must forward FULL path; container must have `.next/static` from build. |

## Checklist: ZERO asset requests to `/`

- [ ] **next.config:** In production (`NODE_ENV=production`), `basePath` is **hardcoded** to `/clinic-bot/portal` (no env dependency). Local uses `NEXT_PUBLIC_BASE_PATH` or empty.
- [ ] **Dockerfile:** `NODE_ENV=production` and `rm -rf .next` before `npm run build`; `BUILD_SHA` passed from CI to bust cache; post-build `scripts/validate-basepath-build.sh` fails if root-relative `_next` URLs found.
- [ ] **Layout:** Root layout sets `metadataBase: new URL(basePath || '/', NEXT_PUBLIC_APP_URL)` so favicon/icons resolve under basePath. Fonts via Google Fonts link (no next/font).
- [ ] **No rewrites** that intercept or rewrite `/clinic-bot/portal/_next/*`.
- [ ] **No hardcoded `/`** in links, redirects, or asset `src`/`href`; use `next/link` and `next/navigation`.
- [ ] **Proxy:** Forwards full path `https://<domain>/clinic-bot/portal` and `https://<domain>/clinic-bot/portal/_next/*` to the Next.js container (no path stripping).

## Verify: Container serves `_next` from the correct path

1. **Inspect built HTML (in container or from deployed URL):**
   ```bash
   curl -s "https://dev1.linqmd.com/clinic-bot/portal" | grep -E '(_next/|href=|src=)'
   ```
   Every `_next`, `href`, and `src` for app assets must start with `/clinic-bot/portal/` (no root `/` only).

2. **Confirm static files exist in the image:**
   ```bash
   docker run --rm <your-image> ls -la /app/.next/static
   ```
   You should see `chunks/`, `css/`, `media/` (fonts), etc.

3. **Confirm build used basePath (optional):**
   ```bash
   docker run --rm <your-image> grep -r "basePath" /app/.next/ 2>/dev/null || true
   ```
   Or open a built page and check Network tab: all asset requests must be to `.../clinic-bot/portal/_next/...`.

## Required env (build time)

| Variable | Local | Production (Docker/CI) |
|----------|--------|-------------------------|
| `NEXT_PUBLIC_BASE_PATH` | unset or `''` | `/clinic-bot/portal` |
| `NEXT_PUBLIC_APP_URL` | unset (defaults to `http://localhost:3000`) | `https://dev1.linqmd.com` (or your domain) |

## After deploy

1. Open `https://<domain>/clinic-bot/portal`.
2. Open DevTools → Network; filter by Doc / JS / CSS / Font.
3. Confirm **every** request URL starts with `https://<domain>/clinic-bot/portal/` (no request to `https://<domain>/_next/...` or `https://<domain>/favicon.ico` at root).
