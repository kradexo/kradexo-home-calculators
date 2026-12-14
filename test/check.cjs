// Run: node serve.cjs 8790, then node test/check.cjs (env PLAYWRIGHT=path to @playwright/test or playwright)
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright')
const BASE = (process.env.BASE || 'http://localhost:8790') + '/tools/calculators'
const ORIGIN = new URL(BASE).origin

;(async () => {
  const { run } = await import('../src/calcs.js')
  // Hand-checked numbers
  assert.equal(run('concrete', {}).headline, '1.36 cubic yards') // 10x10x4in = 33.33 cu ft, +10% = 36.67
  assert.equal(run('concrete', {}).items[0][1], '62')
  assert.equal(run('concrete', { shape: 'round', count: 10, waste: 0 }).items[0][1], '40') // 10 holes x 2.356 cu ft
  assert.equal(run('concrete', { length: 3.048, width: 3.048 }, { length: 'm', width: 'm' }).headline, '1.36 cubic yards')
  assert.equal(run('gravel', {}).headline, '7.6 tons') // 146.67 cu ft = 5.43 yd x 1.4
  assert.equal(run('pavers', { paver: '12x12' }).headline, '105 pavers')
  assert.equal(run('mulch', {}).headline, '13 bags of mulch (2 cu ft)')
  assert.equal(run('fence', {}).headline, '14 posts, 36 rails, 220 pickets')
  assert.equal(run('baseboard', {}).headline, '5 pieces of 12 ft baseboard')
  assert.equal(run('paint', {}).headline, '2 gallons of paint')
  assert.equal(run('flooring', {}).headline, '8 boxes of flooring')
  assert.equal(run('retainingWall', {}).headline, '147 blocks + 21 caps')
  assert.match(run('retainingWall', { height: 4 }).warn, /engineered/)
  assert.equal(run('boardAndBatten', {}).headline.startsWith('10 battens'), true)
  assert.equal(run('concrete', { length: '' }), null)
  assert.equal(run('concrete', { length: -1 }), null)
  assert.equal(run('boardAndBatten', { wall: 0.2, gap: 1 }), null)

  const { PAGES } = await import('../src/pages.mjs')
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 375, height: 800 } })
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(page.url() + ' ' + m.text()))
  page.on('pageerror', (e) => errors.push(page.url() + ' ' + e.message))
  const links = new Set()
  for (const slug of ['', ...PAGES.map((p) => p.slug)]) {
    const res = await page.goto(slug ? `${BASE}/${slug}` : BASE)
    assert.equal(res.status(), 200, slug)
    const info = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      h1: document.querySelectorAll('h1').length,
      title: document.title.length,
      desc: document.querySelector('meta[name=description]').content.length,
      links: [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href').split('?')[0]),
    }))
    assert.ok(info.overflow <= 0, `${slug} overflows by ${info.overflow}px`)
    assert.equal(info.h1, 1, slug)
    assert.ok(info.title <= 60, `${slug} title ${info.title}`)
    assert.ok(info.desc <= 160, `${slug} desc ${info.desc}`)
    info.links.forEach((l) => links.add(l))
    const entry = PAGES.find((p) => p.slug === slug)
    if (!entry) continue
    const before = await page.textContent('#headline')
    assert.equal(before, run(entry.id, {}).headline, slug + ' live result differs from static')
    const first = page.locator('form .field:not([hidden]) input').first()
    await first.fill('37')
    assert.notEqual(await page.textContent('#headline'), before, slug + ' did not recalculate')
    await first.fill('')
    assert.equal(await page.textContent('#headline'), 'Check your numbers', slug)
  }
  // /, /about, /privacy, /terms and /contact belong to the main site
  const mine = [...links].filter((l) => l.startsWith('/tools/'))
  assert.ok(mine.length >= 11)
  for (const l of mine) assert.equal((await page.request.get(ORIGIN + l)).status(), 200, 'broken link ' + l)
  const redirects = fs.readFileSync(path.join(__dirname, '..', 'public', '_redirects'), 'utf8')
  for (const old of ['/', ...PAGES.map((p) => '/' + p.slug), '/about', '/privacy', '/terms'])
    assert.ok(redirects.split('\n').some((r) => r.startsWith(old + ' https://kradexo.com/') && r.endsWith(' 301')), 'no redirect for ' + old)
  await page.goto(`${BASE}/concrete-calculator?length=20&width=20`)
  assert.equal(await page.inputValue('#f-length'), '20')
  await page.selectOption('#f-shape', 'round')
  assert.equal(await page.isVisible('#f-diameter'), true)
  assert.equal(await page.isVisible('#f-length'), false)
  assert.deepEqual(errors, [])

  const shots = path.join(__dirname, 'shots')
  fs.mkdirSync(shots, { recursive: true })
  await page.goto(`${BASE}/paver-calculator`)
  await page.screenshot({ path: path.join(shots, 'mobile.png') })
  await page.setViewportSize({ width: 1200, height: 900 })
  for (const p of PAGES) {
    await page.goto(`${BASE}/${p.slug}`)
    await page.screenshot({ path: path.join(shots, p.slug + '.png'), fullPage: false })
    await page.locator('#diagram').screenshot({ path: path.join(shots, p.slug + '-diagram.png') })
  }
  await page.goto(BASE)
  await page.screenshot({ path: path.join(shots, 'home.png') })
  await browser.close()
  console.log('All checks passed')
})().catch((e) => { console.error(e); process.exit(1) })
