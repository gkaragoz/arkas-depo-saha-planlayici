import { fits, yard } from './layout.js'

// Only columns containing a deletion need new elevations. Keep the order
// and IDs of surviving containers, even when their heights differ.
export function removeContainers(boxes, selection) {
  const ids = new Set(selection.map((b) => b.id))
  const column = (b) => b.x + ':' + b.z
  const affected = new Set(selection.map(column))
  const names = new Map(
    selection.filter((b) => !b.y && b.stackLabel).map((b) => [column(b), b]),
  )
  const kept = boxes.filter((b) => !ids.has(b.id))
  const heights = new Map(),
    moved = new Map()
  for (const b of kept
    .filter((b) => affected.has(column(b)))
    .sort((a, b) => a.y - b.y)) {
    const key = column(b),
      y = heights.get(key) ?? 0
    heights.set(key, y + b.h)
    if (Math.abs(b.y - y) > 1e-7) moved.set(b.id, { ...b, y })
    if (y === 0 && names.has(key))
      moved.set(b.id, {
        ...b,
        y,
        stackLabel: names.get(key).stackLabel,
        stackLabelBatch: names.get(key).stackLabelBatch,
      })
  }
  return { list: kept.map((b) => moved.get(b.id) ?? b), lowered: moved.size }
}
export function overlap(a, b, g = 0) {
  return (
    a.y < b.y + b.h - 1e-6 &&
    b.y < a.y + a.h - 1e-6 &&
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 + g - 1e-6 &&
    Math.abs(a.z - b.z) < (a.d + b.d) / 2 + g - 1e-6
  )
}
// A group translation carries each selected stack from the ground up.
export function stacks(B, selection) {
  const columns = new Set(selection.map((b) => [b.x, b.z].join(',')))
  return B.filter((b) => columns.has([b.x, b.z].join(',')))
}
export function transform(B, picked, k, dx, dz, rotate = false, g = 0, posts) {
  if (!picked.length || ![dx, dz, g].every(Number.isFinite) || g < 0) return
  const selected = new Set(picked)
  const fixed = B.filter((b) => !selected.has(b) && !b.y)
  const xs = picked.map((b) => b.x),
    zs = picked.map((b) => b.z)
  const x = (Math.min(...xs) + Math.max(...xs)) / 2,
    z = (Math.min(...zs) + Math.max(...zs)) / 2
  const p = yard(k)
  const moved = picked.map((b) =>
    rotate
      ? { ...b, x: x - (b.z - z), z: z + b.x - x, w: b.d, d: b.w }
      : { ...b, x: b.x + dx, z: b.z + dz },
  )
  if (
    moved.some(
      (b) =>
        !b.y && (!fits(b, p, posts) || fixed.some((a) => overlap(a, b, g))),
    )
  )
    return
  return moved
}
