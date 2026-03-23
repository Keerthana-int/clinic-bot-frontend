# ALB Forwards Full Path: No basePath Model

## 1. Why basePath + ALB forwarding the sub-path is invalid

When the ALB forwards requests **including** the sub-path (e.g. `GET /clinic-bot/portal` → container receives `GET /clinic-bot/portal`):

- With **basePath = "/clinic-bot/portal"**, Next.js is configured to treat that path as the app root and strip it for routing. That can lead to:
  - **Mixed asset URLs**: Some code paths emit root-relative `/_next/...` and others emit `/clinic-bot/portal/_next/...`, depending on which route tree generated the HTML (root vs nested), causing 503 (root) and 404 (sub-path).
  - **Strict expectation of path shape**: basePath assumes the server receives paths that start with the basePath. If the ALB ever forwards a different path shape (e.g. trailing slash, encoding), routing and asset resolution can break.
  - **Double path semantics**: You can end up with both an app root at `/clinic-bot/portal` and a file-system route at `app/clinic-bot/portal/page.tsx` (URL `/clinic-bot/portal/clinic-bot/portal`), which is confusing and error-prone.

So with an ALB that **forwards the full path unchanged**, the simpler and more predictable model is: **no basePath**, explicit file-system route for `/clinic-bot/portal`, and a **rewrite** so that requests to `/clinic-bot/portal/_next/*` are served from `/_next/*` internally.

---

## 2. Correct deployment model when ALB forwards /clinic-bot/portal unchanged

- **ALB**: Forwards `https://<domain>/clinic-bot/portal` and `https://<domain>/clinic-bot/portal/_next/...` to the Next.js container **unchanged** (path stays `/clinic-bot/portal` and `/clinic-bot/portal/_next/...`).
- **Next.js**: Runs at "/" internally (no basePath). It does **not** strip any prefix.
  - The route **/clinic-bot/portal** is implemented by the file-system route **app/clinic-bot/portal/page.tsx**.
  - Asset URLs in the HTML must point to **/clinic-bot/portal/_next/...** so the browser requests that path; ALB forwards it; Next.js rewrites **/clinic-bot/portal/_next/:path*** to **/_next/:path*** and serves the file.
- **assetPrefix**: Set to `/clinic-bot/portal/` in production so that Next.js emits **/clinic-bot/portal/_next/...** in the HTML. Without it, Next.js would emit **/_next/...**, the browser would request the domain root, and the ALB (routing only `/clinic-bot/portal*`) would not send those requests to this app → 503. So basePath is removed; assetPrefix is kept for correct asset URLs.

---

## 3. Exact Next.js configuration in this model

- **basePath**: **Removed** (set to `''`). Routing is done only by the App Router file system (e.g. `app/clinic-bot/portal/page.tsx`).
- **assetPrefix**: **Removed for local**; **set for production** so the HTML references `/clinic-bot/portal/_next/...`. Without this, assets would resolve to `/_next/...` (domain root) and the ALB would not forward them to this app. So in production we set `assetPrefix: '/clinic-bot/portal/'` (or from `NEXT_PUBLIC_BASE_PATH`).
- **Rewrites**: **beforeFiles** rewrite: `/clinic-bot/portal/_next/:path*` → `/_next/:path*` so that when the server receives a request for `/clinic-bot/portal/_next/static/x.js` it serves the file from `/_next/static/x.js`.

**Why assetPrefix stays:** If assetPrefix is also removed, Next.js emits `/_next/...` in the HTML; the browser would request the domain root and the ALB (forwarding only `/clinic-bot/portal*`) would not send those requests to this app → 503. So in this model we **remove basePath** but **keep assetPrefix** in production so that asset URLs in the HTML are `/clinic-bot/portal/_next/...`.

---

## 4. Correct App Router folder structure

```
app/
  layout.tsx
  page.tsx                    # → URL / (root; optional or redirect)
  favicon.ico
  globals.css
  health/
    route.ts                  # → /health
  clinic-bot/
    portal/
      page.tsx                # → URL /clinic-bot/portal (explicit route)
```

The public URL **https://<domain>/clinic-bot/portal** is served by **app/clinic-bot/portal/page.tsx**. No basePath.

---

## 5. Why Next.js must run at "/" internally when the ALB handles the sub-path

- The ALB does **not** strip the path; it forwards **/clinic-bot/portal** and **/clinic-bot/portal/_next/...** as-is.
- If Next.js used **basePath**, it would treat **/clinic-bot/portal** as the app root and strip it internally. That is one valid design but has led to mixed asset URLs and confusion with nested routes in your setup.
- In the chosen model, Next.js does **not** strip anything: it runs at "/" in the sense that **routes are defined by the file system only**. So the path **/clinic-bot/portal** is handled by **app/clinic-bot/portal/page.tsx**, and the path **/clinic-bot/portal/_next/static/x.js** is rewritten to **/_next/static/x.js** and served by the normal static handler. Next.js "running at /" here means: no basePath; every path the ALB sends is interpreted as a full path; routing and static serving are based on that full path (after rewrite).

---

## 6. How assets resolve as /clinic-bot/portal/_next/static/... while Next.js serves at /_next/static/...

1. **HTML**: Next.js (with **assetPrefix = '/clinic-bot/portal/'**) emits `<script src="/clinic-bot/portal/_next/static/...">` and similar. So the **browser** requests **https://<domain>/clinic-bot/portal/_next/static/...**.
2. **ALB**: Forwards that request to the container with path **/clinic-bot/portal/_next/static/...**.
3. **Next.js**: Receives **GET /clinic-bot/portal/_next/static/...**. The **beforeFiles** rewrite matches **/clinic-bot/portal/_next/:path*** and rewrites to **/_next/:path***. So internally the request becomes **GET /_next/static/...**.
4. Next.js serves the file from **.next/static/...** (its default **/_next** handler). The response is the same file; the browser still requested and received it at the URL **/clinic-bot/portal/_next/static/...**.

So the **external** URL is **/clinic-bot/portal/_next/...** (correct for your domain and ALB), while **internally** Next.js serves from **/_next/...** via the rewrite. No basePath involved.
