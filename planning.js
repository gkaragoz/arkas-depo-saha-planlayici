import { yard, fits, outline, poles, colors } from './layout.js'
import { stacks } from './group.js'
export function conflict(a, b, gx = 0, gz = gx) {
  return (
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gx - 1e-6 &&
    Math.abs(a.z - b.z) < (a.d + b.d) / 2 + gz - 1e-6
  )
}
const key = (b) => [b.x.toFixed(5), b.z.toFixed(5)].join(':')
export function block(o, x, z, existing, k) {
  const { rows, cols, levels, t, gx, gz } = o
  const list = [],
    p = yard(k),
    fixed = existing.filter((b) => !b.y)
  const width = cols * t.w + (cols - 1) * gx,
    depth = rows * t.d + (rows - 1) * gz
  let ok = true
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const b = {
        ...t,
        x: x - width / 2 + t.w / 2 + i * (t.w + gx),
        z: z - depth / 2 + t.d / 2 + j * (t.d + gz),
        y: 0,
        lot: o.lot,
      }
      if (!fits(b, p) || fixed.some((a) => conflict(a, b, gx, gz))) ok = false
      for (let l = 0; l < levels; l++) list.push({ ...b, y: l * t.h })
    }
  return { list, ok, width, depth }
}
// Preserve missing bays and separate lots when changing the spacings.
export function respace(B, selected, gx, gz, k) {
  const set = new Set(stacks(B, selected)),
    lots = new Map(),
    p = yard(k)
  for (const b of set) {
    const id = b.lot ?? 'manual'
    if (!lots.has(id)) lots.set(id, [])
    lots.get(id).push(b)
  }
  const moves = new Map()
  for (const group of lots.values()) {
    const first = group[0]
    if (group.some((b) => b.w !== first.w || b.d !== first.d)) return
    const axes = ['x', 'z'].map((axis, i) => {
      const coords = [...new Set(group.map((b) => +b[axis].toFixed(5)))].sort(
        (a, b) => a - b,
      )
      const pitch = i ? first.d + gz : first.w + gx
      const center = (coords[0] + coords.at(-1)) / 2
      return new Map(
        coords.map((n, j) => [
          n,
          center + (j - (coords.length - 1) / 2) * pitch,
        ]),
      )
    })
    for (const b of group)
      moves.set(b, {
        ...b,
        x: axes[0].get(+b.x.toFixed(5)),
        z: axes[1].get(+b.z.toFixed(5)),
      })
  }
  const fixed = B.filter((a) => !a.y && !set.has(a))
  for (const [id, group] of lots) {
    const candidates = group.map((b) => moves.get(b))
    const works = (dx, dz) =>
      candidates.every((b) => {
        if (b.y) return true
        const q = { ...b, x: b.x + dx, z: b.z + dz }
        return fits(q, p) && !fixed.some((a) => conflict(a, q))
      })
    if (!works(0, 0)) {
      if (!String(id).startsWith('demo-')) return
      let shift
      for (let r = 0.25; r <= 8 && !shift; r += 0.25) {
        for (const pair of [
          [r, 0],
          [-r, 0],
          [0, r],
          [0, -r],
          [r, r],
          [-r, r],
          [r, -r],
          [-r, -r],
        ]) {
          if (works(...pair)) {
            shift = pair
            break
          }
        }
      }
      if (!shift) return
      for (const b of candidates) {
        b.x += shift[0]
        b.z += shift[1]
      }
    }
    fixed.push(...candidates.filter((b) => !b.y))
  }
  return B.map((b) => moves.get(b) || b)
}
export function rng(seed) {
  let x = seed >>> 0
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    return x / 4294967296
  }
}
export function dated(list, o) {
  const random = rng(o.seed),
    groups = new Map()
  for (const b of list) {
    const m = key(b)
    if (!groups.has(m)) groups.set(m, [])
    groups.get(m).push(b)
  }
  let idx = 0
  for (const stack of groups.values()) {
    const start = random() * 2
    const durations = stack
      .map(() => o.min + Math.floor(random() * (o.max - o.min + 1)))
      .sort((a, b) => b - a)
    stack
      .sort((a, b) => a.y - b.y)
      .forEach((b, i) => {
        b.arrival = start
        b.seed = o.seed
        b.days = durations[i]
        b.departure = start + durations[i]
        b.id = o.first + idx++
        b.lot = b.lot ?? o.lot
      })
  }
  return list
}
export function events(list) {
  return list
    .flatMap((b) => [
      { b, at: b.arrival, incoming: true },
      { b, at: b.departure, incoming: false },
    ])
    .sort((a, b) => a.at - b.at || (a.incoming ? 1 : -1) * (a.b.y - b.b.y))
}
