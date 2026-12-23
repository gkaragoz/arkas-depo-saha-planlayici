import { fits, yard, above } from './layout.js'
import { overlap } from './group.js'

// A copied selection becomes independent columns, even if the user only
// selected the top or middle of an existing stack.
export function snapshot(selection) {
  const heights = new Map()
  return [...selection]
    .sort((a, b) => a.y - b.y)
    .map(({ x, z, w, d, h, color }) => {
      const key = x + ':' + z
      const y = heights.get(key) ?? 0
      heights.set(key, y + h)
      return { x, z, w, d, h, color, y }
    })
}

// Stop at the first blocked cell. Never jump over a lane obstruction or
// create an unsupported copy when pulling from an upper tier.
export function copyLane(b, axis, sign, gap, boxes, k, posts) {
  const result = []
  if (!(gap >= 0 && gap <= 50))
    return { result, reason: 'Boşluk 0–50 m olmalı' }
  const stride = (axis === 'x' ? b.w : b.d) + gap
  const p = yard(k)
  const { x, y, z, w, d, h, color } = b
  while (boxes.length + result.length < 5000) {
    const item = { x, y, z, w, d, h, color }
    item[axis] += sign * stride * (result.length + 1)
    if (!fits(item, p, posts))
      return { result, reason: 'Saha sınırı veya direk' }
    if (boxes.some((a) => overlap(a, item, gap)))
      return { result, reason: 'Dolu hücre veya yetersiz boşluk' }
    if (y && !boxes.some((a) => above(a, [item])))
      return { result, reason: 'Aynı katta destek yok' }
    result.push(item)
  }
  return { result, reason: 'Plan sınırı · 5.000 konteyner' }
}
