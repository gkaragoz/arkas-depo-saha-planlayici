import { cargoLabels } from './scene-labels.js'
const kinds = {
  small: 'Küçük pano',
  large: 'Büyük pano',
  building: 'Bina',
  office: 'Ofis',
  bridge: 'Kantar',
  fence: 'Tel çit',
  road: 'Yol',
}
export function cueList(data) {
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
      postId: id,
      text: text.trim(),
      type: type || 'lamp',
      angle,
      kind: (kinds[type] || 'Direk') + ' #' + id,
      x: x * k,
      z: z * k,
      y: h + 0.3,
      w: w * c + d * s,
      d: w * s + d * c,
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
