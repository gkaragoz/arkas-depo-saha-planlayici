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
  await p.fill('#roadWidth', '5.25')
  await click('postAdd')
  await p.mouse.click(520, 390)
  await p.mouse.click(590, 410)
  await p.mouse.click(630, 430)
  await key('Escape')
  const s = await read()
  assert.equal(s.posts.filter((a) => a[4] === 'road').length, 2)
  assert.equal(s.posts.at(-1)[6], 5.25)
  await click('offices')
  await p.fill('#eqW', '8')
  await click('postAdd')
  await p.mouse.click(555, 400)
  assert.deepEqual(await read(), s)
  await p.mouse.click(580, 470)
  const result = await read()
  assert.equal(result.posts.at(-1)[4], 'office')
  assert.equal(result.posts.at(-1)[5], 8)
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual(await read(), result)
  await click('lanes')
  assert.equal(await p.locator('#postList option').count(), 3)
  assert.deepEqual(errors, [])
  console.log('Road chaining, office dimensions, obstacles and reload passed')
} finally {
  await browser.close()
}
