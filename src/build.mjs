// Writes the pages for kradexo.com/tools/home. Run: node src/build.mjs
// public/tools/ is copied into the main site's public/tools/. public/_redirects moves calc.kradexo.com.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CALCS, run } from './calcs.js'
import { PAGES } from './pages.mjs'

const SITE = 'https://kradexo.com'
const BASE = '/tools/home'
const src = dirname(fileURLToPath(import.meta.url))
const pub = join(src, '..', 'public')
const out = join(pub, 'tools', 'home') // the hub sits beside this folder, as tools/home.html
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

// Header aur footer main site (components/Layout.tsx) jaise hi rakho
const LOGO = '<svg width="30" height="30" viewBox="596 484 408 398" aria-hidden="true"><path fill="#F59E0B" d="M603 490 L742 590 L866 683 L735 770 L603 876 L706 748 L750 684 L706 620 Z"/><path fill="#12B5D6" d="M601 537 L641 560 L641 790 L601 828 Z"/><path fill="none" stroke="#12B5D6" stroke-width="36" d="M972 506 L808 506 L672 686 L830 846 L972 846 M900 548 L900 596 L852 636 M852 722 L900 722 L958 790"/></svg>'

// Har calculator ka apna icon (website components/Icons.tsx se)
const ICONS = {
  concrete: 'M3 9l9-4 9 4-9 4zM3 9v5l9 4 9-4V9M12 13v5',
  gravel: 'M4 18l2-5 5 1 1 4zM12 18l2-6 5 2 1 4zM8 11l2-5 5 1 1 4-4 1z',
  pavers: 'M3 4h8v7H3zM13 4h8v7h-8zM7 13h10v7H7zM3 13h2v7H3zM19 13h2v7h-2z',
  mulch: 'M5 19C5 9 11 5 20 4c0 10-5 15-13 15M5 20c2-5 5-8 10-11',
  fence: 'M5 21V7l2-3 2 3v14M15 21V7l2-3 2 3v14M3 10h18M3 16h18',
  retainingWall: 'M3 5h18v14H3zM3 10h18M3 14.5h18M9 5v5M15 10v4.5M9 14.5V19',
  paint: 'M4 4h13v5H4zM17 6h3v6h-8v3M11 15h2v6h-2z',
  flooring: 'M3 4h18v16H3zM3 9h18M3 15h18M9 4v5M15 9v6M9 15v5',
  baseboard: 'M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l2 2M13 6l2 2',
  boardAndBatten: 'M3 3h18v18H3zM8 3v18M12 3v18M16 3v18',
}

const THEME = "(function(){var d=document.documentElement,p;try{p=localStorage.getItem('kx-theme')}catch(e){}p=p==='light'||p==='dark'?p:'system';d.dataset.themePref=p;d.dataset.theme=p!=='system'?p:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'})()"

const icon = (id, size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`

function shell({ url, title, desc, main, id, jsonld = '', script = false }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Home Project Calculators by Kradexo">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}${BASE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<script>${THEME}</script>
<link rel="stylesheet" href="/chrome.css">
<style>${css}</style>
${jsonld}
</head>
<body>
<header class="site-header focus"><div class="site-bar">
<a class="site-logo brand" href="/" aria-label="Kradexo home">${LOGO}<span>Kradexo</span></a>
<span class="tool-name"><span aria-hidden="true">/</span> ${esc(byId[id].nav)} Calculator</span>
<button type="button" class="site-search" data-search aria-label="Search tools"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button>
<details class="theme"><summary aria-label="Theme"><svg class="sun" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg><svg class="moon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 15A8.5 8.5 0 0 1 9 4a8.5 8.5 0 1 0 11 11z"/></svg></summary><div class="site-menu">${['light', 'dark', 'system'].map((t) => `<button type="button" data-theme-set="${t}" aria-pressed="false">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div></details>
</div></header>
<main>
<a class="back" href="${BASE}"><span aria-hidden="true">←</span> Back to Home projects</a>
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/tools">Tools</a> / <a href="${BASE}">Home projects</a> / <span>${GROUPS.find(([, ids]) => ids.includes(id))[0]}</span> / <span aria-current="page">${esc(byId[id].nav)}</span></nav>
${main}
</main>
<footer class="site-footer focus">
<p>Results are estimates: check product labels and local building rules before you buy or build.</p>
<p><a href="/tools">All tools</a><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></p>
<p>&copy; 2026 Kradexo</p>
</footer>
<script src="/header.js" defer></script>
${script ? `<script type="module" src="${BASE}/app.js?v=${version}"></script>` : ''}
</body>
</html>
`
}

// Website (lib/site.ts) wale hi group
const GROUPS = [['Outdoor', ['concrete', 'gravel', 'pavers', 'mulch', 'fence', 'retainingWall']], ['Indoor', ['paint', 'flooring', 'baseboard', 'boardAndBatten']]]

// Side mein "aur tools": asli links, abhi wala highlight
const more = (current) => `<nav class="more no-print" aria-label="More home tools">
<h2>More home tools</h2>
${GROUPS.map(([group, ids]) => `<div class="more-group"><p>${group}</p><ul>${ids.map((id) => `<li><a href="${BASE}/${byId[id].slug}"${id === current ? ' aria-current="page"' : ''}>${icon(id, 18)}<span>${esc(byId[id].nav)} calculator</span></a></li>`).join('')}</ul></div>`).join('')}
<a class="more-all" href="/tools">All tools →</a>
</nav>`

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
  const main = `<div class="hd"><span class="hd-icon">${icon(p.id, 28)}</span>
<h1>${esc(p.h1)}</h1></div>
<p class="lead">${esc(p.intro)}</p>
<ul class="badges"><li>Free</li><li>No sign-up</li><li>Instant results</li></ul>
<div class="shell">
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
${more(p.id)}
<article>
<figure id="diagram">${r.diagram}</figure>
<h2>How to measure</h2>
<ol>${p.measure.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
<h2>The formula</h2>
<p>${esc(p.formula)}</p>
<h2>${esc(p.sizesTitle)}</h2>
<div class="scroll"><table><thead><tr><th scope="col">Size</th>${p.sizeCols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>
<h2>Questions and answers</h2>
${p.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}
</article>
</div>`
  const jsonld = ld([
    { '@type': 'WebApplication', name: p.h1, url: `${SITE}${BASE}/${p.slug}`, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Kradexo', url: 'https://kradexo.com/' } },
    { '@type': 'BreadcrumbList', itemListElement: [['Home', SITE + '/'], ['Tools', SITE + '/tools'], ['Home projects', SITE + BASE], [p.h1, `${SITE}${BASE}/${p.slug}`]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
  ])
  write(`${p.slug}.html`, shell({ url: `${BASE}/${p.slug}`, title: p.title, desc: p.desc, main, id: p.id, jsonld, script: true }))
}

PAGES.forEach(calcPage)

// Hub page /tools/home ab main site mein hai (app/tools/home/page.tsx)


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
