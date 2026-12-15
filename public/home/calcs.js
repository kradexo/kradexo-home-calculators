// Calculator maths and diagrams. The build uses this file to pre-render pages and the browser uses it live.

export const TO_FT = { ft: 1, in: 1 / 12, m: 3.28084, cm: 0.0328084 }
const BAG = { 80: 0.6, 60: 0.45, 50: 0.375, 40: 0.3 } // cubic feet of mixed concrete per bag
const M3_PER_YD3 = 0.764555

const up = (n) => Math.ceil(n - 1e-9)
export const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 })
const money = (n) => '$' + fmt(n, 0)
const yd = (cuft) => cuft / 27
const plural = (n, one, many = one + 's') => `${fmt(n)} ${n === 1 ? one : many}`
export const feet = (ft) => {
  let f = Math.floor(ft + 1e-9)
  let i = Math.round((ft - f) * 12)
  if (i === 12) { f += 1; i = 0 }
  return i ? (f ? `${f} ft ${i} in` : `${i} in`) : `${f} ft`
}

// Field helpers. Length fields reach compute() in feet.
const len = (id, label, value, unit = 'ft', extra = {}) => ({ id, label, value, unit, type: 'len', ...extra })
const num = (id, label, value, extra = {}) => ({ id, label, value, type: 'num', ...extra })
const sel = (id, label, value, options, extra = {}) => ({ id, label, value, options, type: 'select', ...extra })
const price = (id, label, value, extra = {}) => ({ id, label, value, type: 'price', ...extra })
const waste = (value = 10) => num('waste', 'Extra for waste (%)', value, { min: 0, max: 50 })

/* ---------- diagrams ---------- */
const svg = (label, body) =>
  `<svg viewBox="0 0 360 220" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`
const txt = (x, y, s, a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}">${s}</text>`
const dim = (x1, y1, x2, y2) => {
  const v = x1 === x2
  const tick = (x, y) => (v ? `M${x - 4} ${y}h8` : `M${x} ${y - 4}v8`)
  return `<path class="dim" d="M${x1} ${y1}L${x2} ${y2}${tick(x1, y1)}${tick(x2, y2)}"/>`
}
const box = (l, w, d) =>
  svg(`Block measuring ${l} long, ${w} wide and ${d} deep`,
    `<path class="top" d="M40 80L120 35h200l-80 45z"/><path class="face" d="M40 80h200v45H40z"/><path class="side" d="M240 80l80-45v45l-80 45z"/>` +
    dim(40, 145, 240, 145) + txt(140, 165, `Length ${l}`) +
    dim(258, 136, 330, 96) + txt(278, 150, `Width ${w}`, 'start') +
    dim(22, 80, 22, 125) + txt(30, 188, `Depth ${d}`, 'start'))
const cylinder = (dia, h) =>
  svg(`Round hole ${dia} across and ${h} deep`,
    `<path class="face" d="M100 55v110c0 14 36 25 80 25s80-11 80-25V55"/><ellipse class="top" cx="180" cy="55" rx="80" ry="25"/>` +
    dim(100, 18, 260, 18) + txt(180, 12, `Diameter ${dia}`) + dim(285, 55, 285, 165) + txt(292, 115, h, 'start'))
const circle = (dia) =>
  svg(`Circle ${dia} across`, `<circle class="top" cx="180" cy="115" r="85"/>` + dim(95, 115, 265, 115) + txt(180, 105, `Diameter ${dia}`))
const plan = (l, w, cols, rows) => {
  const W = 260, H = 150, X = 40, Y = 20
  let g = ''
  for (let i = 1; i < cols; i++) g += `M${X + (W * i) / cols} ${Y}v${H}`
  for (let i = 1; i < rows; i++) g += `M${X} ${Y + (H * i) / rows}h${W}`
  return svg(`Top view, ${l} by ${w}`,
    `<path class="top" d="M${X} ${Y}h${W}v${H}H${X}z"/><path class="grid" d="${g}"/>` +
    dim(X, 190, X + W, 190) + txt(X + W / 2, 210, `Length ${l}`) + dim(320, Y, 320, Y + H) +
    `<text transform="translate(340 ${Y + H / 2}) rotate(90)" text-anchor="middle">Width ${w}</text>`)
}
const room = (l, w, h) =>
  svg(`Room ${l} by ${w} with ${h} walls`,
    `<path class="face" d="M60 40h180v110H60z"/><path class="side" d="M240 40l70-25v110l-70 25z"/><path class="top" d="M60 150h180l70-25H130z"/>` +
    `<path class="side" d="M90 150V85h40v65"/><path class="top" d="M160 65h55v40h-55z"/>` +
    dim(60, 170, 240, 170) + txt(150, 190, `Length ${l}`) + dim(252, 160, 318, 137) + txt(270, 180, `Width ${w}`, 'start') +
    dim(40, 40, 40, 150) + `<text transform="translate(26 95) rotate(-90)" text-anchor="middle">Height ${h}</text>`)

/* ---------- calculators ---------- */
export const CALCS = {
  concrete: {
    inputs: [
      sel('shape', 'Shape', 'slab', [['slab', 'Slab, patio or footing'], ['round', 'Round holes or columns']]),
      len('length', 'Length', 10, 'ft', { show: { shape: 'slab' } }),
      len('width', 'Width', 10, 'ft', { show: { shape: 'slab' } }),
      len('thickness', 'Thickness', 4, 'in', { show: { shape: 'slab' } }),
      len('diameter', 'Hole diameter', 12, 'in', { show: { shape: 'round' } }),
      len('depth', 'Hole depth', 36, 'in', { show: { shape: 'round' } }),
      num('count', 'How many', 1, { min: 1 }),
      waste(10),
      price('bagPrice', 'Price per 80 lb bag ($)', 6.5),
    ],
    compute(v) {
      const slab = v.shape === 'slab'
      const one = slab ? v.length * v.width * v.thickness : Math.PI * (v.diameter / 2) ** 2 * v.depth
      const net = one * v.count
      const total = net * (1 + v.waste / 100)
      const b80 = up(total / BAG[80])
      const items = [
        ['80 lb bags', fmt(b80), '0.60 cu ft each'],
        ['or 60 lb bags', fmt(up(total / BAG[60])), '0.45 cu ft each'],
        ['or 40 lb bags', fmt(up(total / BAG[40])), '0.30 cu ft each'],
      ]
      if (slab) {
        const base = yd(v.length * v.width * v.count * (4 / 12))
        items.push(['Gravel base, 4 in compacted', fmt(base * 1.1, 2) + ' cu yd', 'includes 10% for compaction'])
      }
      return {
        headline: `${fmt(yd(total), 2)} cubic yards`,
        sub: `${fmt(total, 1)} cu ft (${fmt(yd(total) * M3_PER_YD3, 2)} m³) including ${fmt(v.waste)}% waste. Exact volume: ${fmt(yd(net), 2)} cu yd.`,
        items,
        cost: v.bagPrice ? `${money(b80 * v.bagPrice)} in 80 lb bags` : '',
        warn: yd(total) >= 1 ? 'This is 1 cubic yard or more. Get a ready-mix delivery quote too: mixing this many bags by hand is slow and hard work.' : '',
        diagram: slab ? box(feet(v.length), feet(v.width), feet(v.thickness)) : cylinder(feet(v.diameter), feet(v.depth)),
      }
    },
  },

  gravel: {
    inputs: [
      len('length', 'Length', 40, 'ft'),
      len('width', 'Width', 10, 'ft'),
      len('depth', 'Depth', 4, 'in'),
      sel('material', 'Material', '1.4', [['1.4', 'Crushed gravel / #57 stone'], ['1.35', 'Pea gravel'], ['1.5', 'Crusher run / paver base']]),
      waste(10),
      price('tonPrice', 'Price per ton, bulk ($)', 45),
      price('bagPrice', 'Price per 0.5 cu ft bag ($)', 5),
    ],
    compute(v) {
      const cuft = v.length * v.width * v.depth * (1 + v.waste / 100)
      const tons = yd(cuft) * Number(v.material)
      const bags = up(cuft / 0.5)
      return {
        headline: `${fmt(tons, 2)} tons`,
        sub: `${fmt(yd(cuft), 2)} cubic yards (${fmt(yd(cuft) * M3_PER_YD3, 2)} m³) including ${fmt(v.waste)}% extra, at about ${v.material} tons per cubic yard.`,
        items: [
          ['Bulk gravel', fmt(tons, 2) + ' tons', `${fmt(yd(cuft), 2)} cu yd`],
          ['or 0.5 cu ft bags', fmt(bags), 'about 50 lb each'],
          ['Landscape fabric', fmt(up(v.length * v.width * 1.1)) + ' sq ft', '10% overlap'],
        ],
        cost: [v.tonPrice ? `${money(tons * v.tonPrice)} bulk (before delivery)` : '', v.bagPrice ? `${money(bags * v.bagPrice)} in bags` : ''].filter(Boolean).join(' · '),
        warn: '',
        diagram: box(feet(v.length), feet(v.width), feet(v.depth)),
      }
    },
  },

  pavers: {
    inputs: [
      len('length', 'Patio length', 10, 'ft'),
      len('width', 'Patio width', 10, 'ft'),
      sel('paver', 'Paver size', '6x9', [['4x8', '4 x 8 in (brick)'], ['6x6', '6 x 6 in'], ['6x9', '6 x 9 in'], ['12x12', '12 x 12 in'], ['16x16', '16 x 16 in'], ['24x24', '24 x 24 in']]),
      len('base', 'Gravel base depth', 4, 'in'),
      len('sand', 'Bedding sand depth', 1, 'in'),
      waste(5),
      price('paverPrice', 'Price per paver ($)', 0.9),
    ],
    compute(v) {
      const [a, b] = v.paver.split('x').map(Number)
      const area = v.length * v.width
      const count = up(((area * 144) / (a * b)) * (1 + v.waste / 100))
      const base = area * v.base * 1.1
      const sand = area * v.sand * 1.05
      return {
        headline: `${fmt(count)} pavers`,
        sub: `${a} x ${b} in pavers for ${fmt(area, 1)} sq ft, including ${fmt(v.waste)}% for cuts and breakage.`,
        items: [
          [`${a} x ${b} in pavers`, fmt(count), `${fmt(144 / (a * b), 2)} per sq ft`],
          ['Gravel base', `${fmt(yd(base), 2)} cu yd`, `about ${fmt(yd(base) * 1.5, 2)} tons, compaction included`],
          ['Bedding sand', `${fmt(yd(sand), 2)} cu yd`, `or ${fmt(up(sand / 0.5))} bags of 0.5 cu ft`],
          ['Edge restraint', `${fmt(up(2 * (v.length + v.width)))} ft`, 'all four sides; skip a side that meets the house'],
        ],
        cost: v.paverPrice ? `${money(count * v.paverPrice)} for pavers (base, sand and edging extra)` : '',
        warn: '',
        diagram: plan(feet(v.length), feet(v.width), Math.min(12, Math.max(3, Math.round((v.length * 12) / a))), Math.min(10, Math.max(2, Math.round((v.width * 12) / b)))),
      }
    },
  },

  mulch: {
    inputs: [
      sel('shape', 'Bed shape', 'rect', [['rect', 'Rectangle'], ['circle', 'Circle or tree ring']]),
      len('length', 'Length', 20, 'ft', { show: { shape: 'rect' } }),
      len('width', 'Width', 5, 'ft', { show: { shape: 'rect' } }),
      len('diameter', 'Diameter', 6, 'ft', { show: { shape: 'circle' } }),
      len('depth', 'Mulch depth', 3, 'in'),
      num('count', 'Number of beds', 1, { min: 1 }),
      price('bagPrice', 'Price per 2 cu ft bag ($)', 4),
      price('yardPrice', 'Price per cubic yard, bulk ($)', 40),
    ],
    compute(v) {
      const area = (v.shape === 'rect' ? v.length * v.width : Math.PI * (v.diameter / 2) ** 2) * v.count
      const cuft = area * v.depth
      const bags = up(cuft / 2)
      return {
        headline: `${plural(bags, 'bag')} of mulch (2 cu ft)`,
        sub: `${fmt(yd(cuft), 2)} cubic yards for ${fmt(area, 1)} sq ft at ${feet(v.depth)} deep.`,
        items: [
          ['2 cu ft bags', fmt(bags), ''],
          ['or 3 cu ft bags', fmt(up(cuft / 3)), ''],
          ['or bulk mulch', fmt(yd(cuft), 2) + ' cu yd', 'often sold in half-yard steps'],
        ],
        cost: [v.bagPrice ? `${money(bags * v.bagPrice)} in bags` : '', v.yardPrice ? `${money(yd(cuft) * v.yardPrice)} bulk (before delivery)` : ''].filter(Boolean).join(' · '),
        warn: v.depth > 4 / 12 ? 'More than 4 in of mulch can keep roots wet and short of air. 2 to 4 in is the usual range.' : '',
        diagram: v.shape === 'rect' ? box(feet(v.length), feet(v.width), feet(v.depth)) : circle(feet(v.diameter)),
      }
    },
  },

  fence: {
    inputs: [
      len('run', 'Total fence length', 100, 'ft'),
      sel('height', 'Fence height', '6', [['4', '4 ft'], ['6', '6 ft'], ['8', '8 ft']]),
      len('spacing', 'Post spacing', 8, 'ft'),
      len('picket', 'Picket width', 5.5, 'in'),
      len('gap', 'Gap between pickets', 0, 'in', { min: 0 }),
      num('gates', 'Number of gates', 1, { min: 0 }),
      len('gateWidth', 'Gate width', 4, 'ft'),
      waste(5),
      price('postPrice', 'Price per post ($)', 15),
      price('railPrice', 'Price per rail ($)', 7),
      price('picketPrice', 'Price per picket ($)', 3),
      price('bagPrice', 'Price per 50 lb bag ($)', 6),
    ],
    compute(v) {
      const h = Number(v.height)
      const run = Math.max(0, v.run - v.gates * v.gateWidth)
      const sections = up(run / v.spacing)
      const posts = sections + 1 + v.gates
      const railsEach = h <= 4 ? 2 : h <= 6 ? 3 : 4
      const rails = sections * railsEach
      const pickets = up((run / (v.picket + v.gap)) * (1 + v.waste / 100))
      const depth = h / 3
      const hole = Math.PI * (5 / 12) ** 2 * depth - (3.5 / 12) ** 2 * depth // 10 in hole minus a 4x4 post
      const bags = up((hole * posts) / BAG[50])
      const cost = posts * v.postPrice + rails * v.railPrice + pickets * v.picketPrice + bags * v.bagPrice
      return {
        headline: `${plural(posts, 'post')}, ${plural(rails, 'rail')}, ${plural(pickets, 'picket')}`,
        sub: `${fmt(run, 1)} ft of fence in ${plural(sections, 'section')} after taking out ${plural(v.gates, 'gate')}.`,
        items: [
          [`4x4 posts, ${h === 4 ? 6 : h === 6 ? 8 : 12} ft long`, fmt(posts), `set about ${feet(depth)} deep`],
          ['2x4 rails', fmt(rails), `${railsEach} per section`],
          ['Pickets', fmt(pickets), `includes ${fmt(v.waste)}% extra; gate pickets not included`],
          ['50 lb concrete mix bags', fmt(bags), '10 in holes'],
          ['Gate kits or hardware', fmt(v.gates), 'priced separately'],
        ],
        cost: cost ? `${money(cost)} materials, without gates, screws or labor` : '',
        warn: depth < 2.5 ? 'In cold areas posts should go below the frost line, which can be deeper than shown. Call 811 before digging.' : 'Call 811 to have utility lines marked before digging.',
        diagram: svg(`Fence section ${h} ft high with posts every ${feet(v.spacing)}`,
          `<path class="grid" d="M20 170h320"/>` +
          [60, 180, 300].map((x) => `<path class="side" d="M${x - 6} 40h12v160h-12z"/>`).join('') +
          Array.from({ length: 17 }, (_, i) => `<path class="face" d="M${68 + i * 13.5} 52h10v112h-10z"/>`).join('') +
          `<path class="grid" d="M60 70h240M60 112h240M60 150h240"/>` +
          dim(60, 25, 180, 25) + txt(120, 18, `Post spacing ${feet(v.spacing)}`) + dim(325, 52, 325, 170) +
          `<text transform="translate(345 110) rotate(90)" text-anchor="middle">${h} ft</text>` + txt(180, 215, `${feet(depth)} in the ground`)),
      }
    },
  },

  boardAndBatten: {
    inputs: [
      len('wall', 'Wall width', 12, 'ft'),
      len('height', 'Height of the treatment', 5, 'ft'),
      len('batten', 'Batten width', 2.5, 'in'),
      len('gap', 'Space you want between battens', 14, 'in'),
      sel('rails', 'Top and bottom rails', 'both', [['both', 'Top and bottom'], ['top', 'Top only (keeping baseboard)'], ['none', 'No rails']]),
      len('railWidth', 'Rail width', 3.5, 'in'),
      sel('stock', 'Board length you buy', '8', [['8', '8 ft'], ['10', '10 ft'], ['12', '12 ft'], ['16', '16 ft']]),
      waste(10),
      price('boardPrice', 'Price per board ($)', 8),
    ],
    compute(v) {
      const W = v.wall * 12, bw = v.batten * 12, want = v.gap * 12
      const n = Math.max(2, Math.round((W - bw) / (want + bw)) + 1)
      const gap = (W - n * bw) / (n - 1)
      if (gap <= 0) return null
      const stock = Number(v.stock)
      const nRails = v.rails === 'both' ? 2 : v.rails === 'top' ? 1 : 0
      const cut = Math.max(0, v.height - nRails * v.railWidth)
      const perBoard = Math.floor((stock + 1e-9) / cut)
      const battenBoards = perBoard ? up(n / perBoard) : n * up(cut / stock)
      const railBoards = up((nRails * v.wall) / stock)
      const boards = up((battenBoards + railBoards) * (1 + v.waste / 100))
      const marks = Array.from({ length: n }, (_, i) => Math.round((i * (bw + gap)) * 16) / 16)
      const shown = Math.min(n, 24)
      const sx = 300 / W
      return {
        headline: `${n} battens, ${fmt(gap, 2)} in apart`,
        sub: `Equal spaces across a ${feet(v.wall)} wall, with a batten at both ends.`,
        items: [
          ['Battens to cut', fmt(n), `each ${feet(cut)} long`],
          [`${stock} ft boards to buy`, fmt(boards), `battens and rails, ${fmt(v.waste)}% extra`],
          ['Rail length', `${fmt(nRails * v.wall, 1)} ft`, plural(nRails, 'rail')],
          ['Mark left edges at', marks.map((m) => fmt(m, 2)).join(', '), 'inches from the left corner'],
        ],
        cost: v.boardPrice ? `${money(boards * v.boardPrice)} in boards` : '',
        warn: '',
        diagram: svg(`Wall with ${n} battens`,
          `<path class="top" d="M30 40h300v130H30z"/>` +
          Array.from({ length: shown }, (_, i) => {
            const x = 30 + (n <= 24 ? i * (bw + gap) * sx : (i * (300 - 6)) / (shown - 1))
            return `<path class="side" d="M${x.toFixed(1)} 40h${Math.max(3, Math.min(14, bw * sx)).toFixed(1)}v130h-${Math.max(3, Math.min(14, bw * sx)).toFixed(1)}z"/>`
          }).join('') +
          (nRails ? `<path class="side" d="M30 40h300v10H30z"/>` : '') + (nRails === 2 ? `<path class="side" d="M30 160h300v10H30z"/>` : '') +
          dim(30, 190, 330, 190) + txt(180, 210, `Wall ${feet(v.wall)}`) + txt(180, 25, `${n} battens, ${fmt(gap, 2)} in gaps`)),
      }
    },
  },

  baseboard: {
    inputs: [
      len('length', 'Room length', 12, 'ft'),
      len('width', 'Room width', 12, 'ft'),
      num('rooms', 'Rooms this size', 1, { min: 1 }),
      num('doors', 'Doorways per room', 1, { min: 0 }),
      len('doorWidth', 'Doorway width', 3, 'ft'),
      sel('stock', 'Trim length you buy', '12', [['8', '8 ft'], ['12', '12 ft'], ['16', '16 ft']]),
      waste(10),
      price('ftPrice', 'Price per linear foot ($)', 1.5),
    ],
    compute(v) {
      const net = Math.max(0, 2 * (v.length + v.width) - v.doors * v.doorWidth) * v.rooms
      const total = net * (1 + v.waste / 100)
      const stock = Number(v.stock)
      const pieces = up(total / stock)
      return {
        headline: `${plural(pieces, 'piece')} of ${stock} ft baseboard`,
        sub: `${fmt(net, 1)} linear feet of wall, ${fmt(total, 1)} ft with ${fmt(v.waste)}% waste.`,
        items: [
          [`${stock} ft baseboard`, fmt(pieces), `${fmt(pieces * stock)} linear feet`],
          ['Finish nails', fmt(up(net / (16 / 12)) * 2), '2 at every stud, 16 in apart'],
          ['Paintable caulk', plural(up(net / 40), 'tube'), 'top edge and corners'],
        ],
        cost: v.ftPrice ? `${money(pieces * stock * v.ftPrice)} in trim` : '',
        warn: Math.max(v.length, v.width) > stock ? `A wall is longer than ${stock} ft, so you will need a scarf joint there, or buy longer trim.` : '',
        diagram: plan(feet(v.length), feet(v.width), 1, 1),
      }
    },
  },

  retainingWall: {
    inputs: [
      len('wall', 'Wall length', 20, 'ft'),
      len('height', 'Height above ground', 2, 'ft'),
      sel('block', 'Block face size (long x high)', '12x4', [['12x4', '12 x 4 in'], ['16x6', '16 x 6 in'], ['18x6', '18 x 6 in'], ['18x8', '18 x 8 in']]),
      sel('caps', 'Cap blocks', 'yes', [['yes', 'Yes'], ['no', 'No']]),
      waste(5),
      price('blockPrice', 'Price per block ($)', 2.5),
      price('capPrice', 'Price per cap ($)', 3),
    ],
    compute(v) {
      const [bl, bh] = v.block.split('x').map(Number)
      const above = up((v.height * 12) / bh)
      const courses = above + 1
      const perCourse = up((v.wall * 12) / bl)
      const blocks = up(courses * perCourse * (1 + v.waste / 100))
      const caps = v.caps === 'yes' ? up(((v.wall * 12) / bl) * (1 + v.waste / 100)) : 0
      const base = v.wall * 2 * 0.5 // 24 in wide, 6 in deep
      const drain = v.wall * 1 * v.height // 12 in wide behind the wall
      const cost = blocks * v.blockPrice + caps * v.capPrice
      const retained = (courses * bh) / 12
      const shown = Math.min(courses, 10)
      const h = 130 / shown
      return {
        headline: `${plural(blocks, 'block')}${caps ? ` + ${plural(caps, 'cap')}` : ''}`,
        sub: `${courses} courses (${above} showing, 1 buried), ${perCourse} blocks in each.`,
        items: [
          [`${bl} x ${bh} in blocks`, fmt(blocks), `${fmt(v.waste)}% extra`],
          ['Cap blocks', fmt(caps), ''],
          ['Compacted gravel base', `${fmt(yd(base), 2)} cu yd`, '6 in deep, 24 in wide'],
          ['Drainage gravel behind wall', `${fmt(yd(drain), 2)} cu yd`, '12 in wide'],
          ['4 in perforated drain pipe', `${fmt(up(v.wall))} ft`, 'plus an outlet'],
          ['Filter fabric', `${fmt(up(v.wall * (v.height + 2)))} sq ft`, 'between soil and gravel'],
        ],
        cost: cost ? `${money(cost)} for blocks and caps` : '',
        warn: retained > 4 || v.height >= 4
          ? 'This wall holds back about 4 ft or more of soil. The model US residential code (IRC R404.4) calls for an engineered design above 48 in. Check with your building department before you build.'
          : 'Check local permit rules and the block maker\'s height limit. A driveway, slope or building near the top of the wall can require an engineer even for a low wall.',
        diagram: svg(`Side view of a ${courses} course wall`,
          `<path class="face" d="M170 170L${170 + 3 * (shown - 1)} ${170 - h * (shown - 1)}H330V170z"/>` +
          Array.from({ length: shown }, (_, i) => `<path class="side" d="M${120 + i * 3} ${170 - h * (i)}h50v${h - 2}h-50z"/>`).join('') +
          `<path class="top" d="M95 ${170 + h - 2}h100v14H95z"/><path class="grid" d="M20 170h300"/>` +
          dim(70, 170 - h * (shown - 1), 70, 170) + txt(62, 170 - (h * (shown - 1)) / 2, feet(v.height), 'end') +
          txt(250, 150, 'soil') + txt(145, 215, 'gravel base, 1 course buried')),
      }
    },
  },

  paint: {
    inputs: [
      len('length', 'Room length', 12, 'ft'),
      len('width', 'Room width', 12, 'ft'),
      len('height', 'Wall height', 8, 'ft'),
      num('doors', 'Doors', 1, { min: 0 }),
      num('windows', 'Windows', 2, { min: 0 }),
      sel('ceiling', 'Paint the ceiling too', 'no', [['no', 'No'], ['yes', 'Yes']]),
      num('coats', 'Coats', 2, { min: 1 }),
      num('coverage', 'Coverage per gallon (sq ft)', 350, { min: 100 }),
      price('galPrice', 'Price per gallon ($)', 35),
    ],
    compute(v) {
      const walls = Math.max(0, 2 * (v.length + v.width) * v.height - v.doors * 20 - v.windows * 15)
      const ceil = v.ceiling === 'yes' ? v.length * v.width : 0
      const wallGal = (walls * v.coats) / v.coverage
      const ceilGal = (ceil * v.coats) / v.coverage
      const total = up(wallGal) + (ceil ? up(ceilGal) : 0)
      const fives = Math.floor(up(wallGal) / 5)
      const items = [['Wall paint', plural(up(wallGal), 'gallon'), `exact need ${fmt(wallGal, 2)} gal${fives ? `; or ${fives} five-gallon + ${up(wallGal) - fives * 5} one-gallon` : ''}`]]
      if (ceil) items.push(['Ceiling paint', plural(up(ceilGal), 'gallon'), `exact need ${fmt(ceilGal, 2)} gal`])
      items.push(['Primer (new drywall or big color change)', plural(up((walls + ceil) / 250), 'gallon'), 'one coat at 250 sq ft per gallon'])
      items.push(["Painter's tape", plural(up((2 * (v.length + v.width) * 2 + v.doors * 17 + v.windows * 14) / 180), 'roll'), '60 yd rolls'])
      return {
        headline: `${plural(total, 'gallon')} of paint`,
        sub: `${fmt(walls)} sq ft of wall${ceil ? ` + ${fmt(ceil)} sq ft of ceiling` : ''}, ${plural(v.coats, 'coat')}.`,
        items,
        cost: v.galPrice ? `${money(total * v.galPrice)} for paint` : '',
        warn: '',
        diagram: room(feet(v.length), feet(v.width), feet(v.height)),
      }
    },
  },

  flooring: {
    inputs: [
      len('length', 'Room length', 12, 'ft'),
      len('width', 'Room width', 12, 'ft'),
      sel('waste', 'Layout', '8', [['8', 'Straight, simple room (8% waste)'], ['10', 'Straight, with closets or jogs (10%)'], ['15', 'Diagonal or herringbone (15%)']]),
      num('box', 'Square feet per box', 20, { min: 1 }),
      price('ftPrice', 'Price per sq ft ($)', 2.5),
    ],
    compute(v) {
      const area = v.length * v.width
      const need = area * (1 + Number(v.waste) / 100)
      const boxes = up(need / v.box)
      return {
        headline: `${plural(boxes, 'box', 'boxes')} of flooring`,
        sub: `${fmt(area, 1)} sq ft floor, ${fmt(need, 1)} sq ft with ${v.waste}% waste.`,
        items: [
          ['Flooring boxes', fmt(boxes), `${fmt(boxes * v.box, 1)} sq ft in total`],
          ['Underlayment (if not attached)', plural(up(area / 100), 'roll'), '100 sq ft rolls'],
          ['Quarter round', `${fmt(up(2 * (v.length + v.width) * 1.1))} ft`, 'before taking out doorways'],
        ],
        cost: v.ftPrice ? `${money(boxes * v.box * v.ftPrice)} for flooring` : '',
        warn: '',
        diagram: plan(feet(v.length), feet(v.width), 5, 8),
      }
    },
  },
}

/** Run a calculator on raw field values. Returns null when something needed is missing or impossible. */
export function run(id, raw, units = {}) {
  const calc = CALCS[id]
  const v = {}
  for (const f of calc.inputs) {
    const value = raw[f.id] ?? f.value
    if (f.type === 'select') {
      v[f.id] = f.options.some((o) => o[0] === String(value)) ? String(value) : f.value
      continue
    }
    const n = value === '' ? NaN : Number(value)
    const hidden = f.show && Object.entries(f.show).some(([k, want]) => v[k] !== want)
    if (hidden) continue
    if (f.type === 'price') {
      v[f.id] = Number.isFinite(n) && n > 0 ? n : 0
      continue
    }
    const min = f.min ?? 0
    const needsPositive = f.type === 'len' && f.min === undefined
    if (!Number.isFinite(n) || n < min || (needsPositive && n <= 0) || (f.max !== undefined && n > f.max) || n > 1e6) return null
    v[f.id] = f.type === 'len' ? n * TO_FT[units[f.id] || f.unit] : n
  }
  return calc.compute(v)
}
