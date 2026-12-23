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
  await click('settings')
  await click('empty')
  await click('top')
  await click('place')
  await p.mouse.click(540, 390)
  await click('lights')
  await p.selectOption('#postHeight', '8')
  await click('postAdd')
  await p.mouse.click(540, 390)
  assert.equal((await read()).posts.length, 21)
  await p.mouse.click(590, 390)
  const added = (await read()).posts
  assert.equal(added.length, 22)
  assert.deepEqual(added.at(-1).slice(2), [8, 22])
  await click('postMove')
  await p.mouse.click(610, 390)
  const moved = (await read()).posts
  assert.notEqual(moved.at(-1)[0], added.at(-1)[0])
  await click('postClose')
  await p.mouse.click(610, 390)
  assert.equal(await p.inputValue('#postList'), '22')
  await p.keyboard.press('Delete')
  assert.equal((await read()).posts.length, 21)
  await p.keyboard.press('Control+z')
  assert.deepEqual((await read()).posts, moved)
  await p.reload({ waitUntil: 'networkidle' })
  await click('lights')
  assert.equal(await p.locator('.lampBadge').count(), 22)
  const download = p.waitForEvent('download')
  await click('export')
  const path = await (await download).path()
  await p.selectOption('#postList', '1')
  await click('postDelete')
  assert.equal((await read()).posts[0][3], 2)
  assert.equal((await read()).B.length, 1)
  await click('settings')
  await p.setInputFiles('#file', path)
  await p.waitForFunction(
    () => JSON.parse(localStorage.getItem('kartepe-v3')).posts.length === 22,
  )
  assert.deepEqual((await read()).posts, moved)
  assert.deepEqual(errors, [])
  console.log(
    'Pole placement, collision, move, selection, deletion, undo and persistence passed',
  )
} finally {
  await browser.close()
}
