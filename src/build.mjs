// Writes the pages for kradexo.com/tools/calculators. Run: node src/build.mjs
// public/tools/ is copied into the main site's public/tools/. public/_redirects moves calc.kradexo.com.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CALCS, run } from './calcs.js'
import { PAGES } from './pages.mjs'

const SITE = 'https://kradexo.com'
const BASE = '/tools/calculators'
const src = dirname(fileURLToPath(import.meta.url))
const pub = join(src, '..', 'public')
const out = join(pub, 'tools', 'calculators') // the hub sits beside this folder, as tools/calculators.html
rmSync(pub, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

const read = (f) => readFileSync(join(src, f), 'utf8').replace(/\r\n/g, '\n')
const css = read('style.css').replace(/\n/g, '')
const calcsJs = read('calcs.js')
const version = createHash('sha256').update(calcsJs + read('app.js')).digest('hex').slice(0, 8)
const write = (name, text) => writeFileSync(join(out, name), text)
write('calcs.js', calcsJs)
write('app.js', read('app.js').replace("'./calcs.js'", `'./calcs.js?v=${version}'`))
writeFileSync(join(out, 'og.png'), readFileSync(join(src, 'og.png')))

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const ld = (graph) =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`
const byId = Object.fromEntries(PAGES.map((p) => [p.id, p]))
const cards = (ids) =>
  `<ul class="cards">${ids.map((id) => `<li><a href="${BASE}/${byId[id].slug}">${esc(byId[id].nav)} calculator<span>${esc(byId[id].card)}</span></a></li>`).join('')}</ul>`

function shell({ url, title, desc, main, jsonld = '', script = false, noindex = false }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${SITE}${url}">`}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Home Project Calculators by Kradexo">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}${BASE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<style>${css}</style>
${jsonld}
</head>
<body>
<header>
<a class="logo" href="${BASE}">Project<span>Calc</span></a>
<nav aria-label="Main"><a href="${BASE}">All calculators</a><a href="/">Kradexo</a></nav>
</header>
<main>
${main}
</main>
<footer>
<p>Home Project Calculators by <a href="/">Kradexo</a>. Results are estimates: check product labels and local building rules before you buy or build.</p>
<p><a href="/about">About</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/contact">Contact</a></p>
</footer>
${script ? `<script type="module" src="${BASE}/app.js?v=${version}"></script>` : ''}
</body>
</html>
`
}

function field(f) {
  const id = `f-${f.id}`
  const label = `<label for="${id}">${esc(f.label)}</label>`
  if (f.type === 'select')
    return `<div class="field">${label}<select id="${id}" name="${f.id}">${f.options.map(([v, t]) => `<option value="${v}"${v === f.value ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`
  const input = `<input id="${id}" name="${f.id}" type="number" inputmode="decimal" step="any" min="${f.min ?? 0}" value="${f.value}">`
  if (f.type === 'len') {
    const units = ['ft', 'in', 'm', 'cm'].map((u) => `<option${u === f.unit ? ' selected' : ''}>${u}</option>`).join('')
    return `<div class="field">${label}<span class="unit">${input}<select name="${f.id}Unit" aria-label="Unit for ${esc(f.label)}">${units}</select></span></div>`
  }
  return `<div class="field">${label}${input}</div>`
}

function calcPage(p) {
  const calc = CALCS[p.id]
  const r = run(p.id, {})
  const rows = p.sizes.map((s) => {
    const res = run(p.id, s.values)
    const query = new URLSearchParams(s.values).toString()
    return `<tr><th scope="row"><a href="${BASE}/${p.slug}?${esc(query)}" rel="nofollow">${esc(s.label)}</a></th>${p.sizeCells(res).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`
  })
  const shown = (f) => !f.show || Object.entries(f.show).every(([k, v]) => calc.inputs.find((i) => i.id === k).value === v)
  const main = `<h1>${esc(p.h1)}</h1>
<p class="lead">${esc(p.intro)}</p>
<div class="tool">
<section class="panel" aria-label="Your measurements">
<form data-calc="${p.id}">
${calc.inputs.filter((f) => f.type !== 'price').map((f) => (shown(f) ? field(f) : field(f).replace('class="field"', 'class="field" hidden'))).join('\n')}
<details><summary>Change prices</summary><div class="prices">
${calc.inputs.filter((f) => f.type === 'price').map(field).join('\n')}
<p class="hint">The prices filled in are examples only. Type the prices from your local store.</p>
</div></details>
</form>
</section>
<section class="panel" id="result" aria-live="polite">
<p id="headline">${esc(r.headline)}</p>
<p id="sub">${esc(r.sub)}</p>
<h2 style="margin:0;font-size:1rem">Shopping list</h2>
<table><tbody id="list">${r.items.map(([a, b, c]) => `<tr><th scope="row">${esc(a)}${c ? `<small>${esc(c)}</small>` : ''}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
<p id="cost"${r.cost ? '' : ' hidden'}>Estimated cost at the prices in the form: <b>${esc(r.cost)}</b></p>
<p id="warn"${r.warn ? '' : ' hidden'}>${esc(r.warn)}</p>
<div class="actions no-print"><button type="button" id="copy">Copy list</button><button type="button" id="print">Print</button></div>
</section>
</div>
<figure id="diagram">${r.diagram}</figure>
<h2>How to measure</h2>
<ol>${p.measure.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
<h2>The formula</h2>
<p>${esc(p.formula)}</p>
<h2>${esc(p.sizesTitle)}</h2>
<div class="scroll"><table><thead><tr><th scope="col">Size</th>${p.sizeCols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>
<h2>Questions and answers</h2>
${p.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}
<div class="no-print"><h2>Related calculators</h2>
${cards(p.related)}</div>`
  const jsonld = ld([
    { '@type': 'WebApplication', name: p.h1, url: `${SITE}${BASE}/${p.slug}`, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Kradexo', url: 'https://kradexo.com/' } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Calculators', item: SITE + BASE }, { '@type': 'ListItem', position: 2, name: p.h1, item: `${SITE}${BASE}/${p.slug}` }] },
  ])
  write(`${p.slug}.html`, shell({ url: `${BASE}/${p.slug}`, title: p.title, desc: p.desc, main, jsonld, script: true }))
}

PAGES.forEach(calcPage)

// Naya group (Finance, Health) yahan nayi <h2> heading hai, URL mein folder nahi.
writeFileSync(join(pub, 'tools', 'calculators.html'), shell({
  url: BASE,
  title: 'Free Calculators for Home Projects | Kradexo',
  desc: 'Free calculators for concrete, gravel, pavers, mulch, fences, paint, flooring and more, with shopping lists and diagrams.',
  main: `<h1>Calculators</h1>
<p class="lead">Measure once, buy the right amount. Each calculator gives you a shopping list, a diagram and a cost estimate from your own prices. Free, no sign-up.</p>
<h2>Home &amp; construction</h2>
<h3>Outdoor</h3>
${cards(['concrete', 'gravel', 'pavers', 'mulch', 'fence', 'retainingWall'])}
<h3>Indoor</h3>
${cards(['paint', 'flooring', 'baseboard', 'boardAndBatten'])}
<h2>How the home calculators work</h2>
<p>You enter measurements in feet and inches (meters work too). The page works out the area or volume, adds a waste allowance you can change, and rounds up to whole bags, boards or boxes, because that is how stores sell them. The formula is written on every calculator so you can check the math yourself.</p>`,
}))


// calc.kradexo.com: every old address moves for good. First match wins; query strings are kept.
const to = (from, path) => `${from} ${SITE}${path} 301`
writeFileSync(join(pub, '_redirects'), [
  to('/', BASE),
  ...PAGES.map((p) => to('/' + p.slug, `${BASE}/${p.slug}`)),
  ...['about', 'privacy', 'terms'].map((n) => to('/' + n, '/' + n)),
  to('/sitemap.xml', '/sitemap.xml'),
  to('/tools/*', '/tools/:splat'),
  to('/*', `${BASE}/:splat`),
].join('\n') + '\n')
console.log(`Built ${PAGES.length + 1} pages into public/tools/ and public/_redirects`)
console.log([BASE, ...PAGES.map((p) => `${BASE}/${p.slug}`)].map((u) => SITE + u).join('\n'))
