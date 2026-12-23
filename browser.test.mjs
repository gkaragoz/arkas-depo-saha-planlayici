import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => console.error(e))
  await page.goto(process.argv[2] || 'http://localhost:5173', {
    waitUntil: 'networkidle',
  })
  const click = (id) => page.click('#' + id)
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('kartepe-v3')))
  const wait = () => page.waitForTimeout(300)
  await click('settings')
  await click('empty')
  await click('top')
  await click('place')
  await wait()
  for (let y = 420; y < 440; y += 2) {
    await page.mouse.click(540, y)
    if ((await state()).B.length) break
  }
  assert.equal((await state()).B.length, 1)
  console.log('placed', await state())
  await click('place')
  for (let y = 416; y < 440; y += 2) {
    await page.mouse.click(540, y)
    if (await page.locator('#stack').count()) break
  }
  await click('stack')
  assert.equal((await state()).B[1].y, 2.591)
  await click('place')
  await wait()
  for (let y = 485; y < 510; y += 2) {
    await page.mouse.click(665, y)
    if ((await state()).B[1].y === 0) break
  }
  assert.equal((await state()).B[1].y, 0)
  await click('undo')
  assert.equal((await state()).B[1].y, 2.591)
  await click('redo')
  assert.equal((await state()).B[1].y, 0)
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await page.textContent('#count'), '2')
  await click('traffic')
  assert.match(await page.getAttribute('#traffic', 'title'), /başlat/)
  await click('top')
  await wait()
  const before = (await state()).B
  await page.keyboard.down('Shift')
  await page.mouse.move(470, 380)
  await page.mouse.down()
  await page.mouse.move(730, 550, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.up('Shift')
  assert.match(await page.textContent('h2'), /2 konteyner/)
  await page.keyboard.press('ArrowRight')
  const after = (await state()).B
  assert(after.every((b, i) => Math.abs(b.x - before[i].x - 0.001) < 1e-8))
  await click('place')
  await page.mouse.move(545, 425)
  await page.mouse.click(545, 425)
  assert.notEqual((await state()).B[0].x, after[0].x)
  await page.keyboard.press('Escape')
  await click('regions')
  await click('fit')
  await wait()
  await page.screenshot({ path: 'wide.jpg' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.screenshot({ path: 'mobile.jpg' })
  console.log('OK')
} finally {
  await browser.close()
}
