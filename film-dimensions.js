import { corners } from './pdf-model.js'
const distance = ([x, y], [u, v]) => Math.hypot(x - u, y - v)
export function boundary(b, polygon) {
  let best = Infinity,
    pair
  const box = corners(b)
  function test(p, a, c) {
    const dx = c[0] - a[0],
      dy = c[1] - a[1]
    const t = Math.min(
      1,
      Math.max(
        0,
        ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1),
      ),
    )
    const q = [a[0] + t * dx, a[1] + t * dy]
    if (distance(p, q) < best) {
      best = distance(p, q)
      pair = [p, q]
    }
  }
  for (const [a, p] of [
    [box, polygon],
    [polygon, box],
  ])
    for (const v of a) p.forEach((u, i) => test(v, u, p[(i + 1) % p.length]))
  return pair
}
export function gap(b, a) {
  const coord = (x, y, w, d) => {
    const sign = x < y ? 1 : -1
    if (Math.abs(x - y) > (w + d) / 2)
      return [x + (sign * w) / 2, y - (sign * d) / 2]
    const mid =
      (Math.max(x - w / 2, y - d / 2) + Math.min(x + w / 2, y + d / 2)) / 2
    return [mid, mid]
  }
  const [x, u] = coord(b.x, a.x, b.w, a.w),
    [y, v] = coord(b.z, a.z, b.d, a.d)
  return [
    [x, y],
    [u, v],
  ]
}
export function dimensions({
  f,
  z,
  active,
  reserved,
  pos,
  line,
  rect,
  draw,
  fmt,
}) {
  const occupied = [...reserved],
    navy = '#163553',
    orange = '#ac470c',
    green = '#006856'
  function mark([a, b], name, color, offset = 0) {
    const [x, y] = pos(a),
      [u, v] = pos(b)
    const l = Math.hypot(u - x, v - y)
    const nx = l > 0.1 ? (y - v) / l : 0,
      ny = l > 0.1 ? (u - x) / l : 1
    const ax = x + offset * nx,
      ay = y + offset * ny,
      bx = u + offset * nx,
      by = v + offset * ny
    const mx = (ax + bx) / 2,
      my = (ay + by) / 2
    const s = name + ' ' + fmt(distance(a, b)),
      w = s.length * 8 + 22
    if (mx < 353 || mx > 1277 || my < 12 || my > 706) return false
    let label
    for (const [d, side] of [
      [0, 0],
      [32, 0],
      [-32, 0],
      [0, 1],
      [0, -1],
      [65, 0],
      [-65, 0],
      [45, 1],
      [45, -1],
      [-45, -1],
      [-45, 1],
      [96, 0],
      [-96, 0],
    ]) {
      if (!d && !side && l < w + 16 && offset === 0) continue
      const px = Math.max(
          360 + w / 2,
          Math.min(1270 - w / 2, mx + d * nx + side * (w + 20)),
        ),
        py = Math.max(85, Math.min(640, my + d * ny))
      if (
        !occupied.some(
          ([i, j, h]) =>
            Math.abs(i - px) < (w + h) / 2 + 6 && Math.abs(j - py) < 33,
        )
      ) {
        label = [px, py, w]
        break
      }
    }
    if (!label) return false
    const [px, py] = label
    occupied.push(label)
    if (offset) {
      line(
        [
          [x, y],
          [ax, ay],
        ],
        color,
        1.6,
      )
      line(
        [
          [u, v],
          [bx, by],
        ],
        color,
        1.6,
      )
    }
    for (const [col, size] of [
      ['#ffffffed', 4],
      [color, 2],
    ]) {
      line(
        [
          [ax, ay],
          [bx, by],
        ],
        col,
        size,
      )
      for (const [i, j] of [
        [ax, ay],
        [bx, by],
      ])
        line(
          [
            [i - 6 * nx, j - 6 * ny],
            [i + 6 * nx, j + 6 * ny],
          ],
          col,
          size,
        )
      if (Math.abs(mx - px) + Math.abs(my - py) > 6)
        line(
          [
            [mx, my],
            [px, py],
          ],
          col,
          size,
        )
    }
    return true
  }
  const captions = []
  function dimension(pair, name, color, offset) {
    if (!mark(pair, name, color, offset)) return false
    captions.push([occupied.at(-1), name + ' ' + fmt(distance(...pair)), color])
    return true
  }
  for (const r of f.rulers) dimension(r, 'Cetvel', green)
  const roads = z?.roads || f.m.equipment.filter((a) => a.type === 'road')
  const widths = new Set()
  for (const a of roads) {
    if (widths.has(a.d)) continue
    const dx = (Math.sin(a.angle) * a.d) / 2,
      dy = (Math.cos(a.angle) * a.d) / 2
    if (
      dimension(
        [
          [a.x + dx, a.z - dy],
          [a.x - dx, a.z + dy],
        ],
        'Yol',
        green,
      )
    )
      widths.add(a.d)
  }
  if (active) {
    const b = active
    dimension(boundary(b, f.site), 'Dış sınır', orange)
    if (b.margin > 0.0005) dimension(boundary(b, z.p), 'Etap payı', orange)
    if (b.neighbor) dimension(gap(b, b.neighbor), 'Ara', green)
    const p = corners(b)
    dimension(b.w >= b.d ? [p[2], p[3]] : [p[1], p[2]], 'İstif', navy, -30)
  }
  if (!active && z?.stacks.length) {
    const nearest = z.stacks.reduce((a, b) => (a.edge < b.edge ? a : b))
    dimension(boundary(nearest, f.site), 'Dış sınır', orange)
  }
  const p = z?.p || f.site
  let left = active ? 2 : 4
  for (const pair of p
    .map((a, i) => [a, p[(i + 1) % p.length]])
    .sort((a, b) => distance(...b) - distance(...a))) {
    if (
      left &&
      distance(...pair) > 8 &&
      dimension(pair, z ? 'Kenar' : 'Saha', navy, 19)
    )
      left--
  }
  for (const [[x, y, w], s, col] of captions) {
    rect(x - w / 2 - 1, y - 14, w + 2, 28, '#ffffffef', 8)
    rect(x - w / 2, y - 13, w, 26, col, 7)
    draw(s, x, y + 5, 14, '#ffffff', 720, w - 10, 'center')
  }
}
