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
  const plan = await read()
  await click('film')
  await p.waitForFunction(() => document.querySelector('#filmSeek')?.max > 0)
  await p.setInputFiles('#filmFile', {
    name: 'check.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        B: [
          {
            x: 16,
            z: 12,
            w: 12.192,
            d: 2.438,
            h: 2.896,
            color: '#2858df',
            id: 12,
            y: 0,
            label: 'Örnek',
          },
        ],
        k: 1,
      }),
    ),
  })
  await p.waitForFunction(
    () => document.querySelector('#filmName').textContent === 'check.json',
  )
  await p.locator('#filmChapters button').nth(1).click()
  assert.equal(await p.inputValue('#filmSeek'), '96')
  await click('filmPlay')
  await p.waitForTimeout(500)
  await click('filmPlay')
  assert.ok(+(await p.inputValue('#filmSeek')) > 96)
  await p.locator('#filmSeek').fill('157')
  await click('filmNext')
  assert.equal(await p.inputValue('#filmSeek'), '158')
  await click('filmPrev')
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 120000 }),
    click('filmSave'),
  ])
  const video = await (
    await import('node:fs/promises')
  ).readFile(await download.path())
  assert.equal(video.toString('ascii', 4, 8), 'ftyp')
  assert.ok(video.includes('avc1') && video.includes('mdat'))
  await click('filmExit')
  assert.deepEqual(await read(), plan)
  assert.deepEqual(errors, [])
  console.log('Presentation, JSON, timeline, MP4 and plan isolation passed')
} finally {
  await browser.close()
}
