import { cargoLabels, labelTargets } from './scene-labels.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { outline, striped, area, slots, demo, fits, above } from './layout.js'
import { metrics, zones, regions, perimeters } from './survey.js'
import { defaultPosts, poleIssue, validPosts, yard } from './layout.js'
import { validBounds, footprint, intersects } from './layout.js'
import { copyLane } from './copy.js'
test('Splitting any surveyed edge preserves area and a boundary needs three corners', () => {
  for (const poly of [striped, ...regions]) {
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length]
      const next = poly.slice()
      next.splice(i + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])
      assert(validBounds(next, poly))
      assert(Math.abs(metrics(poly)[0] - metrics(next)[0]) < 1e-7)
    })
  }
  assert(!validBounds(striped.slice(0, 2)))
  assert(
    !validBounds([
      [10, 12],
      [20, 12],
      [30, 12],
    ]),
  )
})
test('Moving the first corner keeps calibrated obstacles and blocks crossed outlines', () => {
  const poly = striped.map((a) => a.slice())
  poly[0] = [11, 9]
  assert(validBounds(poly))
  assert(!fits({ x: 32 * 1.1, z: 18 * 1.1, w: 2, d: 2 }, yard(1.1, poly)))
  ;[poly[4], poly[7]] = [poly[7], poly[4]]
  assert(!validBounds(poly))
})
test('Diagonal road reserves only its actual width and stops a row of copies', () => {
  const road = [60, 30, 0.12, 44, 'road', 22, 4, Math.PI / 4]
  const start = { x: 40, z: 30, w: 5, d: 2, h: 2, y: 0, color: '#ee0000' }
  assert(!intersects(footprint(road, 1), { ...start, x: 67 }))
  assert(intersects(footprint(road, 1), { ...start, x: 60 }))
  assert.deepEqual(
    copyLane(start, 'x', 1, 1, [start], 1, [road]).result.map((b) => b.x),
    [46, 52],
  )
  assert.equal(
    copyLane({ ...start, y: 2 }, 'z', 1, 0, [start], 1, []).result.length,
    0,
  )
})
test('Edited poles block scaled container footprints and respect exclusions', () => {
  assert(validPosts(defaultPosts, 1))
  assert(!validPosts([...defaultPosts, defaultPosts[0]], 1))
  const k = 1.1,
    pole = [55, 25, 8, 22],
    box = { x: 55 * k, z: 25 * k, w: 6, d: 2.438 }
  assert(!poleIssue(pole, defaultPosts, [], k))
  assert(poleIssue(pole, defaultPosts, [box], k))
  assert(poleIssue([116, 90, 10, 23], [], [], k))
  assert(poleIssue([-4, 50, 10, 23], [], [], k))
  assert(!fits(box, yard(k), [pole]))
  assert(fits(box, yard(k), []))
})
test('Survey, independent subareas and scaling', () => {
  const [a, p] = metrics(outline)
  assert.equal(a.toFixed(2), '39518.60')
  assert.equal(p.toFixed(2), '1057.48')
  assert.equal((a - zones.reduce((s, n) => s + n, 0)).toFixed(2), '4093.14')
  assert.equal(area(1.1).toFixed(2), (a * 1.21).toFixed(2))
})
const t = { w: 12.192, d: 2.438, h: 2.591 },
  base = { ...t, x: 50, z: 30, y: 0 }
test('Snap, both axes, support and gaps', () => {
  for (const gap of [0, 0.5, 2]) {
    const s = slots(t, [base], gap, 1)
    assert(s.some((a) => a.x === base.x + t.w + gap && a.z === 30))
    assert(s.some((a) => a.z === 30 + t.d + gap && a.x === 50))
    for (const a of s) {
      assert(fits(a, striped))
      assert(
        a.y ||
          Math.abs(a.x - base.x) >= a.w + gap - 1e-6 ||
          Math.abs(a.z - base.z) >= a.d + gap - 1e-6,
      )
    }
    assert.equal(above(base, s).y, t.h)
    assert(!slots({ ...t, w: 6.058 }, [base], gap, 1).some((a) => a.y))
  }
})
test('West notch, gate, poles and sample', () => {
  for (const [x, z] of [
    [80, 100],
    [365, 180],
    [32, 18],
    [3, 3],
  ])
    assert(!fits({ ...t, x, z }, striped))
  const B = demo()
  for (const a of B) {
    assert(fits(a, striped))
    if (a.y) assert(B.some((b) => above(b, [a])))
    assert(
      !B.some(
        (b) =>
          a !== b &&
          a.y === b.y &&
          Math.abs(a.x - b.x) < a.w &&
          Math.abs(a.z - b.z) < a.d,
      ),
    )
  }
})

test('Independent regional areas and lengths', () => {
  regions.forEach((p, i) => {
    const [a, l] = metrics(p)
    assert.equal(a.toFixed(2), zones[i].toFixed(2))
    assert.equal(l.toFixed(2), perimeters[i].toFixed(2))
  })
})
import { stacks, transform } from './group.js'
test('Whole-stack millimetre shifts, collision and rotation', () => {
  const top = { ...base, y: t.h },
    next = { ...base, x: 70 }
  const B = [base, top, next]
  const group = stacks(B, [top])
  assert.equal(group.length, 2)
  const shifted = transform(B, group, 1, 0.001, -0.001)
  assert.equal(shifted[0].x, 50.001)
  assert.equal(shifted[1].z, 29.999)
  assert.equal(transform(B, group, 1, 10, 0), undefined)
  assert.equal(transform(B, group, 1, 0, 0, true)[0].d, t.w)
  assert.equal(transform(B, B, 1, 500, 0), undefined)
})
import { placement, preserveStays } from './placement.js'
test('Snap bridges gaps while free mode preserves millimetres and rejects collisions', () => {
  const shape = { w: 12.192, d: 2.438, h: 2.591 }
  const a = { ...shape, x: 165, z: 120, y: 0 }
  const option = {
    point: { x: 165.12345, z: 121.36 },
    shape,
    boxes: [],
    targets: [a],
    snap: true,
    gap: 0.5,
    k: 1,
  }
  assert.equal(placement(option).q, a)
  assert.equal(placement({ ...option, snap: false }).q.x, 165.123)
  assert(!placement({ ...option, snap: false, boxes: [a] }).ok)
  assert(!placement({ ...option, snap: false, point: { x: 370, z: 165 } }).ok)
  const upper = { ...a, y: a.h }
  assert.equal(placement({ ...option, support: a, targets: [upper] }).q, upper)
  assert(!placement({ ...option, support: a }).ok)
})
test('Changing one box keeps the other stay dates and invalidates old paths', () => {
  const a = { x: 70, z: 12, y: 0, arrival: 1, departure: 8, path: [[0, 1]] }
  const b = { x: 80, z: 12, y: 0 }
  const list = preserveStays([a, b])
  assert.equal(list[0].departure, 8)
  assert(!list[0].path)
  assert.equal(list[1].departure, 7)
  assert(a.path)
})
import { removeContainers } from './group.js'
test('Delete only selected IDs and settle mixed-height stacks without changing history', () => {
  const a = { id: 1, x: 7, z: 2, y: 0, h: 2.591 },
    b = { ...a, id: 2, y: a.h, h: 2.896 },
    c = { ...a, id: 3, y: a.h + b.h },
    d = { ...a, id: 4, x: 20 }
  const original = [c, b, d, a]
  const middle = removeContainers(original, [b])
  assert.equal(middle.lowered, 1)
  assert.equal(middle.list[0].y, a.h)
  assert.equal(middle.list[1], d)
  assert.equal(original[0].y, a.h + b.h)
  const multiple = removeContainers(original, [a, b])
  assert.deepEqual(multiple.list, [{ ...c, y: 0 }, d])
  assert.equal(removeContainers(original, original).list.length, 0)
})
test('Label deletion isolates remote names and preserves explicit assignments', () => {
  const boxes = [10, 17, 60, 80].map((x, id) => ({
    id,
    x,
    y: 0,
    z: 20,
    w: 6,
    d: 2,
    h: 3,
    label: 'A',
  }))
  const scope = () =>
    labelTargets(boxes, [boxes[0]], 'label', cargoLabels(boxes, true))
  assert.deepEqual(scope().targets, boxes.slice(0, 2))
  boxes[0].labelBatch = boxes[2].labelBatch = 'first'
  boxes[1].labelBatch = 'second'
  assert.deepEqual(scope().targets, [boxes[0], boxes[2]])
})
