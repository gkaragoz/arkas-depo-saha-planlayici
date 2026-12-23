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
  await click('areaTool')
  await p.waitForTimeout(400)
  for (const pt of [
    [490, 370],
    [565, 370],
    [565, 440],
    [490, 440],
    [490, 370],
  ])
    await p.mouse.click(...pt)
  assert.equal((await read()).areas.length, 1)
  const grip = (g) => p.locator('[data-grip="' + g + '"]').first()
  async function drag(g, dx, dy) {
    await p.waitForTimeout(200)
    const b = await grip(g).boundingBox()
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + dx, y + dy, { steps: 4 })
    await p.mouse.up()
  }
  const first = async () => (await read()).areas[0].rings[0]
  const before = await first()
  await drag('center', 30, 0)
  assert.notDeepEqual(await first(), before)
  await drag('node', -12, -12)
  await grip('insert').click()
  assert.equal((await first()).length, 5)
  await key('Delete')
  assert.equal((await first()).length, 4)
  await click('areaAuto')
  await p.fill('#areaTarget', '999999')
  await click('areaFind')
  assert.match(await p.textContent('#areaHelp'), /bulunamadı/)
  await p.fill('#areaTarget', '10000')
  await click('areaFind')
  assert.equal(await p.textContent('#areaValue'), '10.000,00 m²')
  assert.notEqual(await p.textContent('#areaBlocked'), '0,00 m²')
  await p.fill('#areaTarget', '500')
  await click('areaFind')
  await p.waitForTimeout(250)
  if (process.env.AREA_SCREENSHOT)
    await p.screenshot({ path: process.env.AREA_SCREENSHOT })
  assert.equal(await p.textContent('#areaValue'), '500,00 m²')
  assert.equal((await read()).areas.length, 1)
  await drag('center', 22, 15)
  assert.equal(await p.textContent('#areaValue'), '500,00 m²')
  await click('areaFinish')
  await p.fill('#areaLabel', 'Bölüm <Test>')
  await p.press('#areaLabel', 'Enter')
  await click('areaLabelDelete')
  assert.ok(!(await read()).areas.at(-1).label)
  assert.equal((await read()).areas.length, 2)
  await p.fill('#areaLabel', 'Bölüm <Test>')
  await p.press('#areaLabel', 'Enter')
  const saved = (await read()).areas
  assert.equal(saved.at(-1).label, 'Bölüm <Test>')
  assert.equal(saved.length, 2)
  await p.reload({ waitUntil: 'networkidle' })
  await click('areaTool')
  assert.deepEqual((await read()).areas, saved)
  await p.locator('#areaList button:last-child').first().click()
  assert.equal((await read()).areas.length, 1)
  await key('Control+z')
  assert.deepEqual((await read()).areas, saved)
  const [pdf] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    click('pdf'),
  ])
  assert.equal(await pdf.failure(), null)
  assert.deepEqual(errors, [])
  console.log(
    'Area drawing, dragging, points, proposal, persistence and undo passed',
  )
} finally {
  await browser.close()
}
