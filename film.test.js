import { panelCamera } from './panel-camera.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filmPlan, frameAt, typeName } from './film-model.js'
import { demo } from './layout.js'
test('Presentation visits each ID once, respects tiers and preserves the source', () => {
  const data = { B: demo(), k: 1 }
  const before = structuredClone(data)
  const f = filmPlan(data, 4),
    ids = new Set()
  for (let i = 0; i < f.total; i++) {
    const { active, count, lift } = frameAt(f, i)
    if (!active || lift !== 0) continue
    assert.equal(count, ids.size)
    assert.deepEqual(
      f.boxes.slice(count, count + active.items.length).map((a) => a.item),
      active.items,
    )
    for (const item of active.items) ids.add(item.id)
  }
  assert.equal(ids.size, data.B.length)
  assert.equal(frameAt(f, f.total).count, data.B.length)
  assert.deepEqual(data, before)
})
test('Millimetre grouping flags same-height duplicates and counts empty stages', () => {
  const b = { ...demo()[0], label: 'Yük' }
  const data = {
    B: [b, { ...b, id: 999, x: b.x + 1e-12 }, { ...b, id: 1000, y: b.h }],
    k: 1,
  }
  const f = filmPlan(data)
  assert.equal(f.m.stacks.length, 1)
  assert.equal(f.overlapsCount, 1)
  assert.equal(f.zones.filter((z) => !z.items.length).length, 3)
  assert.equal(f.boxes.at(-1).item.tier, 2)
  assert.equal(typeName(b), '40′ DC')
  assert.equal(f.boxes[0].item.label, 'Yük')
  assert.throws(() => filmPlan({ B: [{}], k: 1 }))
})

test('Guided mode assembles neighboring stacks at once and pauses for measurements', () => {
  const a = { ...demo()[0], x: 10, z: 10 },
    b = { ...a, id: 2, z: 13 }
  const f = filmPlan(
    { B: [a, b, { ...a, id: 3, y: a.h }, { ...b, id: 4, y: b.h }], k: 1 },
    0,
  )
  const group = f.zones[0].groups[0]
  assert.equal(group.parts.length, 2)
  assert.equal(group.items.length, 4)
  assert.equal(group.hi, 2)
  assert.ok(Math.abs(group.area - 2 * a.w * a.d) < 1e-6)
  assert.equal(f.chapters[1].step, 24 * 14)
  const t = f.chapters[1].start + 36
  assert.equal(frameAt(f, t).active, group)
  assert.equal(frameAt(f, t + 220).lift, 0)
  assert.equal(frameAt(f, t + 336).count, 4)
})
test('Two captions on one stack build it once and preserve unlabelled cargo', () => {
  const B = demo()
  B[0] = { ...B[0], stackLabel: 'Grup', label: 'Tekil' }
  const items = [{ key: 'box:' + B[0].id, seconds: 2.5 }]
  const f = filmPlan({ B, k: 1, presentation: { items } })
  const [first, second] = f.chapters.filter((c) => c.cue)
  assert.equal(first.cue.text, 'Tekil')
  assert.equal(first.end - first.reveal, 60)
  assert.equal(second.cue.text, 'Grup')
  assert.equal(second.end - second.reveal, 96)
  assert.equal(second.build, null)
  assert.equal(f.boxes.length, B.length)
  assert.deepEqual(
    new Set(f.boxes.map((b) => b.item.id)),
    new Set(B.map((b) => b.id)),
  )
})
test('Legacy measurement timings leave object order and duration intact', () => {
  const data = {
    k: 1,
    B: [],
    posts: [
      [23, 18, 8, 1],
      [30, 20, 10, 2],
    ],
    postLabels: { 1: 'A', 2: 'B' },
    measures: [
      [
        [1, 5],
        [7, 5],
      ],
    ],
    areas: [
      {
        id: 8,
        rings: [
          [
            [20, 30],
            [21, 30],
            [21, 31],
            [20, 31],
          ],
        ],
      },
    ],
    presentation: {
      items: ['area:8', 'post:2', 'line:1,5;7,5', 'post:1'].map((key, i) => ({
        key,
        seconds: i + 1,
      })),
    },
  }
  const plan = filmPlan(data)
  assert.deepEqual(
    plan.cues.map((c) => [c.text, c.seconds]),
    [
      ['B', 2],
      ['A', 4],
    ],
  )
  assert.equal(plan.marks.lines.length, 1)
  assert.equal(plan.marks.areas.length, 1)
  const bare = filmPlan({ ...data, postLabels: {} })
  assert.equal(bare.cues.length, 0)
  assert.equal(bare.marks.lines.length, 1)
})
test('Panels keep a wide view and pan away from a tall stack before rising', () => {
  const post = [0, 0, 1.6, 1, 'small', 0.7, 0.5, 0]
  const clear = panelCamera([], [post], 1).view(1)
  assert.ok(clear.width >= 24)
  const wall = { x: 2, z: 3, w: 5, d: 2, y: 0, h: 14 }
  const camera = panelCamera([wall], [post], 1)
  const side = camera.view(1)
  assert.ok(side.heading < 0)
  assert.equal(side.pitch, clear.pitch)
  assert.equal(side.width, clear.width)
  const pair = panelCamera(
    [wall],
    [
      post,
      [-8, 0, 2, 2, 'large', 2, 0.6, Math.PI],
      [8, 0, 2, 3, 'large', 2, 0.6, Math.PI],
    ],
    1,
  )
  const first = pair.view(1)
  const next = pair.view(2, first)
  assert.ok(Math.abs(first.heading - next.heading) < 1e-6)
  assert.equal(first.width, next.width)
  assert.notEqual(pair.view(3, first).heading, first.heading)
  assert.ok(camera.clearance(2, 3) > 14)
  assert.equal(camera.clearance(40, 40), 0)
  const walls = [
    wall,
    { ...wall, z: -3 },
    { ...wall, x: -2, z: 0, w: 2, d: 8 },
    { ...wall, x: 2, z: 0, w: 2, d: 8 },
  ]
  const above = panelCamera(walls, [post], 1).view(1)
  assert.ok(above.pitch > 1.4)
  assert.equal(above.width, clear.width)
  const rotated = panelCamera(
    [],
    [[5, 7, 2, 3, 'large', 2, 0.5, Math.PI / 2]],
    1.1,
  ).view(3)
  assert.equal(rotated.heading, clear.heading - Math.PI / 2)
})
