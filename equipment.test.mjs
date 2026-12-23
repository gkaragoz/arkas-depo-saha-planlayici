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
  p.setDefaultTimeout(6500)
  await p.goto(process.argv[2] || 'http://localhost:5173', {
    waitUntil: 'networkidle',
  })
  const click = (id) => p.click('#' + id)
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('kartepe-v3')))
  const old = {
    B: [
      {
        x: 170,
        z: 90,
        w: 6.058,
        d: 2.438,
        h: 2.591,
        y: 0,
        color: '#2864ec',
        id: 90,
      },
    ],
    k: 1,
    sample: false,
  }
  await p.evaluate(
    (q) => localStorage.setItem('kartepe-v3', JSON.stringify(q)),
    old,
  )
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual(await read(), old)
  await click('top')
  await click('panels')
  await p.click('#panelTypes button:last-child')
  await p.fill('#eqW', '3.125')
  await click('postAdd')
  await p.mouse.click(590, 390)
  const s = await read()
  assert.deepEqual(s.B, old.B)
  assert.deepEqual(s.posts.at(-1).slice(4), ['large', 3.125, 0.8])
  assert.deepEqual(
    await p.evaluate(() =>
      JSON.parse(
        localStorage.getItem(
          'kartepe-v3-before-' +
            JSON.parse(localStorage.getItem('kartepe-v3')).revision,
        ),
      ),
    ),
    old,
  )
  await p.click('#panelTypes button:first-child')
  await click('postAdd')
  await p.mouse.click(650, 390)
  assert.equal((await read()).posts.at(-1)[4], 'small')
  await p.fill('#eqH', '1.45')
  await click('eqResize')
  await p.fill('#bridgeAngle', '45')
  await click('eqResize')
  await click('postMove')
  await p.mouse.click(655, 390)
  const final = await read()
  assert.equal(final.posts.at(-1)[2], 1.45)
  assert.equal(final.posts.at(-1)[7], Math.PI / 4)
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual(await read(), final)
  await click('panels')
  assert.equal(await p.locator('#postList option').count(), 3)
  assert.deepEqual(errors, [])
  console.log('Old plan upgrade, backup, panels, resize, move and F5 passed')
} finally {
  await browser.close()
}
