import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { cargoLabels } from './scene-labels.js'
const base = { w: 12, d: 2, h: 3, x: 10, y: 0, z: 10, stackLabel: 'A' }
assert.deepEqual(
  cargoLabels([
    base,
    { ...base, z: 14 },
    { ...base, z: 14, y: 3 },
    { ...base, x: 80 },
  ]),
  [
    { text: 'A', x: 10, z: 12, y: 6.3, count: 2 },
    { text: 'A', x: 80, z: 10, y: 3.3, count: 1 },
  ],
)
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  p.setDefaultTimeout(6000)
  await p.goto(process.argv[2] || 'http://localhost:5173', {
    waitUntil: 'networkidle',
  })
  const click = (id) => p.click('#' + id)
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('kartepe-v3')))

  const items = [
    ['offices', 'office', 6, 2.4],
    ['buildings', 'building', 12, 8],
    ['panels', 'small', 0.8, 0.4],
    ['panels', 'large', 2, 0.8],
    ['bridges', 'bridge', 18, 3],
    ['lanes', 'road', 25, 6],
    ['fences', 'fence', 8, 0.1],
    ['lights', null],
  ]
  const posts = items.map(([, type, w, d], i) =>
    type
      ? [
          140 + i * 10,
          80,
          type === 'road' ? 0.12 : type === 'building' ? 6 : 2,
          i + 1,
          type,
          w,
          d,
          0,
          ...(type === 'building' ? [2] : []),
        ]
      : [200, 50, 10, i + 1],
  )
  await p.evaluate(
    (posts) =>
      localStorage.setItem(
        'kartepe-v3',
        JSON.stringify({ posts, k: 1, B: [] }),
      ),
    posts,
  )
  await p.reload({ waitUntil: 'networkidle' })
  const label = 'W'.repeat(70)
  let last = ''
  for (const [i, [tool]] of items.entries()) {
    if (last !== tool) await click(tool)
    last = tool
    await p.selectOption('#postList', String(i + 1))
    await p.fill('#postLabel', label)
    await click('postLabelSave')
    assert.equal((await read()).postLabels[i + 1], label)
    await click('postLabelDelete')
    assert.equal((await read()).postLabels[i + 1], undefined)
    assert.equal(await p.isVisible('#postLabelDelete'), false)
    await p.fill('#postLabel', label)
    await click('postLabelSave')
    for (const width of [1366, 390, 320]) {
      await p.setViewportSize({ width, height: 768 })
      const metrics = await p.evaluate(() => {
        const a = document.querySelector('aside'),
          t = document.querySelector('#postLabel')
        return [
          a.clientWidth,
          a.scrollWidth,
          a.scrollLeft,
          t.clientWidth,
          t.scrollWidth,
        ]
      })
      if (process.env.LABEL_SHOT && i === 0 && width === 320)
        await p.screenshot({ path: process.env.LABEL_SHOT })
      assert.equal(metrics[1], metrics[0])
      assert.equal(metrics[2], 0)
      assert.equal(metrics[3], metrics[4])
    }
    await p.setViewportSize({ width: 1366, height: 768 })
  }
  await click('postClose')
  assert.equal(await p.locator('#sceneLabels .named').count(), items.length)
  const plan = await read()
  plan.postLabels = { 1: 'Ofis', 3: 'Pano' }
  const box = {
    x: 175,
    z: 110,
    w: 12,
    d: 2.438,
    y: 0,
    h: 2.59,
    color: '#2858df',
  }
  plan.B = [
    { ...box, id: 1, stackLabel: 'Grup A' },
    { ...box, id: 2, z: 113, stackLabel: 'Grup A' },
    { ...box, id: 3, x: 200, label: 'Tek' },
    { ...box, id: 4, y: 2.59, label: 'Üst' },
  ]
  await p.evaluate(
    (s) => localStorage.setItem('kartepe-v3', JSON.stringify(s)),
    plan,
  )
  await p.reload({ waitUntil: 'networkidle' })
  await click('top')
  await p.waitForSelector('#sceneLabels .cargoLabel')
  const labels = p.locator('#sceneLabels .named')
  assert.deepEqual(
    (await labels.allTextContents()).sort(),
    ['Grup A', 'Tek', 'Üst', 'Ofis', 'Pano'].sort(),
  )
  await click('objects')
  assert.equal(await labels.first().isVisible(), false)
  await click('objects')
  await click('projection')
  await p.waitForSelector('#sceneLabels .cargoLabel')
  assert.equal(await labels.filter({ hasText: 'Grup A' }).count(), 1)
  assert.deepEqual(errors, [])
  console.log('Panel widths and scene labels passed')
} finally {
  await browser.close()
}
