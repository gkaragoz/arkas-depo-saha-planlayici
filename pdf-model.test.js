import { test } from 'node:test'
import assert from 'node:assert/strict'
import { corners, clearances, planModel, deg } from './pdf-model.js'
import {
  validPosts,
  footprint,
  intersects,
  striped,
  poleIssue,
  fits,
  yard,
} from './layout.js'
import { regions } from './survey.js'

test('A calibrated model preserves measured widths, tier ordering and label keys', () => {
  const b = {
    x: 32,
    z: 18,
    w: 6.058,
    d: 2.438,
    h: 2.591,
    y: 0,
    color: '#2864ec',
    id: 1,
  }
  const m = planModel({
    k: 1.2,
    posts: [[70, 30, 0.35, 9, 'bridge', 18, 3, Math.PI / 3]],
    B: [{ ...b, id: 5, y: b.h }, b],
    bounds: striped,
    stages: regions,
  })
  assert.equal(m.stacks.length, 1)
  assert.equal(m.stacks[0].items[1].tier, 2)
  assert.equal(m.stacks[0].items[1].base, 'K1')
  assert.equal(m.stacks[0].x, 32)
  const a = m.equipment.find((p) => p.key === 'T9')
  assert.equal(a.x, 84)
  assert.equal(a.w, 18)
  assert.equal(deg(a.angle), '60,00°')
  const [p, q] = corners(a)
  assert(Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1]) - 18) < 1e-6)
  assert(Math.abs(m.boundaries[0].area - 39518.6 * 1.44) < 0.01)
})
test('Equipment angles persist in plans and alter collision axes, old gate is clear', () => {
  for (const type of ['office', 'small', 'large', 'bridge']) {
    const o = [180, 90, 2, 101, type, 8, 2, Math.PI / 2]
    assert.ok(validPosts([o], 1))
    const model = planModel({
      k: 1,
      posts: [o],
      bounds: striped,
      stages: regions,
      B: [],
    })
    assert.equal(model.equipment.find((p) => p.id === 101).angle, Math.PI / 2)
    assert.ok(!model.equipment.some((p) => p.type === 'gate'))
    assert.ok(poleIssue(o, [], [{ x: 180, z: 93, w: 1, d: 1 }], 1))
    assert.equal(poleIssue(o, [], [{ x: 183, z: 90, w: 1, d: 1 }], 1), '')
  }
  assert.equal(poleIssue([374, 178, 2, 45, 'office', 3, 2, 0], [], [], 1), '')
})
test('Building floor counts, total height and rotated footprint survive plan conversion', () => {
  const p = [180, 90, 19.5, 71, 'building', 12, 8, Math.PI / 2, 6]
  assert.ok(validPosts([p], 1))
  for (const count of [0, 3.5, 101])
    assert.ok(!validPosts([[...p.slice(0, 8), count]], 1))
  const model = planModel({
    k: 1,
    posts: [p],
    bounds: striped,
    stages: regions,
    B: [],
  })
  const a = model.equipment.find((a) => a.key === 'B71')
  assert.equal(a.floors, 6)
  assert.equal(a.h, 19.5)
  assert.equal(a.angle, Math.PI / 2)
  assert.ok(poleIssue(p, [], [{ x: 180, z: 95, w: 1, d: 1 }], 1))
})
test('Distances exclude diagonal neighbours and use opposing edges', () => {
  const a = { x: 10, z: 10, w: 6, d: 2, key: 'K1' }
  const r = clearances(a, [
    a,
    { ...a, x: 18, w: 8, key: 'K2' },
    { ...a, z: 8, key: 'K3' },
    { ...a, x: 4, z: 12 },
  ])
  assert.deepEqual(r, [
    null,
    { key: 'K2', distance: 1 },
    { key: 'K3', distance: 0 },
    null,
  ])
})
test('Roads can run under equipment in either drawing order, solids still collide', () => {
  const road = [180, 90, 0.12, 1, 'road', 48, 6, Math.PI / 4]
  const scale = [180, 90, 0.35, 2, 'bridge', 18, 3, Math.PI / 4]
  for (const a of [
    scale,
    [180, 90, 8, 3],
    [180, 90, 2, 4, 'office', 6, 2],
    [180, 90, 2, 5, 'large', 1, 1],
  ]) {
    assert(validPosts([road, a], 1))
    assert(validPosts([a, road], 1))
  }
  assert(poleIssue([180, 90, 10, 6], [scale], [], 1))
  assert(!fits({ x: 180, z: 90, w: 6, d: 2 }, yard(1), [scale]))
  assert(
    !intersects(
      footprint(scale, 1),
      footprint([184, 86, 0.35, 7, 'bridge', 18, 3, Math.PI / 4], 1),
    ),
  )
  assert(
    intersects(
      footprint(scale, 1),
      footprint([184, 86, 0.35, 7, 'bridge', 18, 3, -Math.PI / 4], 1),
    ),
  )
})

import { spacingGroups } from './simple-sheet.js'
test('Summary reports shortest edge gaps, diagonal clearances and on-road equipment', () => {
  const model = {
    k: 1,
    boundaries: [
      {
        p: [
          [0, 0],
          [100, 0],
          [100, 100],
          [0, 100],
        ],
      },
    ],
    stacks: [],
    equipment: [
      { type: 'large', name: 'Pano', key: 'P1', x: 3, z: 4, w: 2, d: 2 },
      { type: 'office', name: 'Ofis', key: 'O1', x: 8, z: 10, w: 2, d: 2 },
      {
        type: 'road',
        name: 'Yol',
        key: 'Y1',
        x: 50,
        z: 50,
        w: 15,
        d: 8,
        angle: Math.PI / 4,
      },
      {
        type: 'bridge',
        name: 'Kantar',
        key: 'T1',
        x: 50,
        z: 50,
        w: 12,
        d: 3,
        angle: Math.PI / 4,
      },
    ],
  }
  const g = spacingGroups(model)
  assert.equal(g[0].edge, 2)
  assert.equal(g[0].gap, 5)
  assert.equal(g[1].neighbor, 1)
  assert.equal(g[3].road, 3)
  assert.equal(g[3].gap, 0)
  assert.ok(Math.abs(g[2].edge - (50 - 11.5 / Math.sqrt(2))) < 1e-6)
})
test('Large layouts stay on one overview and preserve stack counts', () => {
  const stacks = Array.from({ length: 100 }, (_, i) => ({
    key: 'K' + i,
    x: 5 + (i % 10) * 5,
    z: 5 + Math.floor(i / 10) * 5,
    w: 3,
    d: 2,
    items: [{}, {}],
  }))
  const groups = spacingGroups({
    k: 1,
    stacks,
    equipment: [],
    boundaries: [
      {
        p: [
          [0, 0],
          [100, 0],
          [100, 100],
          [0, 100],
        ],
      },
    ],
  })
  assert.ok(groups.length <= 18)
  assert.equal(groups[0].inside, 2)
  assert.equal(groups[0].items.length, 100)
})
