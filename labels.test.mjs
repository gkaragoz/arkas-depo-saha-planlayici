import { readFile } from 'node:fs/promises'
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
  await click('labels')
  await p.fill('#containerLabel', 'İhracat 1')
  await p.fill('#stackLabel', 'Üst istif')
  await click('saveLabels')
  assert.equal((await read()).B[0].label, 'İhracat 1')
  await click('stack')
  assert.equal((await read()).B[1].label, undefined)
  await click('labels')
  assert.equal(await p.inputValue('#stackLabel'), 'Üst istif')
  await p.fill('#containerLabel', 'İhracat 2')
  await click('saveLabels')
  await p.selectOption('#layer', '1')
  await key('Delete')
  const saved = await read()
  assert.equal(saved.B.length, 1)
  assert.equal(saved.B[0].stackLabel, 'Üst istif')
  assert.equal(saved.B[0].label, 'İhracat 2')
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual(await read(), saved)
  await click('satellite')
  await p.waitForFunction(
    () => !document.querySelector('#satOpacity').disabled,
    null,
    { timeout: 20000 },
  )
  assert.equal(await p.textContent('#satState'), '%100')
  await click('objects')
  assert.equal(await p.getAttribute('#objects', 'aria-pressed'), 'false')
  assert.equal(await p.isVisible('#traffic'), false)
  assert.equal(await p.getAttribute('#satellite', 'aria-pressed'), 'true')
  await click('objects')
  assert.equal(await p.isVisible('#traffic'), true)
  assert.deepEqual(await read(), saved)
  await p.fill('#satOpacity', '44')
  assert.equal(await p.textContent('#satState'), '%44')
  const [aerial] = await Promise.all([
    p.waitForEvent('download', { timeout: 30000 }),
    click('pdf'),
  ])
  assert.ok((await readFile(await aerial.path())).includes('/DCTDecode'))
  await click('satellite')
  assert.equal(await p.isVisible('#satOptions'), false)
  assert.deepEqual(await read(), saved)
  const [d] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    click('pdf'),
  ])
  assert.equal(await d.failure(), null)
  assert.ok(!(await readFile(await d.path())).includes('/DCTDecode'))
  assert.deepEqual(errors, [])
  console.log('Labels, stack transfer, reload, imagery and PDF passed')
} finally {
  await browser.close()
}
