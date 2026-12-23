import { corners, pad } from './pdf-model.js'
const ink = '#122b46',
  muted = '#526b81',
  white = '#fff',
  green = '#006b5c',
  orange = '#a54410',
  blue = '#2156ce'
const num = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
const metres = (n) => num(n) + ' m'
const ease = (x) => {
  x = Math.min(1, Math.max(0, x))
  return x * x * (3 - 2 * x)
}
export function explainCamera(g, t, region) {
  const pull = ease(t / 0.08) * ease((1 - t) / 0.065)
  const edge = ease((t - 0.65) / 0.08)
  const ends = [...g.edgePair, ...(g.otherPair || [])]
  const a = [
      Math.min(...ends.map((p) => p[0])),
      Math.min(...ends.map((p) => p[1])),
    ],
    b = [Math.max(...ends.map((p) => p[0])), Math.max(...ends.map((p) => p[1]))]
  const left = Math.min(g.x - g.w / 2, a[0], b[0]),
    right = Math.max(g.x + g.w / 2, a[0], b[0])
  const top = Math.min(g.z - g.d / 2, a[1], b[1]),
    bottom = Math.max(g.z + g.d / 2, a[1], b[1])
  const focus = [
    g.x + edge * ((left + right) / 2 - g.x),
    g.z + edge * ((top + bottom) / 2 - g.z),
  ]
  const width = Math.max(46, g.w * 1.55, (g.d + g.height) * 2.05)
  focus.push(
    width +
      edge *
        (Math.max(
          width,
          (right - left) * 1.5,
          (bottom - top + g.height * 0.55) * 2.15,
        ) -
          width),
  )
  return region.map((n, i) => n + (focus[i] - n) * pull)
}
export function explain({
  g,
  t,
  z,
  site,
  typeName,
  ctx,
  pos,
  rect,
  draw,
  line,
}) {
  const [a, b, c, d] = corners(g)
  const step = t < 0.365 ? 0 : t < 0.69 ? 1 : 2
  const [title, subtitle] = [
    ['Yerde kapladığı alan', 'Aralıklarla ' + num(g.w * g.d) + ' m²'],
    ['İstif yüksekliği', 'Katlar ve konteyner tipi'],
    ['Sınır mesafeleri', 'En yakın kenarlar'],
  ][step]
  const levels = g.lo === g.hi ? g.hi + ' kat' : g.lo + '–' + g.hi + ' kat'
  const area = num(g.area) + ' m²'
  const count = g.items.filter((b) => !b.overlap).length
  const description = [
    'İstifler zeminde ' +
      area +
      ' kaplıyor. Aralıklarla birlikte alan ' +
      num(g.w * g.d) +
      ' m².',
    (g.lo === g.hi
      ? 'Bu grup ' + g.hi + ' katlı.'
      : 'Bu grupta ' + g.lo + ' ile ' + g.hi + ' katlı istifler var.') +
      ' En yüksek nokta yerden ' +
      metres(g.height) +
      ' yukarıda.',
    'Grubun dış saha sınırına en yakın kenarı ' +
      metres(g.edge) +
      ' uzaklıkta.' +
      (Number.isFinite(g.otherGap)
        ? ' En yakın grupla arası ' + metres(g.otherGap) + '.'
        : ''),
  ][step]
  ctx.save()
  ctx.beginPath()
  ctx.rect(350, 0, 930, 720)
  ctx.clip()
  const labels = []
  function dimension(p, q, s, color, offset = 0, side = 1) {
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      l = Math.hypot(dx, dy) || 1
    const nx = -dy / l,
      ny = dx / l
    const start = [p[0] + nx * offset, p[1] + ny * offset],
      end = [q[0] + nx * offset, q[1] + ny * offset]
    if (offset) {
      line([p, start], color, 2)
      line([q, end], color, 2)
    }
    for (const [col, size] of [
      [white, 5],
      [color, 2.6],
    ]) {
      line([start, end], col, size)
      for (const [x, y] of [start, end])
        line(
          [
            [x - 8 * nx, y - 8 * ny],
            [x + 8 * nx, y + 8 * ny],
          ],
          col,
          size,
        )
    }
    const w = s.length * 9 + 26,
      mx = (start[0] + end[0]) / 2,
      my = (start[1] + end[1]) / 2
    const clamp = (n, min, max) => Math.min(max, Math.max(n, min))
    let x = clamp(mx, 370 + w / 2, 1260 - w / 2),
      y = clamp(my, 100, 590)
    if (l < w + 30 || Math.abs(dy) > Math.abs(dx))
      x = clamp(mx + side * (w / 2 + 28), 370 + w / 2, 1260 - w / 2)
    if (
      labels.some(
        (v) => Math.abs(v.x - x) < (w + v.w) / 2 + 8 && Math.abs(v.y - y) < 44,
      )
    )
      y += 48
    if (x !== mx || y !== my) {
      line(
        [
          [mx, my],
          [x, y],
        ],
        white,
        4,
      )
      line(
        [
          [mx, my],
          [x, y],
        ],
        color,
        2,
      )
    }
    labels.push({ x, y, w, s, color })
  }
  const border = site.map((p) => pos(p))
  line([...border, border[0]], white, 4)
  line([...border, border[0]], orange, 2)
  if (step === 2 && g.neighbor) {
    const neighbor = corners(g.neighbor).map((p) => pos(p))
    ctx.setLineDash([7, 4])
    line(neighbor, white, 4, '#00846c32')
    line(neighbor, green, 2, '#00846c12')
    ctx.setLineDash([])
  }
  const floor = [a, b, c, d].map((p) => pos(p))
  line(floor, white, 5, '#176df410')
  line(floor, blue, 2.5, '#166dea09')
  if (step === 0) {
    dimension(pos(d), pos(c), 'En  ' + metres(g.w), blue, 34)
    dimension(pos(b), pos(c), 'Boy  ' + metres(g.d), blue, -34)
  } else if (step === 1) {
    const tall = g.parts.find((b) =>
      b.items.some((i) => i.y + i.h === g.height),
    )
    const point = corners(tall)[2]
    dimension(
      pos(point),
      pos(point, g.height + 0.2),
      levels + '  ·  ' + metres(g.height),
      green,
      42,
    )
    dimension(pos(d), pos(c), 'En  ' + metres(g.w), blue, 28)
  } else {
    dimension(
      ...g.edgePair.map((p) => pos(p)),
      'Dış sınır  ' + metres(g.edge),
      orange,
    )
    if (
      g.otherPair &&
      g.otherPair.every((p) => {
        const [x, y] = pos(p)
        return x > 355 && x < 1275 && y > 68 && y < 630
      })
    )
      dimension(
        ...g.otherPair.map((p) => pos(p)),
        'Ara  ' + metres(g.otherGap),
        green,
        0,
        -1,
      )
  }
  for (const { x, y, w, s, color } of labels) {
    rect(x - w / 2 - 2, y - 19, w + 4, 38, white, 9)
    rect(x - w / 2, y - 17, w, 34, color, 8)
    draw(s, x, y + 6, 17, white, 720, w - 14, 'center')
  }
  rect(367, 18, 319, 42, ink, 10)
  draw(
    z.name +
      '   /   İstif grubu ' +
      pad(g.index) +
      '   /   ' +
      pad(z.groups.length),
    383,
    45,
    17,
    white,
    700,
    286,
  )
  rect(374, 620, 882, 72, '#102942f5', 12)
  draw(description, 395, 663, 20, white, 600, 840)
  rect(374, 695, 278, 21, '#ffffffdd', 5)
  draw('Google Maps · Yaklaşık saha referansı', 382, 711, 12, ink, 600)
  ctx.restore()
  rect(0, 0, 350, 720, white)
  rect(0, 0, 350, 6, blue)
  draw('SAHAPLAN   /   KARTEPE DEPO', 24, 44, 15, blue, 800)
  draw(g.label || 'İstif grubu ' + pad(g.index), 24, 95, 32, ink, 800)
  draw(z.name + '   ·   ' + typeName(g.items[0]), 25, 127, 17, muted)
  for (let i = 0; i < 3; i++)
    rect(24 + i * 102, 149, 96, 5, step === i ? blue : '#dbe6f1', 3)
  rect(22, 174, 306, 125, '#eaf1ff', 15)
  draw(title, 38, 205, 16, blue, 720, 273)
  draw([area, levels, metres(g.edge)][step], 38, 250, 34, ink, 800, 272)
  draw(
    [
      subtitle,
      'En yüksek nokta ' + metres(g.height),
      'Dış saha sınırına mesafe',
    ][step],
    38,
    279,
    15,
    muted,
    550,
    274,
  )
  const rows = [
    ['İstif konumu', g.parts.length],
    ['Konteyner', count],
    ['En × boy', num(g.w) + ' × ' + num(g.d) + ' m'],
    ['Net taban alanı', area],
    ['Kat sayısı', levels],
    ['Yükseklik', metres(g.height)],
    ['Dış sınıra', metres(g.edge)],
    ['Diğer gruba', Number.isFinite(g.otherGap) ? metres(g.otherGap) : '—'],
    [
      'Yol genişliği',
      [...new Set(z.roads.map((a) => metres(a.d)))].join(' / ') || '—',
    ],
  ]
  rows.forEach(([name, value], i) => {
    const y = 336 + i * 39
    draw(name, 24, y, 15, muted, 550, 130)
    draw(value, 326, y, 16, ink, 740, 164, 'right')
    line(
      [
        [24, y + 12],
        [326, y + 12],
      ],
      '#e6edf5',
      1,
    )
  })
  draw(
    count < g.items.length
      ? g.items.length - count + ' çakışan kayıt bir kez sayıldı.'
      : 'Ölçüler plan verisinden hesaplandı.',
    24,
    700,
    13,
    muted,
  )
}
