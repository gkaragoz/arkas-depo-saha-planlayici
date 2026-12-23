import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  p.setDefaultTimeout(8000)
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e)
    errors.push(e)
  })
  await p.goto(process.argv[2] || 'http://localhost:5173', {
    waitUntil: 'networkidle',
  })
  const click = (id) => p.click('#' + id)
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('kartepe-v3')).B)
  const shot = async (n) => {
    await p.waitForTimeout(250)
    await p.screenshot({ path: n + '.jpg' })
  }
  await click('settings')
  await click('empty')
  await click('top')
  await click('place')
  await p.mouse.move(540, 390)
  await shot('placing')
  await p.mouse.click(540, 390)
  const initial = await read()
  assert.equal(initial.length, 1)
  await p.mouse.move(540, 390)
  await p.mouse.down()
  await p.mouse.move(635, 479, { steps: 5 })
  await shot('dragging')
  await p.mouse.up()
  const moved = await read()
  assert.equal(moved.length, 1)
  assert.notEqual(moved[0].x, initial[0].x)
  await shot('result')
  await p.mouse.move(635, 479)
  await p.mouse.down()
  await p.mouse.move(135, 190, { steps: 4 })
  await shot('invalid')
  await p.mouse.up()
  assert.deepEqual(await read(), moved)
  await p.mouse.move(635, 479)
  await p.mouse.down()
  await p.mouse.move(560, 450, { steps: 3 })
  await p.keyboard.press('Escape')
  await p.mouse.up()
  assert.deepEqual(await read(), moved)
  await click('place')
  await p.keyboard.press('r')
  await p.mouse.click(540, 390)
  assert.equal((await read())[0].d, 12.192)
  await p.fill('#posX', '165.321')
  await p.fill('#posZ', '115.456')
  await click('setPos')
  assert.equal((await read())[0].x, 165.321)
  await click('copy')
  await p.mouse.click(670, 480)
  assert.equal((await read()).length, 2)
  await click('undo')
  assert.equal((await read()).length, 1)
  assert.deepEqual(errors, [])
  console.log(
    'Placement, drag, invalid release, cancellation, rotation, coordinates, copy and undo OK',
  )
} finally {
  await browser.close()
}
