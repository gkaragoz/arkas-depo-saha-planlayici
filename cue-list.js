import { cargoLabels } from './scene-labels.js'
import { annotations } from './film-measures.js'

export const segmentKey = (a, b) => 'line:' + a.join(',') + ';' + b.join(',')
const kinds = {
  small: 'Küçük pano',
  large: 'Büyük pano',
  building: 'Bina',
  office: 'Ofis',
  bridge: 'Kantar',
  fence: 'Tel çit',
  road: 'Yol',
}
export function cueList(
  data,
  marks = annotations(data, data.k, data.posts || []),
) {
  const { B, k, posts = [], postLabels = {}, presentation } = data
  const entries = cargoLabels(B, true).map((a) => ({
    ...a,
    kind:
      a.count > 1
        ? a.count + ' istif'
        : a.key.startsWith('stack')
          ? 'İstif'
          : 'Konteyner',
  }))
  for (const [x, z, h, id, type, w = 1, d = 1, angle = 0] of posts) {
    const text = postLabels?.[id]
    if (typeof text !== 'string' || !text.trim()) continue
    const c = Math.abs(Math.cos(angle)),
      s = Math.abs(Math.sin(angle))
    entries.push({
      key: 'post:' + id,
      text: text.trim(),
      kind: (kinds[type] || 'Direk') + ' #' + id,
      x: x * k,
      z: z * k,
      y: h + 0.3,
      w: w * c + d * s,
      d: w * s + d * c,
    })
  }
  marks.areas.forEach((area, i) => {
    const [x, z] = area.center
    const extent = (j, n) =>
      2 * Math.max(...area.rings[0].map((p) => Math.abs(p[j] - n)))
    entries.push({
      key: 'area:' + data.areas[i].id,
      kind: 'Alan',
      text: area.text,
      x,
      z,
      y: 0.3,
      w: extent(0, x),
      d: extent(1, z),
      marks: { areas: [area], lines: [] },
    })
  })
  let index = 0
  for (const p of data.measures || [])
    for (let j = 1; j < p.length; j++) {
      const line = marks.lines[index++],
        { a, b } = line
      entries.push({
        key: segmentKey(p[j - 1], p[j]),
        kind: 'Cetvel',
        text: line.text,
        x: (a[0] + b[0]) / 2,
        z: (a[1] + b[1]) / 2,
        y: 0.3,
        w: Math.abs(a[0] - b[0]),
        d: Math.abs(a[1] - b[1]),
        marks: { areas: [], lines: [line] },
      })
    }
  const order = new Map(),
    seen = new Map()
  if (Array.isArray(presentation?.items))
    presentation.items.forEach((v, i) => {
      if (typeof v?.key === 'string')
        order.set(v.key, { i, seconds: v.seconds })
    })
  for (const entry of entries) {
    const n = seen.get(entry.key) || 0
    seen.set(entry.key, n + 1)
    if (n) entry.key += '#' + n
    const v = order.get(entry.key)
    entry.seconds =
      Number.isFinite(v?.seconds) && v.seconds >= 0.5 && v.seconds <= 120
        ? v.seconds
        : 4
    entry.rank = v?.i ?? Infinity
  }
  return entries.sort((a, b) => a.rank - b.rank)
}
export function settings(rows, show) {
  return { show, items: rows.map(({ key, seconds }) => ({ key, seconds })) }
}
export function timingMap(data) {
  if (!data.presentation?.show) return new Map()
  return new Map(
    cueList(data).map((r, i) => [
      r.key,
      i + 1 + ' · ' + r.seconds.toLocaleString('tr-TR') + ' sn',
    ]),
  )
}
