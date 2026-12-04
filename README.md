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

- `index.html`: page markup and meta tags
- `src/styles.css`: all styles
- `src/main.js`: live canvases, hero carousel, scroll-driven editor demo, gallery filters
- `src/engine/`: vendored Kinet engine (don't edit here, edit Kinet and re-sync)
- `public/`: favicons, robots.txt, placeholder images
