import { obstacles, breakdown, anchor, perimeter } from './area-model.js'
import { pdfGround } from './imagery.js'
import { simpleSheets } from './simple-sheet.js'
import { measurements } from './measure-sheet.js'
import { jsPDF } from 'jspdf'
import regular from '@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf?url'
import bold from '@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf?url'
import {
  clearances,
  corners,
  deg,
  number as n,
  pad,
  palette,
  planModel,
  types,
} from './pdf-model.js'
import { approach, rail } from './survey.js'
const navy = '#142e48',
  blue = '#155bd9',
  muted = '#506780',
  hair = '#c8d5df',
  white = '#ffffff'
async function font(url) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Font unavailable')
  const data = new Uint8Array(await response.arrayBuffer())
  let raw = ''
  for (let i = 0; i < data.length; i += 8192)
    raw += String.fromCharCode(...data.subarray(i, i + 8192))
  return btoa(raw)
}
function pale(color, amount = 0.7) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          parseInt(color.slice(i, i + 2), 16) * (1 - amount) + 255 * amount,
        )
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
export async function downloadPlan(snapshot) {
  const m = planModel(snapshot)
  const doc = new jsPDF({
    format: 'a3',
    orientation: 'landscape',
    unit: 'mm',
    compress: true,
    putOnlyUsedFonts: true,
    floatPrecision: 5,
  })
  const ground = snapshot.satellite
    ? await pdfGround(doc, m.k, snapshot.satellite)
    : null
  const fonts = await Promise.all([font(regular), font(bold)])
  fonts.forEach((data, i) => {
    const style = i ? 'bold' : 'normal',
      file = 'Inter-' + style + '.ttf'
    doc.addFileToVFS(file, data)
    doc.addFont(file, 'Inter', style)
  })
  const now = new Date()
  const stamp =
    now.toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }) +
    '   ' +
    now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  doc.setProperties({
    title: 'Kartepe Depo - Ölçülü yerleşim planı',
    author: 'SahaPlan',
  })
  function setFont(size, strong) {
    doc.setFont('Inter', strong ? 'bold' : 'normal').setFontSize(size)
  }
  function text(
    s,
    x,
    y,
    size = 9,
    color = navy,
    strong = false,
    align = 'left',
    max = Infinity,
  ) {
    s = String(s)
    setFont(size, strong)
    const width = doc.getTextWidth(s)
    if (width > max) doc.setFontSize((size * max) / width)
    doc.setTextColor(color).text(s, x, y, { align })
  }
  function rect(x, y, w, h, fill, stroke, l = 0.2) {
    if (fill) doc.setFillColor(fill)
    if (stroke) doc.setDrawColor(stroke).setLineWidth(l)
    doc.rect(x, y, w, h, fill ? (stroke ? 'FD' : 'F') : 'S')
  }
  function line(x, y, u, v, c = hair, l = 0.18) {
    doc.setDrawColor(c).setLineWidth(l).line(x, y, u, v)
  }
  function poly(points, stroke, width = 0.2, fill) {
    if (stroke) doc.setDrawColor(stroke).setLineWidth(width)
    if (fill) doc.setFillColor(fill)
    doc.lines(
      points.slice(1).map(([x, y], i) => [x - points[i][0], y - points[i][1]]),
      ...points[0],
      [1, 1],
      fill ? (stroke ? 'FD' : 'F') : 'S',
      true,
    )
  }
  const sheets = []
  function header(id, title, scale, subtitle) {
    if (sheets.length) doc.addPage('a3', 'landscape')
    sheets.push(id)
    rect(9, 9, 402, 279, null, navy, 0.35)
    rect(9, 9, 47, 17, navy)
    text('SahaPlan', 14, 20, 17, white, true)
    text(title, 61, 20.5, 17, navy, true)
    text('KARTEPE DEPO   /   KOCAELİ', 303, 16, 9, muted, true, 'right')
    text(
      m.sample ? 'ÖRNEK YERLEŞİM' : 'SAHA YERLEŞİMİ',
      303,
      21.6,
      8,
      blue,
      true,
      'right',
    )
    line(309, 9, 309, 26)
    text(scale ? '1:' + scale : 'CETVEL', 327, 20, 13, navy, true, 'center')
    rect(346, 9, 34, 17, blue)
    text(id, 363, 20, 12, white, true, 'center')
    line(9, 26, 411, 26, navy, 0.3)
    if (subtitle) text(subtitle, 14, 33, 9, muted, false, 'left', 392)
    line(9, 243, 411, 243, navy, 0.3)
    line(9, 278, 411, 278)
    text(
      'A3   /   420 × 297 mm     •     %100 gerçek boyut     •     Sayfaya sığdırmayı kapatın',
      14,
      284.3,
      8,
      navy,
      true,
    )
    text(
      'Harita ölçümüne dayalı ön plan. Uygulama öncesi saha ölçülerini doğrulayın.',
      211,
      284.3,
      8,
      muted,
      false,
      'center',
    )
    text(stamp, 406, 284.3, 8, navy, true, 'right')
  }
  function section(s, x) {
    text(s, x, 250, 8, blue, true)
  }
  function notes(lines, x, max = 110) {
    lines.forEach((s, i) =>
      text(s, x, 256 + i * 5.6, 8.5, navy, false, 'left', max),
    )
  }
  function footer(scale, caption, details) {
    line(114, 243, 114, 278)
    line(242, 243, 242, 278)
    line(335, 243, 335, 278)
    section(caption, 14)
    notes(details, 14, 96)
    section('YEREL KOORDİNATLAR   /   METRE', 119)
    notes(
      [
        'X sağa, Z aşağı, Y yukarı. Sıfır kotu saha zeminidir.',
        'X ve Z nesne merkezini, Y taban kotunu gösterir.',
        'Açı +X ekseninden +Z yönüne saat yönünde ölçülür.',
        'Ondalık basamaklar model değeridir. Aplikasyon için ölçüm gerekir.',
      ],
      119,
      118,
    )
    section('SAHA ÖZETİ', 247)
    const [outer, inner] = m.boundaries
    notes(
      [
        'Brüt saha    ' + n(outer.area, 2) + ' m²',
        'İç alan          ' + n(inner.area, 2) + ' m²',
        'Çevre           ' + n(outer.length, 2) + ' m',
        m.count + ' konteyner   /   ' + m.stacks.length + ' taban',
      ],
      247,
      81,
    )
    section(scale ? 'GRAFİK ÖLÇEK   /   m' : 'BASKI KONTROLÜ', 340)
    const length = scale ? scale / 20 : 50
    for (let i = 0; i < 4; i++)
      rect(340 + i * 12.5, 259, 12.5, 2.5, i % 2 ? white : navy, navy, 0.15)
    ;[0, 0.5, 1].forEach((f) =>
      text(
        n(length * f, Number.isInteger(length * f) ? 0 : 2),
        340 + 50 * f,
        257,
        7,
        navy,
        false,
        'center',
      ),
    )
    text('Kontrol çizgisi 50 mm', 340, 269, 8, muted)
    if (scale) {
      text('K', 400, 253, 9, navy, true, 'center')
      poly(
        [
          [399.2, 255],
          [397, 267],
          [400, 264],
          [403, 266.5],
        ],
        navy,
        0.25,
        navy,
      )
      text('yakl.', 400, 272, 6.5, muted, false, 'center')
    }
  }
  function legend() {
    const entries = [
      ['Saha sınırı', navy],
      ['İç sınır', blue],
      ['Etap', palette[3]],
      ['Konteyner', '#77aaf9'],
      ['Bina', types.building[2]],
      ['Ofis', types.office[2]],
      ['Kantar', types.bridge[2]],
      ['Pano', types.small[2]],
      ['Direk', types.lamp[2]],
      ['Araç yolu', types.road[2]],
      ['Yaya yolu', types.walk[2]],
    ]
    entries.forEach(([s, c], i) => {
      const x = 15 + i * 35.8
      if (i < 3) line(x, 32, x + 6, 32, c, 0.8)
      else rect(x, 30.5, 6, 3, c, navy, 0.12)
      text(s, x + 8, 33.1, 8.5, navy, true)
    })
  }
  const measured = (snapshot.measures ?? []).flatMap((p, i) => {
    let total = 0
    return p.slice(1).map(([u, v], j) => {
      const [x, z] = p[j],
        distance = Math.hypot(u - x, v - z) * m.k
      total += distance
      return {
        id:
          'Ö' +
          (i + 1) +
          '.' +
          (j + 1) +
          (snapshot.measureLabels?.[i]?.[j]
            ? ' · ' + snapshot.measureLabels[i][j]
            : ''),
        a: [x * m.k, z * m.k],
        b: [u * m.k, v * m.k],
        distance,
        total,
      }
    })
  })
  const occupied = snapshot.areas?.length ? obstacles(snapshot) : []
  const plots = (snapshot.areas ?? []).map((a) => ({
    ...a,
    ...breakdown(a.rings, m.k, occupied),
  }))
  function map(view, dimensions = false) {
    const detail = !!view.ref,
      scale = detail ? 500 : view.scale,
      r = 1000 / scale
    const pos = ([x, z]) => [210 + (x - view.x) * r, 140 + (z - view.z) * r]
    const minX = view.x - 196 / r,
      minZ = view.z - 100 / r,
      maxX = view.x + 196 / r,
      maxZ = view.z + 100 / r
    const visible = ({ x, z, w, d }) =>
      x + Math.max(w, d) >= minX &&
      x - Math.max(w, d) <= maxX &&
      z + Math.max(w, d) >= minZ &&
      z - Math.max(w, d) <= maxZ
    const interval = detail ? 20 : 50
    doc.saveGraphicsState()
    doc.rect(14, 38, 392, 204, null).clip().discardPath()
    if (ground) ground(pos, dimensions ? 0.46 : 1)
    if (!ground && !dimensions && !detail) {
      const context = (points, color, width, shift = 0) => {
        const p = points.map(([x, z]) => pos([x * m.k, (z + shift) * m.k]))
        for (let i = 1; i < p.length; i++)
          line(...p[i - 1], ...p[i], color, width * r * m.k)
      }
      context(approach, '#e2e9ef', 10)
      context(rail, '#eff2f5', 31)
      for (const off of [-12, -6, 0, 6, 12]) context(rail, '#bac8d3', 0.5, off)
      doc.setLineDashPattern([3, 2], 0)
      context(approach, white, 0.6)
      doc.setLineDashPattern([], 0)
      text('Bağdat Yolu Cd.', ...pos([39 * m.k, 189 * m.k]), 9, muted, true)
      text('Demiryolu', ...pos([318 * m.k, 56 * m.k]), 9, muted, true)
    }
    if (!ground) poly(m.boundaries[0].p.map(pos), navy, 0.5, '#f4f7fa')
    for (const region of m.boundaries.slice(2))
      if (!ground)
        poly(region.p.map(pos), region.color, 0.15, pale(region.color, 0.91))
    for (
      let x = Math.ceil(minX / interval) * interval;
      x < maxX;
      x += interval
    ) {
      const u = pos([x, 0])[0]
      line(u, 38, u, 242, '#c0cedd', 0.1)
      if (u > 21 && u < 400) text('X ' + x, u, 41.6, 7, muted, false, 'center')
    }
    for (
      let z = Math.ceil(minZ / interval) * interval;
      z < maxZ;
      z += interval
    ) {
      const v = pos([0, z])[1]
      line(14, v, 406, v, '#c0cedd', 0.1)
      if (v > 45 && v < 239) text('Z ' + z, 15, v - 1, 7, muted)
    }
    if (!dimensions) {
      if (!ground)
        for (const b of m.cells)
          if (visible(b))
            poly(corners(b).map(pos), '#c2cedb', detail ? 0.12 : 0.07)
    }
    for (const [i, region] of m.boundaries.entries()) {
      if (ground) poly(region.p.map(pos), white, i < 2 ? 1.2 : 0.65)
      if (i >= 2) doc.setLineDashPattern([2, 1], 0)
      poly(
        region.p.map(pos),
        region.color,
        i === 0 ? 0.52 : i === 1 ? 0.43 : 0.26,
      )
      doc.setLineDashPattern([], 0)
    }
    const labels = []
    function label(s, x, y, color, size = 7, offsets = [[0, 0]]) {
      setFont(size, true)
      const w = doc.getTextWidth(s) + 1.5,
        h = size * 0.4 + 0.6
      for (const [dx, dy] of offsets) {
        const u = x + dx,
          v = y + dy
        if (
          u - w / 2 < 14 ||
          u + w / 2 > 406 ||
          v - h / 2 < 42 ||
          v + h / 2 > 241 ||
          labels.some(
            (p) =>
              Math.abs(p.x - u) < (p.w + w) / 2 + 0.35 &&
              Math.abs(p.y - v) < (p.h + h) / 2 + 0.3,
          )
        )
          continue
        if (Math.hypot(dx, dy) > 4) line(x, y, u, v, color, 0.14)
        rect(u - w / 2, v - h / 2, w, h, white)
        text(s, u, v + size * 0.12, size, color, true, 'center')
        labels.push({ x: u, y: v, w, h })
        return true
      }
    }
    const offsets = [
      [0, -4],
      [0, 4],
      [7, 0],
      [-7, 0],
      [7, 5],
      [-7, -5],
      [0, -9],
      [0, 9],
    ]
    if (dimensions) {
      for (const [i, region] of m.boundaries.entries()) {
        const points = region.p.map(pos)
        points.forEach(([x, y], j) => {
          doc.setFillColor(region.color).circle(x, y, 0.8, 'F')
          label(region.id + '-' + pad(j + 1), x, y, region.color, 7.2, offsets)
        })
        if (i < 2)
          points.forEach(([x, y], j) => {
            const [u, v] = points[(j + 1) % points.length]
            const len = Math.hypot(u - x, v - y)
            const a = (v - y) / len,
              b = (x - u) / len
            const d = i === 0 ? -5 : 5
            line(x, y, x + a * d, y + b * d, region.color, 0.13)
            line(u, v, u + a * d, v + b * d, region.color, 0.13)
            line(x + a * d, y + b * d, u + a * d, v + b * d, region.color, 0.16)
            label(
              n(len / r, 2) + ' m',
              (x + u) / 2 + a * d,
              (y + v) / 2 + b * d,
              region.color,
              8,
              [[0, 0], ...offsets],
            )
          })
      }
    } else {
      const visibleObjects = m.equipment
        .filter(visible)
        .sort((a, b) => Number(b.type === 'road') - Number(a.type === 'road'))
      for (const a of visibleObjects) {
        const [x, y] = pos([a.x, a.z])
        if (a.type === 'fence') {
          const dx = (Math.cos(a.angle) * a.w * r) / 2,
            dy = (Math.sin(a.angle) * a.w * r) / 2
          line(x - dx, y - dy, x + dx, y + dy, a.color, 0.7)
        } else if (a.type === 'lamp') {
          doc
            .setDrawColor(navy)
            .setFillColor(white)
            .setLineWidth(0.3)
            .circle(x, y, 1.05, 'FD')
          line(x - 1, y, x + 1, y, navy, 0.25)
          line(x, y - 1, x, y + 1, navy, 0.25)
        } else {
          poly(corners(a).map(pos), navy, 0.2, a.color)
          if (a.type === 'bridge') {
            const pts = corners(a).map(pos)
            for (let j = 1; j < 6; j++) {
              const at = (u, v) =>
                pts[u].map((p, i) => p + ((pts[v][i] - p) * j) / 6)
              line(...at(0, 1), ...at(3, 2), navy, 0.16)
            }
          }
          if (a.type === 'road') {
            const dx = (Math.cos(a.angle) * a.w * r) / 2,
              dy = (Math.sin(a.angle) * a.w * r) / 2
            doc.setLineDashPattern([2, 1.5], 0)
            line(x - dx, y - dy, x + dx, y + dy, white, 0.38)
            doc.setLineDashPattern([], 0)
          }
        }
      }
      for (const b of m.stacks.filter(visible)) {
        const [x, y] = pos([b.x, b.z])
        poly(
          corners(b).map(pos),
          navy,
          0.16,
          pale(b.color, detail ? 0.52 : 0.15),
        )
        if (!detail || x < 19 || x > 401 || y < 46 || y > 237) continue
        const vertical = b.d > b.w
        const s = b.key + (b.items.length > 1 ? ' ×' + b.items.length : '')
        setFont(7, true)
        const size = Math.min(
          7,
          (7 * (Math.max(b.w, b.d) * r - 1)) / doc.getTextWidth(s),
          Math.min(b.w, b.d) * r * 2,
        )
        if (size >= 5.5) {
          setFont(size, true)
          const width = doc.getTextWidth(s)
          if (
            vertical
              ? y - width / 2 < 42 || y + width / 2 > 242
              : x - width / 2 < 14 || x + width / 2 > 406
          )
            continue
          if (vertical)
            doc
              .setTextColor(navy)
              .text(s, x + size * 0.12, y + width / 2, { angle: 90 })
          else text(s, x, y + size * 0.12, size, navy, true, 'center')
          labels.push({
            x,
            y,
            w: vertical ? 3 : width,
            h: vertical ? width : 3,
          })
        } else label(s, x, y, navy, 6, offsets)
      }
      for (const plot of plots) {
        const project = ([x, z]) => pos([x * m.k, z * m.k])
        for (const ring of plot.rings) poly(ring.map(project), '#008665', 0.55)
        label(
          (plot.label || 'A' + plot.id) + ' · Net ' + n(plot.usable, 2) + ' m²',
          ...project(anchor(plot.rings)),
          '#00675c',
          9,
          [[0, 0], ...offsets],
        )
      }
      for (const { a, b, id, distance } of measured) {
        const [x, y] = pos(a),
          [u, v] = pos(b)
        const color = '#00675c'
        line(x, y, u, v, white, 1.1)
        line(x, y, u, v, color, 0.55)
        for (const [cx, cy] of [
          [x, y],
          [u, v],
        ])
          doc.setFillColor(color).circle(cx, cy, 0.95, 'F')
        label(
          id + '   ' + n(distance) + ' m',
          (x + u) / 2,
          (y + v) / 2,
          color,
          9,
          [[0, 0], ...offsets],
        )
      }
      const named = new Set()
      for (const b of m.stacks.filter(visible)) {
        const [x, y] = pos([b.x, b.z])
        for (const name of [
          b.stackLabel,
          ...b.items.map((a) => a.label),
        ].filter(Boolean)) {
          if (named.has(name)) continue
          if (
            label(name, x, y, navy, 9, [
              [0, -7],
              [0, 7],
              [0, -14],
              [0, 14],
              [16, -10],
              [-16, 10],
              ...offsets,
            ])
          )
            named.add(name)
        }
      }
      if (ground && !detail) {
        const spans = new Set(),
          lookup = new Map(m.stacks.map((b) => [b.key, b]))
        for (const b of m.stacks) {
          if (spans.size >= 10) break
          const near = clearances(b, m.stacks)
          for (const i of [1, 3]) {
            const gap = near[i]
            if (!gap || gap.distance < 0.001 || gap.distance > 40) continue
            const s = n(gap.distance) + ' m'
            if (spans.has(s)) continue
            const a = lookup.get(gap.key),
              horizontal = i === 1
            const mid = (axis, dim) =>
              (Math.max(b[axis] - b[dim] / 2, a[axis] - a[dim] / 2) +
                Math.min(b[axis] + b[dim] / 2, a[axis] + a[dim] / 2)) /
              2
            const [x, y] = pos([
              horizontal ? b.x + b.w / 2 : mid('x', 'w'),
              horizontal ? mid('z', 'd') : b.z + b.d / 2,
            ])
            const u = x + (horizontal ? gap.distance * r : 0),
              v = y + (horizontal ? 0 : gap.distance * r)
            const orange = '#9a410a'
            if (
              !label(
                s,
                (x + u) / 2,
                (y + v) / 2,
                orange,
                8,
                horizontal
                  ? [
                      [0, -7],
                      [0, 7],
                    ]
                  : [
                      [10, 0],
                      [-10, 0],
                    ],
              )
            )
              continue
            spans.add(s)
            line(x, y, u, v, white, 1)
            line(x, y, u, v, orange, 0.35)
            for (const [px, py] of [
              [x, y],
              [u, v],
            ])
              line(
                px - (horizontal ? 0 : 1),
                py - (horizontal ? 1 : 0),
                px + (horizontal ? 0 : 1),
                py + (horizontal ? 1 : 0),
                orange,
                0.4,
              )
          }
        }
      }
      for (const a of visibleObjects.reverse()) {
        const [x, y] = pos([a.x, a.z])
        if (x >= 14 && x <= 406 && y >= 38 && y <= 242)
          label(
            ground && a.type === 'road'
              ? a.key + ' · ' + n(a.d, 2) + ' m yol'
              : a.label
                ? a.key + ' · ' + a.label
                : a.floors
                  ? a.key + ' · ' + a.floors + ' kat'
                  : a.key,
            x,
            y,
            navy,
            detail ? 8 : 6.5,
            offsets,
          )
      }
    }
    if (dimensions) {
      for (const region of m.boundaries.slice(2)) {
        const p = region.p.map(pos)
        const x = p.reduce((sum, q) => sum + q[0], 0) / p.length,
          y = p.reduce((sum, q) => sum + q[1], 0) / p.length
        label(
          region.name + '   ' + n(region.area, 2) + ' m²',
          x,
          y,
          region.color,
          9,
          [[0, 0], ...offsets],
        )
      }
    }
    doc.restoreGraphicsState()
    if (ground) {
      rect(14, 237, 73, 5, white)
      text(
        'Google Maps   /   Boş saha referansı · yaklaşık hizalama',
        16,
        240.5,
        7,
        navy,
      )
    }
    rect(14, 38, 392, 204, null, hair, 0.18)
  }

  header(
    'V-01',
    ground ? 'Uydu üzerinde yerleşim' : 'Vaziyet planı',
    m.site.scale,
  )
  legend()
  map(m.site)
  footer(m.site.scale, 'YERLEŞİM', [
    m.equipment.filter((a) => a.type === 'building').length +
      ' bina   /   ' +
      m.equipment.filter((a) => a.type === 'office').length +
      ' ofis   /   ' +
      m.equipment.filter((a) => ['large', 'small'].includes(a.type)).length +
      ' pano   /   ' +
      m.equipment.filter((a) => a.type === 'lamp').length +
      ' direk',
    m.equipment.filter((a) => a.type === 'road').length +
      ' araç yolu parçası   /   ' +
      m.equipment.filter((a) => a.type === 'bridge').length +
      ' kantar',
    m.grid
      ? 'Izgara   ' +
        n(m.grid.w) +
        ' × ' +
        n(m.grid.d) +
        ' m    /    Ara ' +
        n(m.grid.gap) +
        ' m'
      : 'Izgara gösterilmedi',
    'Detaylar D serisinde, ölçüler cetvellerde yer alır.',
  ])
  simpleSheets(m, { doc, header, text, line, poly, rect, ground })
  header(
    'V-02',
    'Sınırlar ve ölçülendirme',
    m.site.scale,
    'S   Saha çevresi     /     İ   İç yerleşim sınırı     /     E1 - E4   Etaplar     /     Tüm köşe koordinatları ve kenar uzunlukları S serisinde verilmiştir.',
  )
  map(m.site, true)
  footer(m.site.scale, 'SINIRLAR', [
    'İç çevre   ' + n(m.boundaries[1].length, 2) + ' m',
    'Ölçek katsayısı   ' + n(m.k, 5),
    'Etaplar bağımsız ölçülmüştür.',
    'Alan toplamları brüt sahadan farklı olabilir.',
  ])
  measurements(m, { doc, header, footer, text, line, poly, rect, pale, ground })
  for (const tile of m.tiles) {
    header(tile.ref, 'Yerleşim detayı', 500)
    legend()
    map(tile)
    footer(500, 'PAFTA MERKEZİ   /   ' + tile.ref, [
      'X ' + n(tile.x) + ' m    Z ' + n(tile.z) + ' m',
      'K kodu tabanı, × sayısı kat adedini gösterir.',
      'Renk üstteki konteynere aittir.',
      'Komşu paftalarda ortak alanlar bulunur.',
    ])
  }
  function table(prefix, title, info, head, widths, rows, details) {
    if (!rows.length) return
    const total = widths.reduce((s, a) => s + a, 0)
    const w = widths.map((a) => (a * 392) / total)
    const per = 26
    for (let i = 0; i < rows.length; i += per) {
      const id = prefix + '-' + pad(i / per + 1)
      header(id, title, null, info)
      const lines = rows.slice(i, i + per)
      function row(cells, y, heading = false) {
        let x = 14
        cells.forEach((s, j) => {
          const left = j < 2
          const u = left ? x + 3 : x + w[j] - 3
          const color = heading ? white : j === 0 ? blue : navy
          text(
            s,
            u,
            y,
            heading ? 8.5 : 9.4,
            color,
            heading || !j,
            left ? 'left' : 'right',
            w[j] - 5,
          )
          x += w[j]
        })
      }
      rect(14, 38, 392, 8, navy)
      row(head, 43.3, true)
      lines.forEach((cells, j) => {
        const y = 46 + j * 7.4
        if (j % 2 === 0) rect(14, y, 392, 7.4, '#f0f5fb')
        line(14, y + 7.4, 406, y + 7.4, '#dae4ed', 0.1)
        row(cells, y + 4.95)
      })
      footer(null, 'CETVEL   /   ' + id, [
        i +
          1 +
          ' - ' +
          (i + lines.length) +
          '    /    ' +
          rows.length +
          ' kayıt',
        ...details,
      ])
    }
  }
  table(
    'E',
    'Konteyner ve istif etiketleri',
    'İstif etiketi aynı taban üzerindeki tüm katları kapsar.',
    ['Kod', 'Taban', 'Pafta', 'Kat', 'Konteyner etiketi', 'İstif etiketi'],
    [24, 24, 20, 14, 155, 155],
    m.stacks.flatMap((b) =>
      b.items
        .filter((a) => a.label || b.stackLabel)
        .map((a) => [
          a.key,
          b.key,
          a.ref,
          a.tier,
          a.label || '-',
          b.stackLabel || '-',
        ]),
    ),
    ['Konumlar için K cetveline bakın.'],
  )
  table(
    'Ö',
    'Cetvel ölçüleri',
    'Ölçü numarası ve parça sırası   /   Mesafeler saha düzleminde, metre cinsindendir.',
    [
      'Parça',
      'Başlangıç X',
      'Başlangıç Z',
      'Bitiş X',
      'Bitiş Z',
      'Mesafe',
      'Birikimli',
    ],
    [32, 50, 50, 50, 50, 50, 50],
    measured.map(({ id, a, b, distance, total }) => [
      id,
      ...[...a, ...b, distance, total].map((v) => n(v)),
    ]),
    [
      'Birikimli uzunluk her zincirde sıfırlanır.',
      'Plan dışı noktalar koordinatlarıyla listelenir.',
    ],
  )
  table(
    'AL',
    'Alan ölçümleri',
    'Brüt alan dış konturdan hesaplanır. Çakışan engeller yalnızca bir kez düşülür.',
    ['Alan', 'Çevre (m)', 'Brüt (m²)', 'Engel ve hariç alan (m²)', 'Net (m²)'],
    [35, 55, 55, 100, 55],
    plots.map((p) => [
      'A' + p.id + (p.label ? ' · ' + p.label : ''),
      ...[perimeter(p.rings, m.k), p.gross, p.excluded, p.usable].map((v) =>
        n(v, 2),
      ),
    ]),
    [
      'Çevreye iç boşlukların kenarları dahildir.',
      'Net alan geometrik ölçümdür.',
    ],
  )
  const objects = m.equipment.sort(
    (a, b) => a.type.localeCompare(b.type) || a.id - b.id,
  )
  table(
    'T',
    'Saha donatıları ve yapılar',
    'Ölçüler metre cinsindendir. Direklerde temel izi, yollarda eksen uzunluğu ve yol genişliği verilmiştir. Yaya yolları semboliktir.',
    [
      'Kod',
      'Nesne',
      'Pafta',
      'Merkez X',
      'Merkez Z',
      'Boy',
      'En',
      'Yükseklik',
      'Açı',
      'Taban m²',
    ],
    [24, 54, 24, 35, 35, 29, 29, 30, 26, 32],
    objects.map((a) => [
      a.key,
      (a.floors ? a.name + ' × ' + n(a.h / a.floors, 3) + ' m' : a.name) +
        (a.label ? ' · ' + a.label : ''),
      a.ref,
      n(a.x),
      n(a.z),
      n(a.w),
      n(a.d),
      a.type === 'road' ? '-' : n(a.h),
      deg(a.angle),
      n(a.w * a.d, 2),
    ]),
    [
      'D   Direk     P   Pano     O   Ofis     T   Kantar',
      'Y   Araç yolu     W   Yaya yolu     B   Bina     Ç   Tel çit',
      'Boy ekseninin yönü açı sütunundadır.',
    ],
  )
  const paths = objects.filter((a) => ['road', 'walk'].includes(a.type))
  table(
    'Y',
    'Yol eksenleri',
    'Koordinatlar yolun başlangıç ve bitiş kesitlerinin orta noktalarıdır. Birleşimlerde yol parçaları kesişebilir.',
    [
      'Kod',
      'Tür',
      'Başlangıç X',
      'Başlangıç Z',
      'Bitiş X',
      'Bitiş Z',
      'Uzunluk',
      'Genişlik',
      'Açı',
    ],
    [25, 45, 40, 40, 40, 40, 40, 40, 29],
    paths.map((a) => {
      const dx = (a.w * Math.cos(a.angle)) / 2,
        dz = (a.w * Math.sin(a.angle)) / 2
      return [
        a.key,
        a.name,
        n(a.x - dx),
        n(a.z - dz),
        n(a.x + dx),
        n(a.z + dz),
        n(a.w),
        n(a.d),
        deg(a.angle),
      ]
    }),
    [
      'Y   Araç yolu     W   Yaya yolu',
      'Eksen yönü başlangıçtan bitişe doğrudur.',
      'Geçişler arazide ayrıca kontrol edilmelidir.',
    ],
  )
  table(
    'S',
    'Sınır ve köşe koordinatları',
    'Sıra numarası krokideki köşeyi gösterir. Son köşe ilk köşeye bağlanır. Çevre ve alan, satırdaki sınırın tamamına aittir.',
    [
      'Köşe',
      'Bölge',
      'X',
      'Z',
      'Sonraki',
      'Kenar (m)',
      'Yön',
      'Çevre (m)',
      'Alan (m²)',
    ],
    [31, 46, 37, 37, 34, 39, 30, 42, 45],
    m.boundaries.flatMap((b) =>
      b.p.map(([x, z], i) => {
        const j = (i + 1) % b.p.length,
          [u, v] = b.p[j]
        return [
          b.id + '-' + pad(i + 1),
          b.name,
          n(x),
          n(z),
          b.id + '-' + pad(j + 1),
          n(Math.hypot(u - x, v - z)),
          deg(Math.atan2(v - z, u - x)),
          n(b.length, 2),
          n(b.area, 2),
        ]
      }),
    ),
    [
      'S   Saha     İ   İç sınır     E   Etap',
      'Yön, sonraki köşeye doğru ölçülür.',
      'Geometrik referans V-02 paftasıdır.',
    ],
  )
  table(
    'K',
    'Konteyner ve istif cetveli',
    'Paftadaki K kodu istif tabanıdır. Açı uzun kenarın +X veya +Z yönüdür. Son dört sütun, zeminde karşılıklı duran en yakın konteynerin kodunu ve kenarlar arasındaki mesafeyi (m) gösterir.',
    [
      'Kod',
      'Taban',
      'Pafta',
      'Kat',
      'X',
      'Z',
      'Y alt',
      'Y üst',
      'Boy',
      'En',
      'Yükseklik',
      'Açı',
      'Renk',
      'Sol (-X)',
      'Sağ (+X)',
      'Üst (-Z)',
      'Alt (+Z)',
    ],
    [22, 22, 21, 15, 26, 26, 23, 23, 22, 21, 24, 17, 28, 38, 38, 38, 38],
    m.stacks.flatMap((b) => {
      const spaces = clearances(b, m.stacks).map((s) =>
        s ? s.key + ' / ' + n(s.distance) : '-',
      )
      return b.items.map((a) => [
        a.key,
        a.base,
        a.ref,
        a.tier,
        n(a.x),
        n(a.z),
        n(a.y),
        n(a.y + a.h),
        n(Math.max(a.w, a.d)),
        n(Math.min(a.w, a.d)),
        n(a.h),
        a.w === a.d ? '-' : a.w > a.d ? '0°' : '90°',
        a.color.toUpperCase(),
        ...(a.tier === 1 ? spaces : ['', '', '', '']),
      ])
    }),
    [
      'Kat 1 zemin seviyesidir.',
      'Kare tabanlarda boy ekseni tanımsızdır.',
      'Kapı yönü modelde kayıtlı değildir.',
    ],
  )
  sheets.forEach((_, i) => {
    doc.setPage(i + 1)
    text(
      pad(i + 1) + ' / ' + pad(sheets.length),
      395,
      20,
      10,
      muted,
      true,
      'center',
    )
  })
  const date = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
  ].join('-')
  doc.save('Kartepe-Kroki-' + date + '.pdf')
  return sheets.length
}
