import test from 'node:test'
import assert from 'node:assert/strict'
import {
  allocate,
  breakdown,
  validShape,
  net,
  perimeter,
  freeSpace,
  fitsFree,
  obstacles,
  validAreas,
} from './area-model.js'
const rect = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
]
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + ' vs ' + b)
test('gross and net account for overlap, partial obstacles, holes and scale', () => {
  const rings = [rect(0, 0, 10, 10), rect(1, 1, 1, 1)]
  const obs = [[rect(0, 0, 4, 5)], [rect(2, 0, 10, 5)]]
  assert.deepEqual(breakdown(rings, 2, obs), {
    gross: 400,
    excluded: 200,
    usable: 200,
  })
  near(perimeter(rings, 2), 88)
  assert.equal(validShape(rings), true)
  assert.equal(
    validAreas([
      {
        id: 1,
        rings: [
          [
            [0, 0],
            [1, 3],
            [1, 0],
            [0, 2],
          ],
        ],
      },
    ]),
    false,
  )
})
test('reflows against boundary and excludes holes', () => {
  const free = [[rect(0, 0, 100, 100), rect(10, 10, 5, 5)]]
  for (const pt of [
    [2, 2],
    [50, 50],
    [99, 99],
  ]) {
    const rings = allocate(free, 800, pt)
    near(net(rings), 800)
    assert.ok(validShape(rings) && fitsFree(rings, free))
  }
  assert.equal(allocate(free, 10000), null)
  assert.equal(allocate(free, 10, [11, 11]), null)
})
test('equipment, containers, roads and saved regions excluded once', () => {
  const state = {
    k: 1,
    bounds: rect(10, 10, 50, 30),
    B: [{ x: 15, z: 15, w: 4, d: 4, angle: 0 }],
    posts: [
      [30, 20, 10, 1],
      [45, 20, 1, 2, 'road', 5, 10, 0],
      [45, 20, 1, 3, 'panel', 2, 2],
    ],
    areas: [{ id: 1, rings: [rect(32, 31, 4, 5)] }],
  }
  near(net(freeSpace(state)[0]), 1500 - 16 - 0.64 ** 2 - 50 - 20)
  near(net(freeSpace(state, 1)[0]), 1500 - 16 - 0.64 ** 2 - 50)
  near(
    breakdown([state.bounds], 1, obstacles(state)).excluded,
    16 + 0.64 ** 2 + 50,
  )
})
