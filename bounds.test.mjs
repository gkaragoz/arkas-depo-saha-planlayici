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
  await p.fill('#gap', '1.25')
  await click('bounds')
  assert.equal(await p.locator('.vertex').count(), 10)
  const base = await read()
  const count = async () => p.locator('#hint').textContent()
  const b = await p.locator('.vertex').first().boundingBox()
  await p.mouse.move(b.x + 12, b.y + 12)
  await p.mouse.down()
  await p.mouse.move(b.x + 42, b.y + 25, { steps: 5 })
  await p.mouse.up()
  await p.screenshot({ path: 'vertices.jpg' })
  const changed = await read()
  assert.notDeepEqual(changed.bounds, base.bounds)
  await click('exitBounds')
  await click('place')
  const edited = await count()
  await key('Escape')
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual(await read(), changed)
  assert.equal(await p.inputValue('#gap'), '1.25')
  await click('bounds')
  await click('originalBounds')
  assert.deepEqual((await read()).bounds, base.bounds)
  await click('exitBounds')
  await click('place')
  assert.notEqual(await count(), edited)
  await key('Escape')
  await key('Control+z')
  assert.deepEqual((await read()).bounds, changed.bounds)
  await click('bounds')
  await p.selectOption('#shapeSelect', '1')
  assert.equal(await p.locator('.vertex').count(), 4)
  await p.waitForTimeout(250)
  const corner = await p.locator('.vertex').first().boundingBox()
  await p.mouse.move(corner.x + 12, corner.y + 12)
  await p.mouse.down()
  await p.mouse.move(corner.x + 30, corner.y + 34, { steps: 4 })
  await p.mouse.up()
  const stage = await read()
  assert.notDeepEqual(stage.stages[1], changed.stages[1])
  await click('exitBounds')
  await p.selectOption('#zoneLimit', '1')
  await click('place')
  assert(parseInt(await count()) < parseInt(edited))
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual((await read()).stages, stage.stages)
  assert.equal(await p.inputValue('#zoneLimit'), '1')
  assert.deepEqual(errors, [])
  console.log(
    'Boundary drag, grid recalculation, preferences, reset, undo, reload passed',
  )
} finally {
  await browser.close()
}
