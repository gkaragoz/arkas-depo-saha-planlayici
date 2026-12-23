import { fits, poles, yard, above, footprint, intersects } from './layout.js'
import { overlap } from './group.js'

// The preview and the final click must use the same collision checks.
export function placement({
  posts = poles,
  point,
  shape,
  boxes,
  targets,
  support,
  snap,
  gap,
  k,
}) {
  if (
    !point ||
    !shape ||
    ![shape.w, shape.h, shape.d].every((n) => n >= 1 && n <= 50)
  )
    return { reason: 'Ölçüleri kontrol edin' }
  const q = {
    ...shape,
    x: Math.round(point.x * 1000) / 1000,
    z: Math.round(point.z * 1000) / 1000,
    y: 0,
  }
  if (!Number.isFinite(gap) || gap < 0 || gap > 50)
    return { reason: 'Boşluk 0–50 m olmalı', q }
  if (support) {
    const top = targets.find(
      (a) => a.x === support.x && a.z === support.z && a.y > 0,
    )
    if (top)
      return { q: top, ok: true, label: 'Üste yerleştir · #' + support.id }
    return { q, reason: 'İstif için taban ölçüleri ve yön aynı olmalı' }
  }
  if (snap) {
    // Only bridge the small spaces between neighbouring highlighted slots.
    let best,
      dist = Infinity
    const tolerance = Math.max(0.35, Math.min(1.25, gap / 2 + 0.02))
    for (const b of targets) {
      if (b.y) continue
      const dx = Math.abs(q.x - b.x),
        dz = Math.abs(q.z - b.z)
      if (dx > b.w / 2 + tolerance || dz > b.d / 2 + tolerance) continue
      const score = (dx / b.w) ** 2 + (dz / b.d) ** 2
      if (score < dist) {
        dist = score
        best = b
      }
    }
    if (best) return { q: best, ok: true, label: 'Hizalı' }
  }
  const obstacle = posts.find((item) => intersects(q, footprint(item, k)))
  if (obstacle)
    return {
      q,
      reason:
        {
          fence: 'Tel çit',
          building: 'Bina',
          office: 'Konteyner ofis',
          bridge: 'Kantar',
          road: 'Yol',
          small: 'Elektrik panosu',
          large: 'Elektrik panosu',
        }[obstacle[4]] || 'Aydınlatma direği',
    }
  if (!fits(q, yard(k), posts)) return { q, reason: 'Yerleşim sınırı dışında' }
  const collision = boxes.find((a) => !a.y && overlap(q, a, gap))
  if (collision)
    return {
      q,
      reason: overlap(q, collision)
        ? 'Konteynerle çakışıyor'
        : 'Ara boşluk yetersiz',
    }
  if (snap) return { q, reason: 'Hizalı nokta yok · Alt ile serbest' }
  return { q, ok: true, label: 'Serbest' }
}
export function exposed(b, list) {
  let top = b,
    next
  while ((next = above(top, list))) top = next
  return top
}

// Routes change when the yard changes. Existing stay dates belong to the
// container and survive moves, nudges, additions and deletion of other boxes.
export function preserveStays(list) {
  const scheduled = list.some(
    (b) => Number.isFinite(b.departure) && Number.isFinite(b.arrival),
  )
  const byPosition = new Map()
  const result = list.map(({ path, vehicle, length, dock, ...rest }) => rest)
  for (const b of result.slice().sort((a, b) => a.y - b.y)) {
    const key = b.x + ':' + b.z
    const base = byPosition.get(key)
    if (scheduled) {
      if (
        !Number.isFinite(b.arrival) ||
        !Number.isFinite(b.departure) ||
        b.arrival < 0 ||
        b.departure <= b.arrival ||
        b.departure > 370 ||
        (base && (base.arrival > b.arrival || base.departure < b.departure))
      ) {
        b.arrival = base?.arrival ?? 0
        b.departure = base?.departure ?? 7
        b.days = b.departure - b.arrival
      }
      byPosition.set(key, b)
    }
  }
  return result
}
