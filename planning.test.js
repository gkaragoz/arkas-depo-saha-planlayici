import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demo, fits, striped, poles } from './layout.js'
import { block, conflict, dated, events, respace } from './planning.js'
import { optimise, accessible } from './routes.js'
const o = {
  t: { w: 6.058, d: 2.438, h: 2.591, color: '#2864ec' },
  gx: 0.5,
  gz: 0.5,
  rows: 10,
  cols: 20,
  levels: 3,
  seed: 42,
  first: 1,
  lot: 'test',
  zones: [0, 1, 2, 3],
  min: 3,
  max: 14,
  lane: 11,
  total: 600,
}
test('All 600 boxes inserted as one nonoverlapping block or none', () => {
  const { list, ok } = block(o, 190, 148, [], 1)
  assert(ok)
  assert.equal(list.length, 600)
  assert.equal(list.filter((b) => !b.y).length, 200)
  assert(!block(o, 190, 148, list, 1).ok)
  assert(!block(o, 100, 124, [], 1).ok)
  for (const b of list) assert(fits(b, striped))
})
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
test('Seeded planning has reachable docks, clearance, deterministic output and LIFO', () => {
  const boxes = optimise(o, [], 1)
  assert.equal(boxes.length, 600)
  assert.deepEqual(optimise(o, [], 1), boxes)
  assert(accessible(boxes, 1).every((b) => b.path))
  const ground = boxes.filter((b) => b.y === 0)
  const obstacles = [
    ...ground,
    ...poles.map(([x, z]) => ({ x, z, w: 0.64, d: 0.64 })),
    { x: 116, z: 110, w: 3, d: 94 },
    { x: 29, z: 1.3, w: 49, d: 2 },
  ]
  for (const b of ground) {
    assert(!ground.some((a) => a !== b && conflict(a, b, o.gx, o.gz)))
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
test('Selected areas and vertical rows', () => {
  const B = optimise(
    { ...o, zones: [2], t: { ...o.t, w: 2.438, d: 12.192 } },
    [],
    1,
  )
  assert(B.length > 0 && B.every((b) => b.region === 2 && b.w < b.d))
  assert.equal(optimise({ ...o, zones: [] }, [], 1).length, 0)
})
test('Each of the four stages works independently, including the striped end of stage 4', () => {
  for (const region of [0, 1, 2, 3]) {
    const result = optimise(
      { ...o, t: { ...o.t, w: 12.192 }, zones: [region] },
      [],
      1,
    )
    assert(result.length > 0)
    assert(result.every((b) => b.region === region && fits(b, striped)))
  }
})
