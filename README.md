# Home Project Calculators (calc.kradexo.com)

Static material calculators for US home projects, by Kradexo.

- `src/calcs.js` maths and diagrams (shared by build and browser)
- `src/pages.mjs` page text; `src/build.mjs` writes `public/`
- Build: `node src/build.mjs`
- Preview: `node serve.cjs` (http://localhost:8790)
- Checks: with the preview running, `node test/check.cjs` (needs Playwright; set `PLAYWRIGHT` to its path)

Cloudflare Pages: no build command, output directory `public`.
