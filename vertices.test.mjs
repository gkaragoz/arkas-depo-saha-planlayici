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
  await click('bounds')
  const nodes = p.locator('.vertex')
  const center = async (i) => {
    const b = await nodes.nth(i).boundingBox()
    return [b.x + b.width / 2, b.y + b.height / 2]
  }
  const edge = async (i, j, f = 0.5) => {
    await p.waitForTimeout(180)
    const a = await center(i),
      b = await center(j)
    const x = a[0] + (b[0] - a[0]) * f,
      y = a[1] + (b[1] - a[1]) * f
    await p.mouse.move(x, y)
    await p.locator('#insertVertex').waitFor({ state: 'visible' })
    return [x, y]
  }
  const init = await read()
  const xy = await edge(2, 3, 0.22)
  await p.screenshot({ path: 'addnode.jpg' })
  await p.mouse.click(...xy)
  assert.equal(await nodes.count(), 11)
  assert.equal(await nodes.nth(3).getAttribute('aria-pressed'), 'true')
  const added = await read()
  assert.deepEqual(added.bounds[4], init.bounds[3])
  await p.waitForTimeout(150)
  await p.mouse.move(...(await center(3)))
  await p.mouse.down()
  await p.mouse.move(xy[0] - 9, xy[1] + 14, { steps: 4 })
  await p.mouse.up()
  const moved = await read()
  assert.notDeepEqual(moved.bounds[3], added.bounds[3])
  await key('Delete')
  assert.deepEqual((await read()).bounds, init.bounds)
  await key('Control+z')
  assert.deepEqual((await read()).bounds, moved.bounds)
  await nodes.nth(3).click()
  await click('deleteVertex')
  assert.deepEqual((await read()).bounds, init.bounds)
  await edge(9, 0)
  await p.locator('#insertVertex b').click()
  assert.equal((await read()).bounds.length, 11)
  await p.selectOption('#shapeSelect', '1')
  await edge(0, 1)
  await click('insertVertex')
  assert.equal((await read()).stages[1].length, 5)
  const saved = await read()
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual(await read(), saved)
  await click('bounds')
  assert.equal(await nodes.count(), 11)
  await p.selectOption('#shapeSelect', '1')
  assert.equal(await nodes.count(), 5)
  await nodes.nth(1).click()
  await key('Delete')
  assert.equal((await read()).stages[1].length, 4)
  assert.deepEqual(errors, [])
  console.log(
    'Vertex hover, diagonal and closing edges, move, Del, undo, stage edits and reload passed',
  )
} finally {
  await browser.close()
}
