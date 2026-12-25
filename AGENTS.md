# AGENTS.md

## What this project is

Coded Cards (https://coded.cards) is a **fully static website** built with Gatsby, TypeScript, React, and sass. The output of `gatsby build` is a bunch of HTML, JS, CSS, and images in `public/`, and that output is served as-is by a dumb file server.

Its purpose is to create custom gift cards for Steam video games with product keys printed on them in a visually-appealing manner.

## Deployment targets

The site must be deployable, unmodified, to Netlify, GitHub Pages, etc.—something that serves static files only. No server-side code runs at request time, ever.

## The one rule that matters most

**All dynamic work must happen client-side, in the browser.**

In practice this means:

- **No Gatsby Functions, no serverless functions, no API routes.** Do not create request handlers (e.g. anything using `GatsbyFunctionRequest` / `GatsbyFunctionResponse`).
- **No databases, no server-side secrets, no runtime environment variables.** Anything shipped to the browser is public. There is nowhere to hide an API key, so don't rely on one.
- **No Netlify-only runtime features** (Functions, Dynamic Rewrites, etc.), with one exception: the `/api/steam-header` **Netlify Edge Function** (`netlify/edge-functions/`), which fetches header images for the newest Steam titles the browser can't resolve on its own. It's a progressive enhancement — hosts without edge functions (GitHub Pages) just get the client-side fallback. Build-time conveniences from `gatsby-plugin-netlify` (headers, caching) are fine because they compile down to static config. Steam header images is the only exception.
- **CORS is your problem.** Any third-party API the site talks to (Steam, CheapShark, etc.) must be called directly from the browser and must actually permit browser requests. If a service blocks CORS, the feature doesn't happen client-side—design around it and find an alternative service rather than proxying through a server.
- **Build-time (Node) code is fine.** Gatsby's data layer, source plugins, `gatsby-node.ts`, `createPages`, etc. run at build time and bake results into static files — that is encouraged where it can replace anything that  would otherwise need a server.

If a feature can't be built with static files plus browser-side JavaScript, it doesn't belong in this project.

## Additional guide

Be as concise as possible. All code must be human-reviewed and should never be wordy if it would impair readability or performance.

## Commands

- `npm run develop` — dev server at http://localhost:8000
- `npm run build` — production build into `public/`
- `npm run serve` — serve the production build locally
- `npm run clean` — wipe Gatsby's caches (`public/`, `.cache/`)
- `npm run typecheck` — `tsc --noEmit`; run this before considering work done

## Layout

- `gatsby-config.ts` — site metadata, plugins, theme color
- `src/pages/` — routes (file-based)
- `src/components/` — shared components and `style.scss`
- `src/images/` — static images sourced through Gatsby's image pipeline
- `src/lib/` — browser-side third-party API clients (Steam, CheapShark) and other shared logic
- `netlify/edge-functions/` — the `/api/steam-header` Netlify Edge Function (header image fallback for the newest Steam titles)
- `public/` — generated build output; never edit by hand, never commit changes you make here manually
