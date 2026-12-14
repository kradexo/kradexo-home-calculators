import { CALCS, run } from './calcs.js?v=de5d0cc5'

const form = document.querySelector('form[data-calc]')
if (form) {
  const id = form.dataset.calc
  const fields = CALCS[id].inputs
  const el = (name) => form.elements.namedItem(name)
  const out = document.getElementById('result')
  const diagram = document.getElementById('diagram')

  const params = new URLSearchParams(location.search)
  for (const f of fields) {
    if (params.has(f.id)) el(f.id).value = params.get(f.id)
    const unit = params.get(f.id + 'Unit')
    if (unit && el(f.id + 'Unit')) el(f.id + 'Unit').value = unit
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

  function update() {
    const raw = {}
    const units = {}
    for (const f of fields) {
      raw[f.id] = el(f.id).value
      if (el(f.id + 'Unit')) units[f.id] = el(f.id + 'Unit').value
      if (f.show) el(f.id).closest('.field').hidden = Object.entries(f.show).some(([k, want]) => el(k).value !== want)
    }
    const r = run(id, raw, units)
    out.classList.toggle('empty', !r)
    const headline = document.getElementById('headline')
    const text = r ? r.headline : 'Check your numbers'
    // Result badle to halka sa animation
    if (headline.textContent !== text && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      headline.animate([{ opacity: 0.2, transform: 'translateY(10px) scale(.96)', color: '#12b5d6' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.3,.4,1)' })
    headline.textContent = text
    document.getElementById('sub').textContent = r ? r.sub : 'Every visible measurement needs a value that makes sense.'
    document.getElementById('list').innerHTML = r
      ? r.items.map(([a, b, c]) => `<tr><th scope="row">${esc(a)}${c ? `<small>${esc(c)}</small>` : ''}</th><td>${esc(b)}</td></tr>`).join('')
      : ''
    const cost = document.getElementById('cost')
    cost.hidden = !r?.cost
    cost.querySelector('b').textContent = r?.cost || ''
    const warn = document.getElementById('warn')
    warn.hidden = !r?.warn
    warn.textContent = r?.warn || ''
    if (r) diagram.innerHTML = r.diagram
  }

  form.addEventListener('input', update)
  form.addEventListener('submit', (e) => e.preventDefault())
  update()

  document.getElementById('copy').addEventListener('click', async (e) => {
    const rows = [...document.querySelectorAll('#list tr')].map((tr) => `- ${tr.cells[0].firstChild.textContent}: ${tr.cells[1].textContent}`)
    const text = [document.querySelector('h1').textContent, document.getElementById('headline').textContent, ...rows, location.origin + location.pathname].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      e.target.textContent = 'Copied'
    } catch {
      e.target.textContent = 'Copy failed'
    }
    setTimeout(() => (e.target.textContent = 'Copy list'), 2000)
  })
  document.getElementById('print').addEventListener('click', () => window.print())
}
