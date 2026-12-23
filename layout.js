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
export function poleIssue([x, z, h, id], posts, boxes, k) {
  if (
    ![x, z].every(Number.isFinite) ||
    ![8, 10].includes(h) ||
    !Number.isSafeInteger(id) ||
    id < 1
  )
    return 'Geçersiz direk'
  const edge = x >= 1 && x <= 150 && z >= -7 && z <= 0
  if (
    !edge &&
    ![-0.32, 0.32].every((dx) =>
      [-0.32, 0.32].every((dz) => inside(x + dx, z + dz, outline)),
    )
  )
    return 'Saha sınırı dışında'
  if (
    (Math.abs(x - 116) < 1.82 && Math.abs(z - 110) < 47.32) ||
    (Math.abs(x - 29) < 24.82 && Math.abs(z - 1.3) < 1.32)
  )
    return 'Yaya yolu'
  if (Math.abs(x - 374) < 7.32 && Math.abs(z - 178) < 7.82)
    return 'Giriş binası'
  if (posts.some(([u, v]) => Math.abs(x - u) < 2.6 && Math.abs(z - v) < 1))
    return 'Başka bir direkle çakışıyor'
  if (
    boxes.some(
      (b) =>
        Math.abs(x * k - b.x) < b.w / 2 + 0.32 * k &&
        Math.abs(z * k - b.z) < b.d / 2 + 0.32 * k,
    )
  )
    return 'Konteynerle çakışıyor'
  return ''
}
export function validPosts(list, k) {
  if (
    !Array.isArray(list) ||
    new Set(list.map((a) => a?.[3])).size !== list.length
  )
    return false
  return list.every(
    (a, i) =>
      Array.isArray(a) &&
      a.length === 4 &&
      !poleIssue(a, list.slice(0, i), [], k),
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
export const yard = (k) => striped.map((p) => p.map((n) => n * k))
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
  const k = p[0][0] / 4
  return (
    !posts.some(
      ([X, Z]) =>
        Math.abs(x - X * k) < w / 2 + 0.32 * k &&
        Math.abs(z - Z * k) < d / 2 + 0.32 * k,
    ) &&
    [a, b].every((X) => [c, e].every((Z) => inside(X, Z, p))) &&
    !p.some(([X, Z]) => X > a && X < b && Z > c && Z < e)
  )
}
const same = (a, b) =>
  ['x', 'z', 'w', 'd'].every((key) => Math.abs(a[key] - b[key]) < 1e-6)
export const above = (a, B) =>
  B.find((b) => same(a, b) && Math.abs(b.y - a.y - a.h) < 1e-6)
export function slots(t, B, g, k, anchor, posts) {
  const p = yard(k),
    list = [],
    seen = new Set(),
    dx = t.w + g,
    dz = t.d + g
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
  let X = anchor?.x ?? t.w / 2 + 4 * k + 0.05,
    Z = anchor?.z ?? t.d / 2 + 4 * k + 0.05
  for (let x = X % dx; x < 332 * k; x += dx)
    for (let z = Z % dz; z < 193 * k; z += dz) add(x, z)
  return list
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
