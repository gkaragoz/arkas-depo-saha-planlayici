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
  await click('place')
  await p.mouse.click(540, 390)
  const arrow = p.locator('.copyHandle[data-axis=x][data-sign="1"]')
  const drag = async (offsets, cancel = false) => {
    const b = await arrow.boundingBox()
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2
    await p.mouse.move(x, y)
    await p.mouse.down()
    for (const dx of offsets) await p.mouse.move(x + dx, y, { steps: 3 })
    if (cancel) await key('Escape')
    await p.mouse.up()
  }
  await drag([115, 60])
  let boxes = (await read()).B
  assert.equal(boxes.length, 3)
  const g = +(await p.inputValue('#gap'))
  assert(Math.abs(boxes[1].x - boxes[0].x - boxes[0].w - g) < 1e-6)
  await drag([-30])
  assert.equal((await read()).B.length, 2)
  await drag([60], true)
  assert.equal((await read()).B.length, 2)
  await key('Control+c')
  await key('Control+v')
  await p.mouse.click(540, 475)
  assert.equal((await read()).B.length, 3)
  await key('Control+a')
  await key('Control+c')
  await key('Control+v')
  await p.mouse.move(660, 420)
  await p.mouse.click(660, 420)
  assert.equal((await read()).B.length, 6)
  await key('Control+z')
  assert.equal((await read()).B.length, 3)
  assert.deepEqual(errors, [])
  console.log('Arrow drag, shrink, cancel and single/group clipboard passed')
} finally {
  await browser.close()
}
