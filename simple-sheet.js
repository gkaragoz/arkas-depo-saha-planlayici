import { corners, pad, number } from './pdf-model.js'
import { intersects } from './layout.js'

const metres = (d) => number(d).replace(/0+$/, '').replace(/,$/, '') + ' m'
const blue = '#1556cb',
  ink = '#163452',
  teal = '#007467',
  white = '#ffffff'
function pointSegment([x, y], [u, v], [a, b]) {
  const dx = a - u,
    dy = b - v
  const t = Math.min(
    1,
    Math.max(0, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1)),
  )
  return Math.hypot(x - u - t * dx, y - v - t * dy)
}
function cross(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
}
export function perimeterGap(p, q) {
  let min = Infinity
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length]
    for (let j = 0; j < q.length; j++) {
      const c = q[j],
        d = q[(j + 1) % q.length]
      if (
        cross(a, b, c) * cross(a, b, d) < 0 &&
        cross(c, d, a) * cross(c, d, b) < 0
      )
        return 0
      min = Math.min(min, pointSegment(a, c, d), pointSegment(c, a, b))
    }
  }
  return min
}
export function spacingGroups(m) {
  const items = [...m.stacks, ...m.equipment],
    groups = new Map()
  const fullKey = (b) =>
    b.items
      ? b.stackLabel
        ? 'label:' + b.stackLabel
        : b.lot
          ? 'lot:' + b.lot
          : b.key
      : b.type === 'lamp'
        ? 'lamps'
        : b.key
  // Keep the overview to one sheet, even for layouts with many separate stacks.
  const compact = new Set(items.map(fullKey)).size > 18
  const records = items.map((b) => {
    const key = !compact
      ? fullKey(b)
      : b.items
        ? 'area-' +
          Math.min(3, Math.max(0, Math.floor(b.x / (100 * m.k)))) +
          '-' +
          Number(b.z > 95 * m.k)
        : b.type
    if (!groups.has(key))
      groups.set(key, {
        id: groups.size + 1,
        items: [],
        edge: Infinity,
        inside: Infinity,
        gap: Infinity,
      })
    const g = groups.get(key),
      p = corners(b)
    g.items.push(b)
    g.edge = Math.min(g.edge, perimeterGap(p, m.boundaries[0].p))
    return { g, p, b }
  })
  for (let i = 0; i < records.length; i++) {
    const { g, p, b } = records[i]
    for (let j = 0; j < i; j++) {
      const { g: h, p: q, b: a } = records[j]
      const d =
        !a.angle && !b.angle
          ? Math.hypot(
              Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2),
              Math.max(0, Math.abs(a.z - b.z) - (a.d + b.d) / 2),
            )
          : intersects(b, a)
            ? 0
            : perimeterGap(p, q)
      if (g === h) {
        g.inside = Math.min(g.inside, d)
        continue
      }
      if (d < g.gap) {
        g.gap = d
        g.neighbor = h.id
      }
      if (d < h.gap) {
        h.gap = d
        h.neighbor = g.id
      }
      if (d === 0 && intersects(a, b)) {
        if (b.type === 'road' && a.type !== 'road') h.road = g.id
        if (a.type === 'road' && b.type !== 'road') g.road = h.id
      }
    }
  }
  return [...groups.values()].map((g) => {
    const b = g.items[0]
    const count = g.items.reduce((s, a) => s + (a.items?.length || 1), 0)
    const title =
      compact && g.items.length > 1
        ? b.items
          ? 'Konteyner grubu'
          : b.name
        : b.items
          ? b.stackLabel ||
            b.items.find((a) => a.label)?.label ||
            (count === 1 ? 'Konteyner ' + b.key : 'Konteyner grubu')
          : b.name + (b.type === 'lamp' ? 'leri' : ' ' + b.key)
    const description = b.items
      ? count +
        ' konteyner · ' +
        Math.max(...g.items.map((a) => a.items.length)) +
        ' kat' +
        (g.items.length > 1 ? 'a kadar' : '')
      : g.items.length > 1 || b.type === 'lamp'
        ? count + ' adet'
        : b.type === 'road'
          ? 'Genişlik ' + metres(b.d)
          : metres(b.w) + ' × ' + metres(b.d)
    return { ...g, title, description }
  })
}
export function simpleSheets(
  m,
  { doc, header, text, line, poly, rect, ground },
) {
  const groups = spacingGroups(m)
  const limit = 18,
    pages = Math.ceil(groups.length / limit)
  const scale = [
    1500, 1750, 2000, 2250, 2500, 3000, 4000, 5000, 7500, 10000,
  ].find((s) => s >= m.site.scale * 1.55)
  const pos = ([x, z]) => [
    133 + ((x - m.site.x) * 1000) / scale,
    130 + ((z - m.site.z) * 1000) / scale,
  ]
  function badge(x, y, g) {
    doc
      .setLineWidth(0.45)
      .setDrawColor(white)
      .setFillColor(g.items[0].items ? blue : teal)
      .circle(x, y, 3.8, 'FD')
    text(pad(g.id), x, y + 1.12, 9, white, true, 'center', 6)
  }
  for (let page = 0; page < pages; page++) {
    const rows = groups.slice(page * limit, (page + 1) * limit)
    header(
      'B-' + pad(page + 1),
      'Sahada ne var?',
      scale,
      'Haritadaki numarayı sağdaki listede bulun. Tüm boşluklar metreyle gösterilir.' +
        (pages > 1 ? '     /     ' + (page + 1) + ' / ' + pages : ''),
    )
    rect(14, 38, 238, 184, '#f2f6fa')
    doc.saveGraphicsState().rect(14, 38, 238, 184, null).clip().discardPath()
    ground?.(pos, 0.52)
    const border = m.boundaries[0].p.map(pos)
    poly(border, white, 1.6, ground ? null : white)
    poly(border, '#cb5818', 0.78)
    for (const g of groups
      .slice()
      .sort(
        (a, b) =>
          Number(b.items[0].type === 'road') -
          Number(a.items[0].type === 'road'),
      )) {
      for (const a of g.items) {
        if (a.type === 'lamp')
          doc.setFillColor(teal).circle(...pos([a.x, a.z]), 0.85, 'F')
        else poly(corners(a).map(pos), ink, 0.13, a.color)
      }
    }
    const marks = []
    for (const g of rows) {
      const b = g.items[Math.floor(g.items.length / 2)]
      const [x, y] = pos([b.x, b.z])
      let u = x,
        v = y
      for (
        let i = 1;
        i < 120 &&
        (marks.some(([a, b]) => Math.hypot(u - a, v - b) < 9) ||
          u < 20 ||
          u > 246 ||
          v < 45 ||
          v > 216);
        i++
      ) {
        u = x + Math.cos(i * 2.4) * Math.sqrt(i) * 3.2
        v = y + Math.sin(i * 2.4) * Math.sqrt(i) * 3.2
      }
      marks.push([u, v])
      line(x, y, u, v, white, 1)
      line(x, y, u, v, ink, 0.32)
      doc.setFillColor(ink).circle(x, y, 0.66, 'F')
    }
    rows.forEach((g, i) => badge(...marks[i], g))
    doc.restoreGraphicsState()
    rect(14, 38, 238, 184, null, '#cdd9e5')
    rect(15, 39, 237, 12, white)
    text(m.count + ' konteyner', 20, 47, 14, ink, true)
    text(
      m.equipment.filter((a) => a.type === 'building').length +
        ' bina      ' +
        m.equipment.filter((a) => a.type === 'office').length +
        ' ofis      ' +
        m.equipment.filter((a) => a.type === 'bridge').length +
        ' kantar      ' +
        m.equipment.filter((a) => ['small', 'large'].includes(a.type)).length +
        ' pano',
      246,
      47,
      11,
      teal,
      true,
      'right',
    )
    if (ground) text('Google Maps · Boş saha referansı', 18, 219, 8, ink)
    line(15, 229, 24, 229, '#cb5818', 0.8)
    text('Dış sınır', 27, 230.3, 10, ink, true)
    text(
      'Mavi numaralar konteynerleri, yeşiller diğer nesneleri gösterir.',
      58,
      230.3,
      10,
      ink,
    )
    text(
      'Kalabalık planlarda yakın konteynerler ve aynı türdeki nesneler gruplanır.',
      15,
      237,
      9,
      ink,
    )
    const h = Math.min(20, 202 / rows.length)
    rows.forEach((g, i) => {
      const y = 38 + i * h
      rect(257, y, 149, h - 0.9, i % 2 ? '#eef4fb' : '#f6f9fc')
      badge(263, y + (h - 0.9) / 2, g)
      text(g.title, 270, y + h * 0.38, 11, ink, true, 'left', 71)
      text(g.description, 403, y + h * 0.38, 9, ink, true, 'right', 60)
      const edge = 'Sınıra ' + metres(g.edge)
      const near =
        g.road && g.items.length === 1
          ? pad(g.road) + ' no.lu yol üzerinde'
          : g.neighbor
            ? pad(g.neighbor) + ' ile arası ' + metres(g.gap)
            : ''
      const inner = Number.isFinite(g.inside)
        ? 'Grup içi ' + metres(g.inside)
        : ''
      text(
        [edge, near, inner].filter(Boolean).join('     •     '),
        270,
        y + h * 0.77,
        9.5,
        teal,
        false,
        'left',
        133,
      )
    })
    text('Boşluklar nasıl okunur?', 15, 253, 12, ink, true)
    text(
      'Sınıra olan mesafe, nesnenin en yakın kenarından turuncu çizgiye kadar ölçülür.',
      15,
      261,
      10,
      ink,
    )
    text(
      'İki numara arasındaki değer, o grupların birbirine en yakın kenarları arasındadır.',
      15,
      268,
      10,
      ink,
    )
    text(
      'Grup içi, aynı gruptaki en dar boşluktur. Üst üste duran konteynerler tek yer sayılır.',
      15,
      275,
      10,
      ink,
    )
    rect(207, 248, 198, 27, '#edf6f4')
    text('Örnek okuma', 212, 255, 11, teal, true)
    const sample =
      groups.find(
        (g) =>
          g.neighbor && g.gap > 0.001 && groups[g.neighbor - 1].items[0].items,
      ) || groups.find((g) => g.neighbor && g.gap > 0.001)
    text(
      sample
        ? pad(sample.id) +
            ' ile ' +
            pad(sample.neighbor) +
            ' arasında en az ' +
            metres(sample.gap) +
            ' boşluk var.'
        : '0 m, kenarların değdiğini veya alanların örtüştüğünü gösterir.',
      212,
      262,
      11,
      ink,
      true,
    )
    text(
      'Bu değerler plana aittir. Sahada uygulamadan önce kontrol edin.',
      212,
      270,
      9,
      ink,
    )
  }
}
