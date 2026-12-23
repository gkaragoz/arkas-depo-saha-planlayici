import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demo, fits, striped, poles } from './layout.js'
import { conflict, dated, events, respace } from './planning.js'
import { accessible } from './routes.js'
const o = { min: 3, max: 14, seed: 42, first: 1 }
test('Demo spacing preserves supports and exclusions', () => {
  const B = demo()
  for (const g of [0, 0.5, 0.75, 1, 2]) {
    const all = respace(B, B, g, g, 1)
    assert(all)
    for (const b of all) {
      assert(fits(b, striped))
      assert(!b.y || all.some((a) => !a.y && a.x === b.x && a.z === b.z))
      assert(!all.some((a) => a !== b && a.y === b.y && conflict(a, b)))
    }
  }
})
test('Reachable docks, clearance and stack order', () => {
  const all = accessible(demo(), 1)
  const boxes = all.filter((b) => b.path)
  assert(boxes.length > 0)
  const ground = all.filter((b) => !b.y)
  const obstacles = [
    ...ground,
    ...poles.map(([x, z]) => ({ x, z, w: 0.64, d: 0.64 })),
    { x: 116, z: 110, w: 3, d: 94 },
    { x: 29, z: 1.3, w: 49, d: 2 },
  ]
  for (const b of ground.filter((q) => q.path)) {
    assert(!ground.some((a) => a !== b && conflict(a, b)))
    assert.deepEqual(b.path.at(-1), b.dock)
    assert.deepEqual(b.path[0], [348, 173])
    for (let i = 1; i < b.path.length; i++) {
      const [x, z] = b.path[i - 1],
        [u, v] = b.path[i]
      assert(x === u || z === v)
      const travel = {
        x: (x + u) / 2,
        z: (z + v) / 2,
        w: b.vehicle[0] + Math.abs(x - u),
        d: b.vehicle[1] + Math.abs(z - v),
      }
      assert(!obstacles.some((a) => conflict(travel, a)))
    }
  }
  const present = new Set()
  for (const { b, incoming } of events(dated(boxes, o))) {
    assert(b.days >= 3 && b.days <= 14)
    assert(Math.abs(b.departure - b.arrival - b.days) < 1e-6)
    const same = [...present].filter((a) => a.x === b.x && a.z === b.z)
    assert(!same.some((a) => a.y > b.y))
    if (incoming) {
      assert(!b.y || same.some((a) => a.y + a.h === b.y))
      present.add(b)
    } else assert(present.delete(b))
  }
  assert.equal(present.size, 0)
})
