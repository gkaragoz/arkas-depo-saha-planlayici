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
  await click('ruler')
  const mark = async (x, y) => {
    await p.mouse.move(x, y)
    await p.mouse.click(x, y)
  }
  await mark(540, 390)
  await mark(720, 390)
  await mark(720, 490)
  await mark(520, 490)
  const first = (await read()).measures
  assert.equal(first[0].length, 4)
  await key('Enter')
  await p.fill('#measureLabel', 'Cephe')
  await click('measureLabelSave')
  await p.locator('.measurePart button:first-child').nth(1).click()
  await p.fill('#measureLabel', 'Koridor')
  await click('measureLabelSave')
  await click('measureLabelDelete')
  assert.deepEqual((await read()).measureLabels[0], ['Cephe', '', 'Cephe'])
  await p.fill('#measureLabel', 'Koridor')
  await click('measureLabelSave')
  assert.deepEqual((await read()).measureLabels[0], [
    'Cephe',
    'Koridor',
    'Cephe',
  ])
  await click('measureNew')
  await mark(520, 490)
  await mark(420, 420)
  await click('measureEnd')
  const plan = await read()
  assert.equal(plan.measures.length, 2)
  assert.deepEqual(plan.measures[0][3], plan.measures[1][0])
  await p.waitForSelector('#measureOverlay text')
  assert.equal(await p.locator('#measureOverlay text').count(), 4)
  await p.screenshot({ path: 'ruler-check.jpg' })
  await click('measureClose')
  await click('projection')
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual(await read(), plan)
  assert.equal(await p.locator('#measureOverlay text').count(), 4)
  await click('ruler')
  const label = await p.locator('#measureOverlay text').nth(1).boundingBox()
  await p.mouse.click(label.x + label.width / 2, label.y + label.height / 2)
  await p.waitForSelector('.measurePart.current')
  await key('Delete')
  assert.equal((await read()).measures.length, 3)
  assert.deepEqual((await read()).measureLabels, [['Cephe'], ['Cephe'], ['']])
  await key('Control+z')
  assert.deepEqual((await read()).measures, plan.measures)
  await p.locator('.measureRow').last().locator('button:last-child').click()
  assert.deepEqual((await read()).measures, first)
  await p.click('.measureRow button:nth-child(2)')
  await mark(460, 530)
  assert.equal((await read()).measures[0].length, 5)
  await click('measureBack')
  assert.deepEqual((await read()).measures, first)
  await click('measureHide')
  await p.waitForSelector('#measureOverlay text', { state: 'detached' })
  await click('measureHide')
  await p.waitForSelector('#measureOverlay text')
  const [pdf] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    click('pdf'),
  ])
  assert.equal(await pdf.failure(), null)
  if (process.env.RULER_PDF) await pdf.saveAs(process.env.RULER_PDF)
  await click('measureClose')
  await click('bounds')
  const vertices = await p.locator('.vertex').evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect()
      return [x + width / 2, y + height / 2]
    }),
  )
  const { bounds } = await read()
  await click('exitBounds')
  await click('ruler')
  for (const i of [1, 2, 8, 1]) await mark(...vertices[i])
  const loop = (await read()).measures.at(-1)
  assert.deepEqual(loop, [bounds[1], bounds[2], bounds[8], bounds[1]])
  assert.equal(await p.isDisabled('#measureEnd'), true)
  assert.deepEqual(errors, [])
  console.log(
    'Ruler chains, persistence, split, deletion, undo, extend and PDF passed',
  )
} finally {
  await browser.close()
}
