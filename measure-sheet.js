import { clearances, corners, number as n, pad } from './pdf-model.js'
const ink = '#193552',
  blue = '#185bc6',
  orange = '#ac490d',
  white = '#ffffff'
const metres = (v) => n(v).replace(/0+$/, '').replace(/,$/, '') + ' m'

// Project the occupied footprints onto each axis. Only gaps empty across
// the entire projection belong in the outer chain.
function spans(boxes, axis, size) {
  const result = []
  for (const [start, end] of boxes
    .map((b) => [b[axis] - b[size] / 2, b[axis] + b[size] / 2])
    .sort((a, b) => a[0] - b[0])) {
    const last = result.at(-1)
    if (last && start <= last[1] + 0.0001) last[1] = Math.max(end, last[1])
    else result.push([start, end])
  }
  return result
}
export function measurements(
  m,
  { doc, header, footer, text, line, poly, rect, pale, ground },
) {
  const byKey = new Map(m.stacks.map((b) => [b.key, b]))
  for (const tile of m.tiles) {
    const boxes = m.stacks.filter((b) => b.ref === tile.ref)
    if (!boxes.length) continue
    const xs = spans(boxes, 'x', 'w'),
      zs = spans(boxes, 'z', 'd')
    const left = xs[0][0],
      right = xs.at(-1)[1],
      top = zs[0][0],
      bottom = zs.at(-1)[1]
    const scale = [
      100, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1500, 2000, 2500, 5000,
    ].find(
      (s) =>
        ((right - left) * 1000) / s < 243 && ((bottom - top) * 1000) / s < 147,
    )
    const f = 1000 / scale,
      X = (x) => 178 + (x - (left + right) / 2) * f,
      Z = (z) => 126 + (z - (top + bottom) / 2) * f
    const at = ([x, z]) => [X(x), Z(z)]
    const tags = new Map(),
      groups = new Map(),
      gaps = new Map(),
      roads = []
    function add(map, key, b) {
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(b)
    }
    for (const b of boxes) {
      if (b.stackLabel) add(tags, 'İstif · ' + b.stackLabel, b)
      else add(groups, b.lot || 'single-' + b.key, b)
      for (const item of b.items)
        if (item.label) add(tags, 'Konteyner · ' + item.label, item)
      const near = clearances(b, m.stacks)
      for (const i of [1, 3]) {
        const next = near[i]
        if (!next || next.distance < 0.0005) continue
        const a = byKey.get(next.key),
          horizontal = i === 1
        const range = (p, d) =>
          (Math.max(b[p] - b[d] / 2, a[p] - a[d] / 2) +
            Math.min(b[p] + b[d] / 2, a[p] + a[d] / 2)) /
          2
        const x = horizontal ? b.x + b.w / 2 : range('x', 'w'),
          z = horizontal ? range('z', 'd') : b.z + b.d / 2
        const key = i + '-' + n(next.distance)
        if (!gaps.has(key) && a.ref === b.ref)
          gaps.set(key, {
            x,
            z,
            dx: horizontal ? next.distance : 0,
            dz: horizontal ? 0 : next.distance,
            title:
              (horizontal ? 'X' : 'Z') + ' aralığı   ' + metres(next.distance),
            detail: b.key + '  /  ' + a.key + '   ·   net yüz arası',
          })
      }
    }
    const notes = []
    // Intersect the inner boundary with the centreline at each outermost face.
    for (const [axis, other, width, dir, edge, name] of [
      ['x', 'z', 'w', -1, left, 'Sol'],
      ['x', 'z', 'w', 1, right, 'Sağ'],
      ['z', 'x', 'd', -1, top, 'Üst'],
      ['z', 'x', 'd', 1, bottom, 'Alt'],
    ]) {
      const b = boxes.find(
        (a) => Math.abs(a[axis] + (dir * a[width]) / 2 - edge) < 0.00001,
      )
      const p = m.boundaries[1].p.map(([x, z]) => ({ x, z }))
      let dist = Infinity
      p.forEach((a, i) => {
        const c = p[(i + 1) % p.length]
        if (a[other] > b[other] === c[other] > b[other]) return
        const crossing =
          a[axis] +
          ((c[axis] - a[axis]) * (b[other] - a[other])) / (c[other] - a[other])
        const d = dir * (crossing - edge)
        if (d >= 0) dist = Math.min(dist, d)
      })
      if (!Number.isFinite(dist) || dist < 0.0005) continue
      const point = { x: b.x, z: b.z, [axis]: edge }
      const end = dir * dist + edge
      if (
        axis === 'x' ? X(end) < 49 || X(end) > 307 : Z(end) < 44 || Z(end) > 206
      )
        continue
      notes.push({
        ...point,
        dx: axis === 'x' ? dir * dist : 0,
        dz: axis === 'z' ? dir * dist : 0,
        title: name + ' pay   ' + metres(dist),
        detail: b.key + '   ·   orta eksenden iç sınıra',
      })
    }
    function label(title, list) {
      const anchor = list[Math.floor(list.length / 2)],
        tiers = list.map((a) => a.items?.length || 1)
      const lo = Math.min(...tiers),
        hi = Math.max(...tiers)
      notes.push({
        ...anchor,
        title,
        detail: anchor.items
          ? list.length +
            ' taban   ·   ' +
            (lo === hi ? lo : lo + '–' + hi) +
            ' kat   ·   ' +
            tiers.reduce((a, b) => a + b, 0) +
            ' konteyner'
          : anchor.key +
            '   ·   ' +
            anchor.tier +
            '. kat   ·   ' +
            list.length +
            ' konteyner',
      })
    }
    for (const [name, list] of tags) label(name, list)
    for (const r of m.equipment.filter((a) => a.type === 'road')) {
      const p = corners(r).map(at)
      if (
        p.every(([x]) => x < 49) ||
        p.every(([x]) => x > 307) ||
        p.every(([, z]) => z < 44) ||
        p.every(([, z]) => z > 206)
      )
        continue
      roads.push(r)
      if (X(r.x) >= 49 && X(r.x) <= 307 && Z(r.z) >= 44 && Z(r.z) <= 206)
        notes.push({
          ...r,
          title: r.key + '   Yol genişliği   ' + metres(r.d),
          detail: 'Uzunluk   ' + metres(r.w),
        })
    }
    notes.push(...[...gaps.values()].slice(0, Math.max(4, 10 - notes.length)))
    for (const list of groups.values())
      if (notes.length < 12) label('İstif   /   ' + list[0].key, list)
    notes.sort((a, b) => a.z - b.z)
    for (let page = 0; page < Math.max(1, notes.length); page += 12) {
      header(
        'M-' +
          tile.ref.slice(2) +
          (notes.length > 12 ? '-' + pad(1 + page / 12) : ''),
        'İstif ve aralık ölçüleri',
        scale,
        tile.ref +
          '   /   Dış ölçüler bu paftadaki taban izdüşümleridir. Turuncu ölçüler net boşluğu gösterir. Her aralık için K cetveline, özel adlar için etiket cetveline bakın.',
      )
      doc.saveGraphicsState().rect(49, 44, 258, 162, null).clip().discardPath()
      ground?.(at, 0.38)
      for (const r of roads) poly(corners(r).map(at), '#9aaabb', 0.2, '#e5ebf1')
      poly(m.boundaries[1].p.map(at), blue, 0.32)
      for (const b of boxes) {
        const x = X(b.x),
          z = Z(b.z),
          w = f * b.w,
          d = f * b.d
        rect(x - w / 2, z - d / 2, w, d, pale(b.color, 0.54), ink, 0.18)
        if (Math.min(w, d) > 3.4)
          text(b.key, x, z + 0.85, 7, ink, true, 'center', w - 1)
      }
      doc.restoreGraphicsState()
      if (ground) {
        text('Google Maps   /   Boş saha referansı', 51, 48, 7, ink)
      }
      function chain(intervals, vertical) {
        const pos = vertical ? Z : X
        const min = intervals[0][0],
          max = intervals.at(-1)[1]
        const axis = vertical ? X(left) - 6 : Z(bottom) + 6,
          sign = vertical ? -1 : 1
        const draw = (a, y, b, t, ...style) =>
          vertical ? line(y, a, t, b, ...style) : line(a, y, b, t, ...style)
        function segment(start, end, outer, gap) {
          const a = pos(start),
            b = pos(end),
            mid = (a + b) / 2,
            h = axis + (outer ? sign * 22 : 0),
            color = gap ? orange : outer ? blue : ink
          draw(a, h, b, h, color, 0.22)
          for (const p of [a, b]) {
            draw(p, axis - sign * 5, p, h + sign * 1.4, '#93a7bc', 0.13)
            draw(p - 0.8, h + 0.8, p + 0.8, h - 0.8, color, 0.28)
          }
          const short = b - a < 13 && !outer && intervals.length > 1
          if (short && !gap) return
          const label = metres(end - start)
          if (vertical) {
            const x = h - (outer ? 1 : short ? 5 : 1)
            if (short) draw(mid, h, mid, x + 1, color)
            if (short) text(label, x, mid + 0.9, 7, color, true, 'right', 12)
            else
              doc
                .setFont('Inter', 'bold')
                .setFontSize(7.5)
                .setTextColor(color)
                .text(label, x, mid + doc.getTextWidth(label) / 2, {
                  angle: 90,
                })
          } else {
            const y = h + (short ? 10 : 4)
            if (short) draw(mid, h, mid, y - 3, color)
            text(
              label,
              mid,
              y,
              8,
              color,
              true,
              'center',
              short ? 12 : b - a - 1,
            )
          }
        }
        let prev = -Infinity
        intervals.forEach(([a, b], i) => {
          if (i && pos(a) - prev > 13) {
            segment(intervals[i - 1][1], a, false, true)
            prev = pos(a)
          }
          segment(a, b, false, false)
        })
        if (intervals.length > 1) segment(min, max, true, false)
      }
      chain(xs, false)
      chain(zs, true)
      text('ÖLÇÜLER VE ETİKETLER', 319, 42, 9, blue, true)
      const subset = notes.slice(page, page + 12)
      const markers = []
      subset.forEach((o, i) => {
        const y = 47 + i * 15.7,
          x = X(o.x),
          z = Z(o.z),
          gap = o.dx !== undefined,
          color = gap ? orange : ink
        const u = gap ? X(o.x + o.dx) : x,
          v = gap ? Z(o.z + o.dz) : z
        if (gap) {
          line(x, z, u, v, color, 0.45)
          for (const [a, b] of [
            [x, z],
            [u, v],
          ])
            line(
              a - (o.dx ? 0 : 1),
              b - (o.dx ? 1 : 0),
              a + (o.dx ? 0 : 1),
              b + (o.dx ? 1 : 0),
              color,
              0.35,
            )
        }
        const mx = (x + u) / 2,
          mz = (z + v) / 2 - (o.items || o.tier ? f * o.d * 0.44 : 0)
        if (subset.length > 5) {
          let a = mx,
            b = mz
          for (
            let j = 1;
            j < 100 &&
            (markers.some(([u, v]) => Math.hypot(a - u, b - v) < 6) ||
              (j < 90 &&
                (a < 50 ||
                  a > 305 ||
                  b < 45 ||
                  b > 203 ||
                  boxes.some(
                    (box) =>
                      Math.abs(X(box.x) - a) < 6.5 &&
                      Math.abs(Z(box.z) - b) < 3.8,
                  ))));
            j++
          ) {
            a = mx + Math.cos(j * 2.4) * Math.sqrt(j) * 3
            b = mz + Math.sin(j * 2.4) * Math.sqrt(j) * 3
          }
          markers.push([a, b])
          line(mx, mz, a, b, color, 0.25)
          doc.setFillColor(color).circle(mx, mz, 0.48, 'F')
          doc
            .setDrawColor(white)
            .setLineWidth(0.25)
            .setFillColor(color)
            .circle(a, b, 2.4, 'FD')
          text(i + 1, a, b + 0.85, 7, white, true, 'center')
        } else {
          line(mx, mz, 317, y + 6, white, 0.62)
          line(mx, mz, 317, y + 6, color, 0.18)
          doc.setFillColor(color).circle(mx, mz, 0.66, 'F')
        }
        rect(317, y, 89, 13, gap ? '#fff1e6' : '#edf3fb')
        rect(317, y, 1, 13, color)
        text(
          (subset.length > 5 ? pad(i + 1) + '    ' : '') + o.title,
          321,
          y + 5.3,
          10,
          color,
          true,
          'left',
          82,
        )
        text(o.detail, 321, y + 10, 8, ink, false, 'left', 82)
      })
      footer(scale, 'ÖLÇÜ DETAYI   /   ' + tile.ref, [
        boxes.length +
          ' taban   ·   ' +
          boxes.reduce((s, b) => s + b.items.length, 0) +
          ' konteyner',
        'X açıklığı   ' +
          metres(right - left) +
          '    /    Z açıklığı   ' +
          metres(bottom - top),
        'Eşit aralıklar örnek bir çiftte işaretlenir.',
        'Aynı etiketli nesneler birlikte sayılır.',
      ])
    }
  }
}
