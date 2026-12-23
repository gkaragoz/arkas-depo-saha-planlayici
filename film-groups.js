import { corners } from './pdf-model.js'
import { boundary, gap } from './film-dimensions.js'
const distance = ([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1])
function related(a, b) {
  return (
    a.w === b.w &&
    a.d === b.d &&
    a.h === b.h &&
    a.stackLabel === b.stackLabel &&
    Math.abs(a.items.at(-1).tier - b.items.at(-1).tier) <= 1 &&
    (a.items.at(-1).tier === b.items.at(-1).tier ||
      Math.min(a.items.at(-1).tier, b.items.at(-1).tier) >= 4) &&
    distance(gap(a, b)) <= 2.55
  )
}
// Sweep the footprint union so coincident positions or overlapping rows do not add area twice.
function area(boxes) {
  const xs = [
    ...new Set(boxes.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2])),
  ].sort((a, b) => a - b)
  let result = 0
  for (let i = 1; i < xs.length; i++) {
    const mid = (xs[i - 1] + xs[i]) / 2
    const intervals = boxes
      .filter((b) => Math.abs(b.x - mid) < b.w / 2)
      .map((b) => [b.z - b.d / 2, b.z + b.d / 2])
      .sort((a, b) => a[0] - b[0])
    let last = -Infinity
    for (const [a, b] of intervals) {
      result += (xs[i] - xs[i - 1]) * Math.max(0, b - Math.max(last, a))
      last = Math.max(last, b)
    }
  }
  return result
}
export function groupsFor(zone, site, all) {
  const remaining = new Set(zone.stacks),
    groups = []
  let offset = 0
  while (remaining.size) {
    const first = remaining.values().next().value,
      parts = [first]
    remaining.delete(first)
    for (const part of parts)
      for (const other of remaining)
        if (related(part, other)) {
          parts.push(other)
          remaining.delete(other)
        }
    const items = parts.flatMap((b) => b.items),
      points = parts.flatMap(corners),
      xs = points.map((p) => p[0]),
      zs = points.map((p) => p[1])
    const left = Math.min(...xs),
      top = Math.min(...zs),
      w = Math.max(...xs) - left,
      d = Math.max(...zs) - top
    const levels = parts.map((b) => b.items.at(-1).tier)
    const nearest = parts.reduce((a, b) => (a.edge <= b.edge ? a : b))
    const edgePair = boundary(nearest, site)
    let neighbor,
      otherPair,
      otherGap = Infinity
    const set = new Set(parts)
    for (const a of parts)
      for (const b of all)
        if (!set.has(b)) {
          const pair = gap(a, b),
            len = distance(pair)
          if (len < otherGap) {
            otherGap = len
            otherPair = pair
            neighbor = b
          }
        }
    const g = {
      parts,
      items,
      offset,
      w,
      d,
      x: left + w / 2,
      z: top + d / 2,
      area: area(parts),
      edge: nearest.edge,
      edgePair,
      neighbor,
      otherGap,
      otherPair,
      margin: Math.min(...parts.map((b) => b.margin)),
      height: Math.max(...items.map((a) => a.y + a.h)),
      lo: Math.min(...levels),
      hi: Math.max(...levels),
      index: groups.length + 1,
      label: first.stackLabel || items.find((a) => a.label)?.label,
    }
    groups.push(g)
    offset += items.length
  }
  return groups
}
