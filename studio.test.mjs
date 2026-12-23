import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(10000)
  const errors = []
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 180))
  })
  await p.goto(process.argv[2] || 'http://localhost:5173', {
    waitUntil: 'networkidle',
  })
  const click = (id) => p.click('#' + id)
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('kartepe-v3')))
  const shot = async (name) => {
    await p.waitForTimeout(400)
    await p.screenshot({ path: name + '.jpg' })
  }
  await shot('start')
  await click('projection')
  await click('more')
  assert.equal((await read()).B.length, 292)
  await click('bulk')
  console.log(await p.textContent('#review'))
  await shot('group')
  await click('confirmPlan')
  assert.equal((await read()).B.length, 600)
  await click('undo')
  await click('smart')
  assert.equal(await p.locator('.region').count(), 4)
  await p.waitForSelector('.stageLabel:visible')
  assert.equal(await p.locator('.stageLabel:visible').count(),4)
  await click('calculate')
  await p.waitForSelector('#confirmPlan:enabled')
  console.log(await p.textContent('#review'))
  await shot('smart')
  await click('confirmPlan')
  const saved = await read()
  assert(saved.B.every((b) => b.path?.length))
  await click('story')
  await click('run')
  await p.waitForTimeout(1100)
  await click('run')
  await shot('run')
  const progress = await p.inputValue('#scrub')
  await p.waitForTimeout(200)
  assert.equal(progress, await p.inputValue('#scrub'))
  await p.selectOption('#follow', 'load')
  await p.evaluate(() => {
    const s = document.getElementById('scrub')
    s.value = String(Math.floor(Number(s.max) * 0.32) + 0.49)
    s.dispatchEvent(new Event('input'))
  })
  await shot('lift')
  await click('nextEvent')
  await p.selectOption('#follow', 'people')
  await shot('walk')
  await click('switchScenario')
  await click('run')
  await p.waitForTimeout(350)
  await click('run')
  await click('exitPlan')
  assert.deepEqual(await read(), saved)
  await p.setViewportSize({ width: 390, height: 844 })
  await click('smart')
  await shot('phone')
  assert.deepEqual(errors, [])
  console.log('OK')
} finally {
  await browser.close()
}
