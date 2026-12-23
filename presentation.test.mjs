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

  const b = {
    x: 150,
    z: 105,
    y: 0,
    id: 1,
    w: 12,
    d: 2.438,
    h: 2.59,
    color: '#235eff',
    stackLabel: 'İhracat',
  }
  const plan = {
    B: [
      b,
      { ...b, id: 2, z: 108 },
      { ...b, y: 2.59, id: 3, label: 'İhracat', stackLabel: undefined },
    ],
    posts: [[113, 30, 2, 3, 'office', 6, 3]],
    postLabels: { 3: 'Ofis' },
    k: 1,
    measures: [
      [
        [130, 75],
        [142, 75],
      ],
    ],
    measureLabels: [['Geçiş']],
    areas: [
      {
        id: 1,
        label: 'Depolama',
        rings: [
          [
            [200, 100],
            [210, 100],
            [210, 110],
            [200, 110],
          ],
        ],
      },
    ],
  }
  await p.evaluate(
    (s) => localStorage.setItem('kartepe-v3', JSON.stringify(s)),
    plan,
  )
  await p.reload({ waitUntil: 'networkidle' })
  await click('manageFilm')
  const rows = p.locator('#cueRows .cueRow')
  assert.equal(await rows.count(), 2)
  const name = (i) => rows.nth(i).locator('strong').textContent()
  assert.equal(await name(0), 'İhracat')
  await rows.nth(1).locator('.cueIndex').fill('1')
  await key('Enter')
  assert.equal(await name(0), 'Ofis')
  await rows.nth(0).locator('.cueDuration').fill('2.5')
  await rows.nth(0).locator('.cueDown').click()
  assert.equal(await name(1), 'Ofis')
  await rows.nth(1).locator('.cueGrip').dragTo(rows.nth(0))
  assert.equal(await name(0), 'Ofis')
  if (process.env.CUE_SHOT) await p.screenshot({ path: 'cue-panel.jpg' })
  const show = async (i) => {
    await rows.nth(i).locator('.cueFocus').click()
    await p.waitForFunction(
      (label) => document.querySelector('#cueCaption').textContent === label,
      await name(i),
    )
    assert.equal(await p.locator('.cueFocus[aria-pressed=true]').count(), 1)
    assert.equal(
      await rows.nth(i).locator('.cueFocus').getAttribute('aria-pressed'),
      'true',
    )
  }
  await show(0)
  const shot = () =>
    p.locator('#cueCanvas').evaluate((canvas) => canvas.toDataURL())
  const close = await shot()
  await click('cueWide')
  assert.notEqual(await shot(), close)
  await show(1)
  assert.notEqual(await shot(), close)
  if (process.env.CUE_SHOT) await p.screenshot({ path: 'cue-focus.jpg' })
  await p.setViewportSize({ width: 390, height: 844 })
  await show(0)
  if (process.env.CUE_SHOT) await p.screenshot({ path: 'cue-mobile.jpg' })
  assert.ok(
    await p
      .locator('#cueRows')
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  )
  await p.setViewportSize({ width: 1366, height: 768 })
  await click('cueHide')
  assert.equal(await p.locator('#cueScene').isVisible(), false)
  await click('cueSave')
  const saved = await read()
  assert.equal(saved.presentation.items[0].seconds, 2.5)
  await p.reload({ waitUntil: 'networkidle' })
  assert.deepEqual((await read()).presentation, saved.presentation)
  assert.equal(
    await p
      .locator('#sceneLabels [data-cue="post:3"]')
      .getAttribute('data-timing'),
    '1 · 2,5 sn',
  )
  assert.equal(await p.locator('#sceneLabels .cargoLabel').count(), 1)
  assert.doesNotMatch(await p.textContent('#areaOverlay'), /· 4 sn/)
  assert.doesNotMatch(await p.textContent('#measureOverlay'), /· 4 sn/)
  await click('film')
  await p.waitForFunction(() => +document.querySelector('#filmSeek')?.max > 0)
  assert.doesNotMatch(await p.textContent('#filmStatus'), /açılamadı/)
  await p.evaluate(() => {
    const ctx = document.querySelector('#filmScreen').getContext('2d')
    const fill = ctx.fillText.bind(ctx)
    window.texts = []
    ctx.fillText = (s, ...args) => {
      if (!s.includes('Google Maps')) window.texts.push([s, ...args])
      fill(s, ...args)
    }
  })
  const texts = async (frame) =>
    p.evaluate((frame) => {
      window.texts = []
      const slider = document.querySelector('#filmSeek')
      slider.value = frame
      slider.dispatchEvent(new Event('input'))
      return window.texts
    }, frame)
  for (const t of [0, 55, 60, 100000]) {
    const labels = (await texts(t)).map((a) => a[0])
    assert.ok(
      labels.includes('Depolama 100,00 m²') && labels.includes('Geçiş 12,00 m'),
      JSON.stringify(labels),
    )
  }
  const office = await texts(84)
  assert.equal(office.length, 1)
  assert.equal(office[0][0], 'Ofis')
  assert.deepEqual(await texts(143), office)
  assert.deepEqual(await texts(144), [])
  const group = await texts(168)
  assert.equal(group.length, 1)
  assert.equal(group[0][0], 'İhracat')
  assert.equal(group[0][1], 640)
  assert.deepEqual(await texts(230), group)
  if (process.env.CUE_SHOT) await p.screenshot({ path: 'cue-preview.jpg' })
  await click('filmManage')
  await show(1)
  await rows.nth(0).locator('.cueDuration').fill('5')
  await click('cueSave')
  await p.waitForFunction(
    () =>
      +document.querySelector('#filmSeek')?.max > 0 &&
      !document.querySelector('#filmSave').disabled,
  )
  assert.equal((await read()).presentation.items[0].seconds, 5)
  await click('filmExit')
  assert.deepEqual(errors, [])
  console.log(
    'Order, duration, drag, grouping, projected position, frame timing and reload passed',
  )
} finally {
  await browser.close()
}
