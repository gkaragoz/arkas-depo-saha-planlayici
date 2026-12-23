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
    console.error(e)
    errors.push(e)
  })
  p.setDefaultTimeout(7000)
  await p.goto(process.argv[2] || 'http://localhost:5173', {
    waitUntil: 'networkidle',
  })
  const click = (id) => p.click('#' + id)
  const key = (s) => p.keyboard.press(s)
  const read = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('kartepe-v3')).B)
  await click('settings')
  await click('empty')
  await click('top')
  await click('place')
  await p.mouse.click(540, 390)
  await click('stack')
  await click('stack')
  const before = await read()
  assert.equal(before.length, 3)
  await p.selectOption('#layer', '2')
  await key('Delete')
  assert.deepEqual(
    (await read()).map((a) => [a.id, a.y]),
    [
      [1, 0],
      [3, 2.591],
    ],
  )
  await key('Control+z')
  assert.deepEqual(await read(), before)
  await p.mouse.click(540, 390)
  await p.selectOption('#layer', '1')
  await click('delete')
  assert.deepEqual(
    (await read()).map((a) => [a.id, a.y]),
    [
      [2, 0],
      [3, 2.591],
    ],
  )
  await click('undo')
  await click('place')
  await p.mouse.click(635, 479)
  const all = await read()
  assert.equal(all.length, 4)
  await p.keyboard.down('Shift')
  await p.mouse.click(540, 390)
  await p.keyboard.up('Shift')
  assert.match(await p.textContent('#delete'), /Seçilileri sil/)
  await click('labels')
  assert.equal(await p.locator('#stackLabelActions button').count(), 0)
  await p.fill('#stackLabel', 'Ortak')
  await p.fill('#containerLabel', 'Kişisel')
  await click('saveLabels')
  const tagged = await read()
  assert.equal(tagged.filter((b) => b.stackLabel).length, 2)
  await key('Escape')
  await p.mouse.click(540, 390)
  await click('labels')
  const remove = p.locator('#stackLabelActions button')
  assert.equal(await remove.count(), 2)
  await remove.last().click()
  assert.equal((await read()).filter((b) => b.stackLabel).length, 0)
  assert.equal((await read()).filter((b) => b.label).length, 2)
  assert.equal((await read()).length, 4)
  await click('undo')
  assert.deepEqual(await read(), tagged)
  await p.mouse.click(540, 390)
  await click('labels')
  await remove.first().click()
  assert.equal((await read()).filter((b) => b.stackLabel).length, 1)
  await click('undo')
  await click('undo')
  assert.deepEqual(await read(), all)
  await p.mouse.click(635, 479)
  await p.keyboard.down('Shift')
  await p.mouse.click(540, 390)
  await p.keyboard.up('Shift')
  await p.screenshot({ path: 'deletion.jpg' })
  await click('delete')
  assert.deepEqual(
    (await read()).map((a) => a.id),
    [1, 2],
  )
  await click('undo')
  await p.keyboard.down('Shift')
  await p.mouse.move(492, 360)
  await p.mouse.down()
  await p.mouse.move(580, 420, { steps: 4 })
  await p.mouse.up()
  await p.keyboard.up('Shift')
  await key('Delete')
  assert.deepEqual(
    (await read()).map((a) => a.id),
    [4],
  )
  await click('undo')
  await key('Control+a')
  await key('Delete')
  await p.waitForSelector('#confirmClear:visible')
  await key('Escape')
  assert.deepEqual(await read(), all)
  await click('clearAll')
  await click('confirmRemove')
  assert.equal((await read()).length, 0)
  await click('undo')
  assert.deepEqual(await read(), all)
  await click('redo')
  assert.equal((await read()).length, 0)
  await p.reload({ waitUntil: 'networkidle' })
  assert.equal(await p.textContent('#count'), '0')
  assert.deepEqual(errors, [])
  console.log(
    'OK: single, middle, bottom, Shift, marquee, all, cancel, undo/redo and reload',
  )
} finally {
  await browser.close()
}
