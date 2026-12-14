# Home Project Calculators (kradexo.com/tools/calculators)

Static material calculators for US home projects, by Kradexo.

- `src/calcs.js` maths and diagrams (shared by build and browser)
- `src/pages.mjs` page text; `src/build.mjs` writes `public/`
- Build: `node src/build.mjs`
- Preview: `node serve.cjs`, then http://localhost:8790/tools/calculators
- Checks: with the preview running, `node test/check.cjs` (needs Playwright; set `PLAYWRIGHT` to its path)

Publish: copy `public/tools/` into `kradexo-website/public/tools/` and push the website. Add the new URL to the website's sitemap.

calc.kradexo.com (Cloudflare Pages, no build, output `public`) only redirects, via `public/_redirects`.
Push this repo only after the pages are live on kradexo.com.
