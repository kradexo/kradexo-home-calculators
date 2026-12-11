// Writes every page as plain HTML into public/. Run: node src/build.mjs
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CALCS, run } from './calcs.js'
import { PAGES } from './pages.mjs'

const SITE = 'https://calc.kradexo.com'
const UPDATED = '11 December 2026'
const src = dirname(fileURLToPath(import.meta.url))
const out = join(src, '..', 'public')
mkdirSync(out, { recursive: true })

const read = (f) => readFileSync(join(src, f), 'utf8').replace(/\r\n/g, '\n')
const css = read('style.css').replace(/\n/g, '')
const calcsJs = read('calcs.js')
const version = createHash('sha256').update(calcsJs + read('app.js')).digest('hex').slice(0, 8)
const write = (name, text) => writeFileSync(join(out, name), text)
write('calcs.js', calcsJs)
write('app.js', read('app.js').replace("'./calcs.js'", `'./calcs.js?v=${version}'`))

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const ld = (graph) =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`
const byId = Object.fromEntries(PAGES.map((p) => [p.id, p]))
const cards = (ids) =>
  `<ul class="cards">${ids.map((id) => `<li><a href="/${byId[id].slug}">${esc(byId[id].nav)} calculator<span>${esc(byId[id].card)}</span></a></li>`).join('')}</ul>`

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
<meta property="og:image" content="${SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<style>${css}</style>
${jsonld}
</head>
<body>
<header>
<a class="logo" href="/">Project<span>Calc</span></a>
<nav aria-label="Main"><a href="/">All calculators</a><a href="/about">About</a></nav>
</header>
<main>
${main}
</main>
<footer>
<p>Home Project Calculators by <a href="https://kradexo.com/">Kradexo</a>. Results are estimates: check product labels and local building rules before you buy or build.</p>
<p><a href="/about">About</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="https://kradexo.com/contact">Contact</a></p>
</footer>
${script ? `<script type="module" src="/app.js?v=${version}"></script>` : ''}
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
    return `<tr><th scope="row"><a href="/${p.slug}?${esc(query)}" rel="nofollow">${esc(s.label)}</a></th>${p.sizeCells(res).map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`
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
    { '@type': 'WebApplication', name: p.h1, url: `${SITE}/${p.slug}`, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Kradexo', url: 'https://kradexo.com/' } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Calculators', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: p.h1, item: `${SITE}/${p.slug}` }] },
  ])
  write(`${p.slug}.html`, shell({ url: `/${p.slug}`, title: p.title, desc: p.desc, main, jsonld, script: true }))
}

PAGES.forEach(calcPage)

const simple = (name, title, desc, body) => write(`${name}.html`, shell({ url: `/${name}`, title, desc, main: body }))

write('index.html', shell({
  url: '/',
  title: 'Home Project Calculators: Materials, Bags and Cost',
  desc: 'Free calculators for concrete, gravel, pavers, mulch, fences, paint, flooring and more, with shopping lists and diagrams.',
  main: `<h1>Home project calculators</h1>
<p class="lead">Measure once, buy the right amount. Each calculator gives you a shopping list, a diagram and a cost estimate from your own prices. Free, no sign-up.</p>
<h2>Outdoor</h2>
${cards(['concrete', 'gravel', 'pavers', 'mulch', 'fence', 'retainingWall'])}
<h2>Indoor</h2>
${cards(['paint', 'flooring', 'baseboard', 'boardAndBatten'])}
<h2>How these calculators work</h2>
<p>You enter measurements in feet and inches (meters work too). The page works out the area or volume, adds a waste allowance you can change, and rounds up to whole bags, boards or boxes, because that is how stores sell them. The formula is written on every calculator so you can check the math yourself.</p>`,
}))

simple('about', 'About Home Project Calculators', 'Who makes these calculators and how the numbers are worked out.', `<h1>About</h1>
<p>Home Project Calculators are made by <a href="https://kradexo.com/">Kradexo</a>, an independent maker of small, fast web tools.</p>
<h2>How the numbers are worked out</h2>
<p>Every calculator uses plain area and volume math, shown on its page. Material figures such as concrete bag yield or paint coverage are typical published values. Products differ, so the label on what you buy always wins.</p>
<h2>What this is not</h2>
<p>These are planning estimates, not engineering or building advice. For structural work, tall retaining walls or anything that needs a permit, talk to your building department or a professional.</p>
<p>Found a wrong result? <a href="https://kradexo.com/contact">Tell us</a>.</p>`)

simple('privacy', 'Privacy Policy - Home Project Calculators', 'What data calc.kradexo.com handles, including cookies and advertising.', `<h1>Privacy Policy</h1>
<p>Last updated: ${UPDATED}</p>
<h2>Your measurements stay with you</h2>
<p>The calculators run in your browser. The numbers you type are not sent to us. A link you open or share can contain measurements in its address.</p>
<h2>Hosting and analytics</h2>
<p>Our host, Cloudflare, processes requests (such as IP address and browser type) to deliver the site and keep it secure. We may use cookie-free analytics to count page visits.</p>
<h2>Advertising and cookies</h2>
<p>We do not show ads yet. When we do, we expect to use Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on a user's earlier visits to this or other websites. Google's advertising cookies let it and its partners serve ads based on your visits. You can opt out of personalised advertising in <a href="https://adssettings.google.com">Google Ads Settings</a>, and learn more at <a href="https://policies.google.com/technologies/partner-sites">how Google uses information from sites that use its services</a>. Where the law requires consent, we will ask for it before ad cookies are set.</p>
<h2>Children</h2>
<p>The site is not directed at children under 13.</p>
<h2>Contact</h2>
<p>Questions or requests: use the <a href="https://kradexo.com/contact">Kradexo contact page</a>. The wider <a href="https://kradexo.com/privacy">Kradexo privacy policy</a> also applies.</p>`)

simple('terms', 'Terms of Use - Home Project Calculators', 'Terms for using the free calculators on calc.kradexo.com.', `<h1>Terms of Use</h1>
<p>Last updated: ${UPDATED}</p>
<p>The calculators are free to use and come with no warranty. Results are estimates based on the numbers you enter and on typical material figures. Check quantities, product labels, prices and local building rules before you buy or build. Kradexo is not liable for loss or damage that comes from relying on a result.</p>`)

write('404.html', shell({ url: '/404', title: 'Page not found', desc: 'This page does not exist.', noindex: true, main: `<h1>Page not found</h1><p>Pick a calculator instead.</p>${cards(PAGES.map((p) => p.id))}` }))

const urls = ['/', ...PAGES.map((p) => '/' + p.slug), '/about', '/privacy', '/terms']
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`)
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`)
write('_headers', `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n`)
write('favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1d5fd6"/><path d="M14 46L46 14l6 6-32 32z" fill="#fff"/><path d="M24 40l4 4M31 33l6 6M38 26l4 4" stroke="#1d5fd6" stroke-width="3"/></svg>\n`)
console.log(`Built ${urls.length} pages (+404) into public/`)
