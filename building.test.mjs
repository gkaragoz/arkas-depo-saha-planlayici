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
  await click('buildings')
  await p.fill('#floorCount', '3.5')
  await click('postAdd')
  assert.ok(await p.isVisible('#postList'))
  await p.fill('#floorCount', '4')
  await p.fill('#eqH', '3.25')
  await click('postAdd')
  await p.mouse.click(650, 390)
  const last = async () => (await read()).posts.at(-1)
  assert.deepEqual((await last()).slice(4), ['building', 12, 8, 0, 4])
  assert.equal((await last())[2], 13)
  await click('turnRight')
  assert.equal((await last())[7], Math.PI / 2)
  await p.fill('#floorCount', '6')
  await click('eqResize')
  assert.equal((await last())[2], 19.5)
  await click('postMove')
  await p.mouse.click(685, 410)
  const saved = await last()
  assert.equal(saved[8], 6)
  await click('postFocus')
  await p.waitForTimeout(500)
  if (process.env.BUILDING_SHOT)
    await p.screenshot({ path: process.env.BUILDING_SHOT })
  await p.reload({ waitUntil: 'networkidle' })
  await click('buildings')
  await p.selectOption('#postList', String(saved[3]))
  assert.equal(await p.inputValue('#floorCount'), '6')
  assert.equal(await p.inputValue('#eqH'), '3.25')
  const [pdf] = await Promise.all([
    p.waitForEvent('download', { timeout: 25000 }),
    click('pdf'),
  ])
  assert.equal(await pdf.failure(), null)
  await click('postDelete')
  assert.notEqual((await last())?.[4], 'building')
  await key('Control+z')
  assert.deepEqual(await last(), saved)
  assert.deepEqual(errors, [])
  console.log(
    'Building placement, floors, rotation, move, reload, PDF and undo passed',
  )
} finally {
  await browser.close()
}
