import { test } from 'node:test'
import assert from 'node:assert/strict'
import { outline, striped, area, slots, demo, fits, above } from './layout.js'
import { metrics, zones, regions, perimeters } from './survey.js'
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
