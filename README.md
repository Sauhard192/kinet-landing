# Kinet landing page

The marketing site for [Kinet](https://github.com/Sauhard192/kinet). Every animated preview on the page is drawn live by Kinet's own render engine, so the page always shows the real templates.

## Run it

```sh
npm install
npm run dev        # http://127.0.0.1:4321
npm run build      # static site in dist/
npm run preview    # serve dist/ at http://127.0.0.1:4322
```

## Deploy

`dist/` is a plain static site with relative paths, so it works at a domain root or in a sub-folder (GitHub Pages, Netlify, Vercel, Cloudflare Pages, any static host). There is no server code.

## Keeping it in sync with Kinet

The engine is copied into `src/engine/` so the site builds without the Kinet repo. After changing templates in Kinet:

```sh
npm run sync-engine            # expects ../Kinet
npm run sync-engine -- /path/to/Kinet
```

This also copies the placeholder images and shrinks them to 960px wide (needs `cwebp`: `brew install webp`).

## Files

- `index.html`: the page
- `src/site/main.js`, `src/site/styles.css`: page script and styles
- `src/site/cta-shader.js`: the pixel-art night pool behind the closing section (wave simulation + WebGL)
- `src/shared/engine.js`: engine setup, the canvas animation loop, the video loader and editor links
- `src/shared/fonts.css`, `src/shared/fonts/`: Inter, self-hosted
- `src/engine/`: vendored Kinet engine (don't edit here, edit Kinet and re-sync)
- `public/`: favicons, robots.txt, sitemap, placeholder images, editor recordings

## Review comments (local only)

While `npm run dev` is running, press **C** (or the Comment button) on the page to pin comments to any element. They are saved to `review/comments.json` (git-ignored) by `scripts/review-plugin.js`; reply from the command line with `node scripts/reply.mjs <id> "text" [--resolve]` or list open ones with `node scripts/reply.mjs --list`. None of this ships in the production build.
