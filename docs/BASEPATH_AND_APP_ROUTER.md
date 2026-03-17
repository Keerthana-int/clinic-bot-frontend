# basePath + App Router: One Correct Strategy

## 1. Is basePath + nested route `app/clinic-bot/portal/page.tsx` invalid?

**Yes, it is problematic.** With `basePath = "/clinic-bot/portal"`:

- **App root** (/) is served at URL **/clinic-bot/portal** → `app/page.tsx`.
- A route at **app/clinic-bot/portal/page.tsx** is served at URL **/clinic-bot/portal/clinic-bot/portal** (basePath + route path).

So you are **not** double-serving the same URL, but:

- Having a **route segment that literally equals the basePath string** (`clinic-bot/portal`) can confuse Next.js when resolving asset URLs and RSC payload paths. Some code paths may emit root-relative `/_next/...` for one route and prefixed URLs for another, causing **mixed asset URLs**.
- You get **two page trees** (root page + nested page) with different chunk names; the document shell or preloads can end up with inconsistent bases → **503 for root requests, 404 for sub-path requests** when the wrong chunk or wrong base is used.

So: **do not** use both basePath and a nested route whose path equals the basePath. Use **one** strategy.

---

## 2. How App Router resolves routes when basePath is set

- **basePath** is a **prefix** applied to the **entire app**. All routes and all asset URLs are under that prefix.
- **Route resolution**: File `app/page.tsx` → URL **basePath + /** = `/clinic-bot/portal`. File `app/foo/page.tsx` → URL **basePath + /foo** = `/clinic-bot/portal/foo`.
- **Asset URLs**: With `basePath` and `assetPrefix` set, Next.js emits script/link URLs like **basePath + /_next/...** = `/clinic-bot/portal/_next/...`.
- **Single app root**: The “root” of the app (/) is the only logical root; everything else is under it. There should be **one** page at app root (`app/page.tsx`) that serves the main entry URL (`/clinic-bot/portal`).

---

## 3. The ONE correct strategy for production

**Use basePath and a flat App Router.**

- **Keep** `basePath = "/clinic-bot/portal"` and `assetPrefix = "/clinic-bot/portal/"` in `next.config`.
- **Do not** add a route at `app/clinic-bot/portal/page.tsx`. Rely on **app/page.tsx** as the only page at the app root so that **https://&lt;domain&gt;/clinic-bot/portal** is served by `app/page.tsx`.
- **Remove** the nested route `app/clinic-bot/portal/` so you do not double-apply the path and avoid mixed asset URLs.

---

## 4. Correct folder structure with basePath = "/clinic-bot/portal"

```
app/
  layout.tsx          # root layout (metadataBase, fonts, etc.)
  page.tsx            # → URL /clinic-bot/portal (only page at app root)
  favicon.ico         # → /clinic-bot/portal/favicon.ico via metadataBase
  globals.css
  health/
    route.ts          # → /clinic-bot/portal/health
  (other routes as needed, e.g. app/dashboard/page.tsx → /clinic-bot/portal/dashboard)
```

**Do not have:** `app/clinic-bot/portal/page.tsx` or any route path that repeats the basePath string.

---

## 5. Why the misconfiguration caused 503 and 404

- **Mixed root vs sub-path asset URLs:** Two page trees (root + `app/clinic-bot/portal`) led to different code paths emitting asset URLs. Some (e.g. document shell or RSC for one route) used root-relative `/_next/...`; others used `/clinic-bot/portal/_next/...`. Hence **mixed** requests.
- **503 for root assets:** Requests to `https://&lt;domain&gt;/_next/...` hit the domain root. The proxy has no app at `/` → **503**.
- **404 for sub-path chunks:** Requests to `https://&lt;domain&gt;/clinic-bot/portal/_next/...` used the correct URL, but the server might serve a different build (e.g. chunks for the nested route with different hashes), or path resolution was wrong for one of the two trees → **404**.

Flattening to a single app root (`app/page.tsx` only) removes the duplicate path and ensures one consistent base for all assets.

---

## 6. Minimal changes applied (no infra, no Docker)

1. **Removed** `app/clinic-bot/portal/page.tsx` (and rely only on `app/page.tsx` for `/clinic-bot/portal`).
2. **Kept** `next.config` with `basePath` and `assetPrefix` (production sub-path).
3. **Kept** `app/page.tsx` as the main page (with `searchParams` for `clinic_id` and `AppointmentScheduler`).
4. **Kept** root layout with `metadataBase` and fonts; favicon resolves under basePath via `metadataBase`.

No infra or Docker changes required.

---

## 7. App Router / metadata / favicon / preload

- **metadataBase:** Set in root layout to `new URL(basePath || '/', NEXT_PUBLIC_APP_URL)` so all metadata URLs (favicon, openGraph, etc.) are under the sub-path. No root `/favicon.ico` requests.
- **Favicon:** `app/favicon.ico` is served at **basePath/favicon.ico** when `metadataBase` is set. No extra config needed unless you add explicit `icons` in metadata.
- **Preload warnings:** If you see “resource was preloaded but not used,” it’s often due to mixed bases (some preloads pointing to root, some to sub-path) or font/script load order. With a single app root and no nested `clinic-bot/portal` route, preloads should use one base; if warnings persist, ensure all `<link rel="preload">` use the same base (or rely on Next.js-generated preloads only).
