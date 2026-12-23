import { survey } from './survey.js'
export const outline = survey()
export const striped = [
  [4, 4],
  [115, 0],
  [147, 1],
  [331, 138],
  [325, 179],
  [319, 190],
  [165, 169],
  [119, 167],
  [120, 52],
  [4, 51],
]
// Approximate visible lamp posts. Only their physical footprints are excluded.
export const poles = [
  [32, 18],
  [79, 25],
  [23, 38],
  [141, 41],
  [147, 87],
  [170, 127],
  [226, 88],
  [266, 140],
  [284, 192],
]
// Positions are stored in site coordinates, so a scale change keeps each
// lamp aligned with the yard. Height and the stable ID are independent.
export const defaultPosts = [
  ...poles.map(([x, z], i) => [x, z, 10, i + 1]),
  ...Array.from({ length: 12 }, (_, i) => [6 + i * 12, -4, 8, i + 10]),
]
// Existing 4-tuples are lamps. Rectangular equipment adds type, width and
// depth in metres. Only the centre follows the survey calibration.
export function footprint([x, z, , , type, w, d, angle], k) {
  return {
    x: x * k,
    z: z * k,
    w: type ? w : 0.64 * k,
    d: type ? d : 0.64 * k,
    angle: angle ?? 0,
  }
}
export function intersects(a, b) {
  // Compare oriented footprints in the second object's local axes.
  if (b.angle) {
    const c = Math.cos(b.angle),
      s = Math.sin(b.angle),
      x = a.x - b.x,
      z = a.z - b.z
    return intersects(
      {
        x: c * x + s * z,
        z: c * z - s * x,
        w: a.w,
        d: a.d,
        angle: (a.angle || 0) - b.angle,
      },
      { x: 0, z: 0, w: b.w, d: b.d },
    )
  }
  if (a.angle) {
    const c = Math.cos(a.angle),
      s = Math.sin(a.angle),
      C = Math.abs(c),
      S = Math.abs(s)
    const x = b.x - a.x,
      z = b.z - a.z
    return (
      Math.abs(x) * 2 < b.w + C * a.w + S * a.d &&
      Math.abs(z) * 2 < b.d + S * a.w + C * a.d &&
      Math.abs(x * c + z * s) * 2 < a.w + C * b.w + S * b.d &&
      Math.abs(z * c - x * s) * 2 < a.d + S * b.w + C * b.d
    )
  }
  return (
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1e-7 &&
    Math.abs(a.z - b.z) < (a.d + b.d) / 2 - 1e-7
  )
}
export function poleIssue(item, posts, boxes, k) {
  const [x, z, h, id, type, w, d] = item
  if (type === 'fence') {
    if (
      item.length !== 8 ||
      !Number.isSafeInteger(id) ||
      id < 1 ||
      !item.every((v, i) => i === 4 || Number.isFinite(v)) ||
      h < 0.3 ||
      h > 10 ||
      w < 0.2 ||
      w > 600 ||
      d !== 0.1
    )
      return 'Çit en az 20 cm uzunlukta, 0,3–10 m yüksekliğinde olmalı'
    const rect = footprint(item, k)
    const a = item[7],
      dx = (Math.cos(a) * w) / (2 * k),
      dz = (Math.sin(a) * w) / (2 * k)
    const start = [x - dx, z - dz],
      end = [x + dx, z + dz]
    const inYard = ([u, v]) =>
      inside(u, v, outline) ||
      outline.some((p, i) => {
        const q = outline[(i + 1) % outline.length]
        return (
          Math.abs(cross(p, q, [u, v])) < 1e-6 &&
          (u - p[0]) * (u - q[0]) + (v - p[1]) * (v - q[1]) <= 1e-6
        )
      })
    if (
      !inYard(start) ||
      !inYard(end) ||
      !inYard([x, z]) ||
      outline.some((p, i) => {
        const q = outline[(i + 1) % outline.length]
        return (
          Math.min(Math.abs(cross(p, q, start)), Math.abs(cross(p, q, end))) >
            1e-6 && crosses(start, end, p, q)
        )
      })
    )
      return 'Çit saha sınırını aşıyor'
    if (
      boxes.some((b) => intersects(rect, b)) ||
      posts.some(
        (p) =>
          !['road', 'fence'].includes(p[4]) &&
          intersects(rect, footprint(p, k)),
      )
    )
      return 'Çit üzerinde engel var'
    return ''
  }
  if (type === 'road') {
    if (
      item.length !== 8 ||
      h !== 0.12 ||
      !Number.isFinite(item[7]) ||
      ![w, d].every(Number.isFinite) ||
      d < 0.5 ||
      d > 50 ||
      w < 0.5 ||
      w > 600
    )
      return 'Yol en az 0,5 m uzunlukta, 0,5–50 m genişlikte olmalı'
  } else if (type === 'bridge') {
    if (
      item.length !== 8 ||
      !Number.isFinite(item[7]) ||
      ![w, d, h].every((n) => Number.isFinite(n) && n >= 0.05 && n <= 50)
    )
      return 'Kantar ölçülerini ve açıyı kontrol edin'
  } else if (type === 'building') {
    const floors = item[8]
    if (
      item.length !== 9 ||
      !Number.isInteger(floors) ||
      floors < 1 ||
      floors > 100
    )
      return 'Kat sayısı 1–100 arasında tam sayı olmalı'
    if (
      !Number.isFinite(item[7]) ||
      !Number.isFinite(h) ||
      ![w, d, h / floors].every(
        (n) => Number.isFinite(n) && n >= 0.05 - 1e-9 && n <= 50,
      )
    )
      return 'Bina ölçülerini ve kat yüksekliğini kontrol edin'
  } else if (item.length === 7 || item.length === 8) {
    if (item.length === 8 && !Number.isFinite(item[7])) return 'Geçersiz açı'
    if (
      !['small', 'large', 'office'].includes(type) ||
      ![w, d, h].every((n) => Number.isFinite(n) && n >= 0.05 && n <= 50)
    )
      return 'Ölçüler 0,05–50 m arasında olmalı'
  } else if (item.length !== 4 || ![8, 10].includes(h)) return 'Geçersiz direk'
  if (![x, z].every(Number.isFinite) || !Number.isSafeInteger(id) || id < 1)
    return 'Geçersiz nesne'
  const edge = !type && x >= 1 && x <= 150 && z >= -7 && z <= 0
  const rect = footprint(item, k)
  if (type === 'road') {
    const c = Math.cos(rect.angle),
      s = Math.sin(rect.angle)
    for (let i = 0; i <= Math.ceil(w); i++) {
      const along = ((i / Math.ceil(w) - 0.5) * w) / k
      for (const side of [-d / 2 / k, 0, d / 2 / k])
        if (
          !inside(x + c * along - s * side, z + s * along + c * side, outline)
        )
          return 'Yol saha sınırını aşıyor'
    }
    if (boxes.some((b) => intersects(rect, b))) return 'Yol üzerinde engel var'
    return ''
  }
  const a = rect.w / (2 * k),
    b = rect.d / (2 * k)
  if (type) {
    const c = Math.cos(rect.angle),
      s = Math.sin(rect.angle)
    for (const i of [-a, a])
      for (const j of [-b, b])
        if (!inside(x + i * c - j * s, z + i * s + j * c, outline))
          return 'Saha sınırı dışında'
    if (
      outline.some(([u, v]) =>
        intersects(rect, { x: u * k, z: v * k, w: 0, d: 0 }),
      )
    )
      return 'Saha sınırı dışında'
    if (
      intersects(rect, { x: 116 * k, z: 110 * k, w: 3 * k, d: 94 * k }) ||
      intersects(rect, { x: 29 * k, z: 1.3 * k, w: 49 * k, d: 2 * k })
    )
      return 'Yaya yolu'
  } else {
    if (
      !edge &&
      (![-a, a].every((dx) =>
        [-b, b].every((dz) => inside(x + dx, z + dz, outline)),
      ) ||
        outline.some(([u, v]) => Math.abs(x - u) < a && Math.abs(z - v) < b))
    )
      return 'Saha sınırı dışında'
    if (
      (Math.abs(x - 116) < 1.5 + a && Math.abs(z - 110) < 47 + b) ||
      (Math.abs(x - 29) < 24.5 + a && Math.abs(z - 1.3) < 1 + b)
    )
      return 'Yaya yolu'
  }
  if (
    posts.some(
      (p) =>
        p[4] !== 'road' &&
        (!type && !p[4]
          ? Math.abs(x - p[0]) < 2.6 && Math.abs(z - p[1]) < 1
          : intersects(rect, footprint(p, k))),
    )
  )
    return 'Başka bir nesneyle çakışıyor'
  if (boxes.some((box) => intersects(rect, box))) return 'Konteynerle çakışıyor'
  return ''
}
export function validPosts(list, k) {
  if (
    !Array.isArray(list) ||
    new Set(list.map((a) => a?.[3])).size !== list.length
  )
    return false
  return list.every(
    (a, i) => Array.isArray(a) && !poleIssue(a, list.slice(0, i), [], k),
  )
}
export const colors = [
  '#2864ec',
  '#fa783e',
  '#16aaa3',
  '#f5bb39',
  '#ee5161',
  '#536582',
]
let activeBounds = striped
export function useBounds(bounds) {
  activeBounds = bounds
}
const scales = new WeakMap()
export function yard(k, points = activeBounds) {
  const scaled = points.map((p) => p.map((n) => n * k))
  scales.set(scaled, k)
  return scaled
}
function cross([x, z], [u, v], [a, b]) {
  return (u - x) * (b - z) - (v - z) * (a - x)
}
function crosses(a, b, c, d) {
  return (
    cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0
  )
}
export function validBounds(points, reference = striped) {
  if (
    !Array.isArray(points) ||
    points.length < 3 ||
    !points.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every(Number.isFinite) &&
        (inside(p[0], p[1], outline) ||
          // Some surveyed stage edges extend slightly beyond the main outline.
          // Splitting an existing edge must not depend on its vertex indices.
          reference.some((a, i) => {
            const b = reference[(i + 1) % reference.length]
            return (
              Math.abs(cross(a, b, p)) < 1e-6 &&
              (p[0] - a[0]) * (p[0] - b[0]) + (p[1] - a[1]) * (p[1] - b[1]) <= 0
            )
          })),
    )
  )
    return false
  if (!points.some((p) => Math.abs(cross(points[0], points[1], p)) > 1e-6))
    return false
  return points.every((a, i) => {
    const b = points[(i + 1) % points.length]
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5) return false
    if (
      reference === striped &&
      outline.some((p, j) =>
        crosses(a, b, p, outline[(j + 1) % outline.length]),
      )
    )
      return false
    return points.every((p, j) => {
      if (
        p !== a &&
        p !== b &&
        Math.abs(cross(a, b, p)) < 1e-6 &&
        (p[0] - a[0]) * (p[0] - b[0]) + (p[1] - a[1]) * (p[1] - b[1]) <= 0
      )
        return false
      return !crosses(a, b, p, points[(j + 1) % points.length])
    })
  })
}
export function area(k) {
  const p = outline.map((q) => q.map((n) => n * k))
  return Math.abs(
    p.reduce(
      (s, [x, y], i) =>
        s + x * p[(i + 1) % p.length][1] - y * p[(i + 1) % p.length][0],
      0,
    ) / 2,
  )
}
function inside(x, z, p) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [u, v] = p[j]
    if (b > z != v > z && x < a + ((u - a) * (z - b)) / (v - b)) c = !c
  }
  return c
}
export function fits({ x, z, w, d }, p, posts = poles) {
  const a = x - w / 2,
    b = x + w / 2,
    c = z - d / 2,
    e = z + d / 2
  const k = scales.get(p) ?? 1
  return (
    !posts.some((item) => intersects({ x, z, w, d }, footprint(item, k))) &&
    [a, b].every((X) => [c, e].every((Z) => inside(X, Z, p))) &&
    !p.some(([X, Z]) => X > a && X < b && Z > c && Z < e) &&
    !p.some((u, i) => {
      const v = p[(i + 1) % p.length]
      if (
        (u[0] <= a && v[0] <= a) ||
        (u[0] >= b && v[0] >= b) ||
        (u[1] <= c && v[1] <= c) ||
        (u[1] >= e && v[1] >= e)
      )
        return false
      return (
        crosses(u, v, [a, c], [a, e]) ||
        crosses(u, v, [b, c], [b, e]) ||
        crosses(u, v, [a, c], [b, c]) ||
        crosses(u, v, [a, e], [b, e])
      )
    })
  )
}
const same = (a, b) =>
  ['x', 'z', 'w', 'd'].every((key) => Math.abs(a[key] - b[key]) < 1e-6)
export const above = (a, B) =>
  B.find((b) => same(a, b) && Math.abs(b.y - a.y - a.h) < 1e-6)
export function slots(t, B, g, k, anchor, posts) {
  const p = yard(k),
    list = [],
    seen = new Set()
  function add(x, z, y = 0) {
    const key = [x, z, y].map((v) => v.toFixed(5)).join()
    if (seen.has(key)) return
    seen.add(key)
    const q = { ...t, x, z, y }
    if (
      !y &&
      (!fits(q, p, posts) ||
        B.some(
          (b) =>
            !b.y &&
            Math.abs(x - b.x) < (t.w + b.w) / 2 + g - 1e-6 &&
            Math.abs(z - b.z) < (t.d + b.d) / 2 + g - 1e-6,
        ))
    )
      return
    list.push(q)
  }
  for (const b of B) {
    if (t.w === b.w && t.d === b.d && !above(b, B)) add(b.x, b.z, b.y + b.h)
    if (!b.y) {
      for (const s of [-1, 1]) {
        add(b.x + s * ((t.w + b.w) / 2 + g), b.z)
        add(b.x, b.z + s * ((t.d + b.d) / 2 + g))
      }
    }
  }
  gridCells(t, g, k, anchor, p, add)
  return list
}
export function gridCells(t, g, k, anchor, p, add) {
  const dx = t.w + g,
    dz = t.d + g
  if (!(dx >= 1 && dz >= 1)) return
  const xs = p.map((a) => a[0]),
    zs = p.map((a) => a[1])
  const xmin = Math.min(...xs),
    zmin = Math.min(...zs),
    xmax = Math.max(...xs),
    zmax = Math.max(...zs)
  const X = anchor?.x ?? t.w / 2 + 4 * k + 0.05,
    Z = anchor?.z ?? t.d / 2 + 4 * k + 0.05
  for (let x = X + Math.ceil((xmin - X) / dx) * dx; x < xmax; x += dx)
    for (let z = Z + Math.ceil((zmin - Z) / dz) * dz; z < zmax; z += dz)
      add(x, z)
}
export function demo() {
  const B = []
  for (const [X, Z, n, m, c, r] of [
    [13, 9, 4, 7, 0],
    [75, 12, 3, 6, 1],
    [128, 13, 3, 8, 2],
    [130, 58, 4, 8, 0],
    [196, 65, 2, 6, 3],
    [129, 101, 3, 7, 1],
    [186, 109, 4, 8, 2],
    [249, 125, 3, 6, 0],
    [143, 143, 4, 4, 5],
  ]) {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        if (j === m - 1 && i % 2) continue
        let b = {
          lot: 'demo-' + X + '-' + Z,
          x: X + i * 13,
          z: Z + j * 3.15,
          w: 12.192,
          d: 2.438,
          h: 2.591,
          y: 0,
          color: colors[(c + (i === 1 && j < 3 ? 1 : 0)) % 6],
          id: B.length + 1,
        }
        if (!fits(b, striped)) continue
        B.push(b)
        if ((i + j) % 4 && j < m - 2) B.push({ ...b, y: b.h, id: B.length + 1 })
      }
  }
  return B
}
