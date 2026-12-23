import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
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
  const key = (s) => p.keyboard.press(s)

  await click('settings')
  await click('empty')
  await click('top')
  await click('lanes')
  await click('postAdd')
  await p.mouse.click(515, 390)
  await p.mouse.click(610, 390)
  await key('Escape')
  await click('fences')
  await p.fill('#fenceHeight', '2.4')
  await click('postAdd')
  await p.mouse.click(555, 350)
  await p.mouse.click(555, 430)
  await p.mouse.click(595, 430)
  await key('Escape')
  const fences = async () =>
    (await read()).posts.filter((a) => a[4] === 'fence')
  const f = await fences()
  assert.equal(f.length, 2)
  assert.equal(f[0][2], 2.4)
  await p.selectOption('#postList', String(f[0][3]))
  await p.fill('#postLabel', 'Giriş çiti')
  await click('postLabelSave')
  assert.equal((await read()).postLabels[f[0][3]], 'Giriş çiti')
  await p.reload({ waitUntil: 'networkidle' })
  await click('fences')
  await p.selectOption('#postList', String(f[0][3]))
  assert.equal(await p.inputValue('#postLabel'), 'Giriş çiti')
  await click('postDelete')
  assert.equal((await fences()).length, 1)
  await key('Control+z')
  assert.deepEqual(await fences(), f)
  await click('film')
  await p.waitForFunction(() => +document.querySelector('#filmSeek')?.max > 0)
  await click('filmExit')
  const [pdf] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    click('pdf'),
  ])
  assert.equal(await pdf.failure(), null)
  await click('bounds')
  await p.waitForSelector('.vertex')
  await p.waitForTimeout(220)
  const points = await p.locator('.vertex').evaluateAll((nodes) =>
    nodes.map((n) => {
      const r = n.getBoundingClientRect()
      return [r.x + r.width / 2, r.y + r.height / 2]
    }),
  )
  await click('exitBounds')
  await click('fences')
  await click('postAdd')
  for (const i of [8, 9])
    await p.mouse.click(points[i][0] + 2, points[i][1] + 1)
  await key('Escape')
  const edge = (await fences()).at(-1)
  const { bounds } = await read()
  assert.ok(Math.abs(edge[0] - (bounds[8][0] + bounds[9][0]) / 2) < 1e-6)
  assert.ok(Math.abs(edge[1] - (bounds[8][1] + bounds[9][1]) / 2) < 1e-6)
  assert.deepEqual(errors, [])
  console.log(
    'Fence across road, chaining, label, F5, delete, undo, presentation and PDF passed',
  )
} finally {
  await browser.close()
}
