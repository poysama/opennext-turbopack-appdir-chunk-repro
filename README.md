# OpenNext drops App Router `_not-found` / `_global-error` chunks on Turbopack builds

Minimal reproduction for [@opennextjs/aws](https://github.com/opennextjs/opennextjs-aws): on a Next.js 16 app built with **Turbopack** (the Next 16 default), OpenNext's bundling step does **not** copy the SSR chunks required by the App Router's framework-default `_not-found` / `_global-error` pages into the server-function bundle. At runtime every 404 (and any thrown render error) does `require(<missing chunk>)` → `MODULE_NOT_FOUND` → **HTTP 500** instead of rendering the 404 / error page.

This is distinct from [#1028](https://github.com/opennextjs/opennextjs-aws/issues/1028) (a *build* failure). Here the build succeeds and only the App Router error routes fail, at runtime.

## App shape that triggers it

A **hybrid** app: a `pages/` route (Pages Router) plus an `app/` directory that contains only a root `layout.tsx` and **no** `app/*/page.tsx`. This is the default `create-next-app` App Router stub left in place — App Router is active (`appType: "hybrid"`) but has no routes of its own, so the framework-default `_not-found` is the live 404 handler. (Apps with an App Router catch-all, or that build with `--webpack`, don't observe the 500 even though the chunks are still dropped.)

## Reproduce

```bash
npm install
npm run build       # next build (Turbopack)
npm run opennext    # npx --yes @opennextjs/aws@3.9.14 build
npm run check       # asserts the error-page chunks made it into the bundle
```

`npm run check` exits non-zero and prints the dropped chunks. Example output:

```
DROPPED: chunks/ssr/[root-of-the-server]__0tcyn68._.js
DROPPED: chunks/ssr/node_modules_next_dist_esm_build_templates_app-page_0rc3ul_.js
... (15 total)

.next ssr chunks:        25
.open-next ssr chunks:   7
error-page chunks referenced: 17, DROPPED from bundle: 15
```

`next build` writes all 25 SSR chunks to `.next/server/chunks/ssr/`, and the `.nft.json` traces for `app/_not-found/page.js` / `app/_global-error/page.js` correctly list every chunk they need — but OpenNext copies only 7 into `.open-next`, dropping the 15 reachable only through the App Router page traces.

## Root cause (as far as traced)

`copyTracedFiles` walks the Pages Router route traces and the shared runtime, but not the App Router page traces (`app/**/*.nft.json`). Any chunk referenced *only* by `app/_not-found/page.js.nft.json` / `app/_global-error/page.js.nft.json` is never copied. (Verified: each dropped chunk is referenced only by those traces; the one error-page chunk that survives, `[turbopack]_runtime.js`, is also referenced by Pages Router traces.)

## Expected vs actual

- **Expected:** chunks referenced by App Router page traces are copied into the bundle; 404s render the not-found page.
- **Actual:** those chunks are dropped; 404s and render errors return HTTP 500.

## Workaround

Build with webpack — `next build --webpack` (`npm run build:webpack`). Webpack's output is bundled correctly by OpenNext (its `_not-found` doesn't depend on the dropped `chunks/ssr/*` files). Reproduced identically on `@opennextjs/aws` `3.9.14` and `4.0.3`.

## Environment

```
next: 16.2.6 (also reproduced on 16.3.0-canary.32)
@opennextjs/aws: 3.9.14 (also 4.0.3)
node: 22 / 24
```
