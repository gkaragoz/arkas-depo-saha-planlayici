import clipping from 'polygon-clipping'
const { difference, intersection } = clipping
import { metrics } from './survey.js'
import { footprint, outline } from './layout.js'
import { corners } from './pdf-model.js'

export const dist = ([x, y], [a, b]) => Math.hypot(x - a, y - b)
export const net = (rings, k = 1) =>
  rings.reduce((s, p, i) => s + (i ? -1 : 1) * Math.abs(metrics(p)[0]), 0) *
  k *
  k
export const perimeter = (rings, k = 1) =>
  rings.reduce((s, p) => s + metrics(p)[1], 0) * k
export function inside([x, y], rings) {
  let hit = false
  for (const p of rings)
    for (let i = 0; i < p.length; i++) {
      const [a, b] = p[i],
        [c, d] = p[(i + 1) % p.length]
      if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) hit = !hit
    }
  return hit
}
export function closest([x, y], [a, b], [c, d]) {
  const u = c - a,
    v = d - b,
    t = Math.max(
      0,
      Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1)),
    )
  return [a + u * t, b + v * t]
}
function cross(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
export function validShape(rings) {
  if (!Array.isArray(rings) || !rings.length) return false
  const edges = []
  for (const p of rings) {
    if (
      !Array.isArray(p) ||
      p.length < 3 ||
      !p.every(
        (a) =>
          Array.isArray(a) &&
          a.length === 2 &&
          a.every((n) => Number.isFinite(n) && Math.abs(n) < 1e4),
      ) ||
      Math.abs(metrics(p)[0]) < 0.001
    )
      return false
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length]
      if (dist(a, b) < 0.001) return false
      for (const [c, d] of edges) {
        if (a === d || b === c) continue
        if (
          cross(a, b, c) * cross(a, b, d) < 0 &&
          cross(c, d, a) * cross(c, d, b) < 0
        )
          return false
        if (
          dist(c, closest(c, a, b)) < 1e-7 ||
          dist(d, closest(d, a, b)) < 1e-7 ||
          dist(a, closest(a, c, d)) < 1e-7 ||
          dist(b, closest(b, c, d)) < 1e-7
        )
          return false
      }
      edges.push([a, b])
    }
  }
  return rings
    .slice(1)
    .every(
      (p, i) =>
        inside(p[0], [rings[0]]) &&
        !rings.slice(1).some((q, j) => i !== j && inside(p[0], [q])),
    )
}
export function validAreas(list) {
  return (
    Array.isArray(list) &&
    list.every(
      (a) =>
        Number.isSafeInteger(a?.id) &&
        a.id > 0 &&
        (a.label === undefined ||
          (typeof a.label === 'string' && a.label.length <= 70)) &&
        validShape(a.rings) &&
        (a.target == null || (Number.isFinite(a.target) && a.target > 0)),
    ) &&
    new Set(list.map((a) => a.id)).size === list.length
  )
}
const unclose = (poly) =>
  poly.map((p) => (dist(p[0], p.at(-1)) < 1e-8 ? p.slice(0, -1) : p))
export function obstacles({ B, k, posts }) {
  const obstacle = (b) => [
    corners(b).map((p) => p.map((n) => Math.round((n / k) * 1e8) / 1e8)),
  ]
  const occupied = [
    ...B.filter((b) => !b.y).map(obstacle),
    ...posts.map((p) => obstacle(footprint(p, k))),
  ]
  // Permanent pedestrian strips match the PDF plan.
  for (const [x, z, w, d, angle] of [
    [29, 1.28, 44, 1.94, 0],
    [116, 110, 87, 1.94, Math.PI / 2],
  ])
    occupied.push([corners({ x, z, w, d, angle })])
  return occupied
}
export function breakdown(rings, k, occupied) {
  const gross = net([rings[0]], k)
  const [l, t, r, b] = extents(rings[0])
  const near = occupied.filter(
    ([p]) =>
      p.some(([x]) => x >= l) &&
      p.some(([x]) => x <= r) &&
      p.some(([, y]) => y >= t) &&
      p.some(([, y]) => y <= b),
  )
  const usable = near.length
    ? difference(rings, ...near).reduce((s, p) => s + net(p, k), 0)
    : net(rings, k)
  return { gross, excluded: Math.max(0, gross - usable), usable }
}
export function freeSpace(state, exclude) {
  const { bounds, areas = [] } = state
  const occupied = [
    ...areas.filter((a) => a.id !== exclude).map((a) => a.rings),
    ...obstacles(state),
  ]
  return difference(intersection([bounds], [outline]), ...occupied)
    .map(unclose)
    .sort((a, b) => net(b) - net(a))
}
function extents(p) {
  const x = p.map((a) => a[0]),
    y = p.map((a) => a[1])
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]
}
// Pick a well-inside point, including on concave shapes and around holes.
export function anchor(rings) {
  const [l, t, r, b] = extents(rings[0]),
    mid = [(l + r) / 2, (t + b) / 2]
  if (rings.length === 1 && rings[0].length === 4 && inside(mid, rings))
    return mid
  let best = -1,
    point
  const edges = rings.flatMap((p) =>
    p.map((a, i) => [a, p[(i + 1) % p.length]]),
  )
  for (let i = 0; i < 31; i++) {
    const y = t + ((b - t) * (i + 0.5)) / 31
    const cuts = edges
      .filter(([[, a], [, b]]) => a > y !== b > y)
      .map(([[x, a], [u, b]]) => x + ((u - x) * (y - a)) / (b - a))
      .sort((a, b) => a - b)
    for (let j = 1; j < cuts.length; j += 2) {
      const w = cuts[j] - cuts[j - 1]
      if (w / 2 <= best) continue
      for (const fraction of [0.5, 0.25, 0.75]) {
        const q = [cuts[j - 1] + w * fraction, y]
        let score = Infinity
        for (const [a, c] of edges) {
          score = Math.min(score, dist(q, closest(q, a, c)))
          if (score <= best) break
        }
        if (score > best) {
          point = q
          best = score
        }
      }
    }
  }
  return point || mid
}
export function fitsFree(rings, free) {
  const poly = free.find((p) => inside(anchor(rings), p))
  return (
    !!poly && difference(rings, poly).reduce((s, p) => s + net(p), 0) < 1e-6
  )
}
export function translate(rings, dx, dy) {
  return rings.map((p) => p.map(([x, y]) => [x + dx, y + dy]))
}
const square = ([x, y], r) => [
  [
    [x - r, y - r],
    [x + r, y - r],
    [x + r, y + r],
    [x - r, y + r],
  ],
]
// Grow a square around the grip. Keep only the connected space under it.
// When growth joins another pocket, trim to the requested area along one axis.
export function allocate(free, target, point) {
  const poly = point
    ? free.find((p) => inside(point, p))
    : free.find((p) => net(p) >= target - 1e-7)
  if (!poly || net(poly) < target - 1e-7 || target <= 0) return null
  const center = point || anchor(poly)
  const initial = Math.sqrt(target) / 2
  const candidate = square(center, initial)
  if (!difference(candidate, poly).length) return candidate
  const [l, t, r, b] = extents(poly[0])
  let low = initial,
    high = Math.max(r - l, b - t),
    best = poly
  for (let i = 0; i < 32; i++) {
    const size = (low + high) / 2
    const match = intersection(poly, square(center, size)).find((p) =>
      inside(center, p),
    )
    if (!match) {
      low = size
      continue
    }
    const a = net(match)
    if (a >= target) {
      high = size
      best = unclose(match)
    } else low = size
    if (Math.abs(a - target) < 0.0001) {
      best = unclose(match)
      break
    }
  }
  if (Math.abs(net(best) - target) > 0.001) {
    // A bridge between two pockets can make connected area discontinuous.
    // Cut a strip from the far side, retaining the component with the grip.
    for (const axis of [0, 1]) {
      for (const side of [1, -1]) {
        let a = 0,
          b = high
        for (let j = 0; j < 26; j++) {
          const size = (a + b) / 2,
            q = square(center, high + 1)
          for (const v of q[0])
            if ((v[axis] - center[axis]) * side > 0)
              v[axis] = center[axis] + side * size
          const match = intersection(best, q).find((p) => inside(center, p))
          if (!match || net(match) < target) a = size
          else b = size
          if (match && Math.abs(net(match) - target) < 0.001)
            return unclose(match)
        }
      }
    }
    return null
  }
  return best
}
