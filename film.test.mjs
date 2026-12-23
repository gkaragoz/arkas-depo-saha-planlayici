import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: process.env.FILM_BROWSER || 'chrome',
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
  if (process.env.FORCE_FORMAT_ERROR)
    await p.evaluate(() => {
      const Original = window.VideoEncoder
      window.encoderAttempts = []
      window.VideoEncoder = class extends Original {
        configure(config) {
          window.encoderAttempts.push(config.hardwareAcceleration)
          super.configure(config)
        }
        encode(frame, options) {
          if (frame.format !== 'I420') throw Error('Unnormalized input')
          if (window.encoderAttempts.length === 1 && frame.timestamp > 220000)
            throw new DOMException('Unexpected frame format', 'EncodingError')
          return super.encode(frame, options)
        }
      }
    })
  await p.evaluate(() => {
    window.captions = new Set()
    const fill = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (this.canvas.id === 'filmScreen') window.captions.add(text)
      return fill.call(this, text, ...args)
    }
  })
  await click('film')
  await p.waitForFunction(() => document.querySelector('#filmSeek')?.max > 0)
  await p.evaluate(() => window.captions.clear())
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
        posts: [
          [39, 17, 2, 101, 'fence', 8, 0.1, 0],
          [47, 21, 3, 102, 'office', 6, 3],
        ],
        measures: [
          [
            [8, 19],
            [22, 19],
            [22, 26],
          ],
        ],
        measureLabels: [['Geçiş', '']],
        areas: [
          {
            id: 1,
            label: 'Park',
            rings: [
              [
                [24, 5],
                [34, 5],
                [34, 15],
                [24, 15],
              ],
            ],
          },
          {
            id: 2,
            rings: [
              [
                [70, 22],
                [74, 22],
                [74, 27],
                [70, 27],
              ],
            ],
          },
        ],
        postLabels: { 101: 'Batı çiti' },
      }),
    ),
  })
  await p.waitForFunction(
    () => document.querySelector('#filmName').textContent === 'check.json',
  )
  await p.locator('#filmChapters button').nth(1).click()
  assert.equal(await p.inputValue('#filmSeek'), '60')
  await click('filmPlay')
  await p.waitForTimeout(500)
  await click('filmPlay')
  assert.ok(+(await p.inputValue('#filmSeek')) > 60)
  await p.locator('#filmSeek').fill('157')
  await click('filmNext')
  assert.equal(await p.inputValue('#filmSeek'), '158')
  await click('filmPrev')
  if (process.env.FILM_SHOT)
    await p.locator('#filmScreen').screenshot({ path: process.env.FILM_SHOT })
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 120000 }),
    click('filmSave'),
  ])
  const video = await (
    await import('node:fs/promises')
  ).readFile(await download.path())
  assert.equal(video.toString('ascii', 4, 8), 'ftyp')
  assert.ok(video.includes('avc1') && video.includes('mdat'))
  if (process.env.FORCE_FORMAT_ERROR)
    assert.deepEqual(await p.evaluate(() => window.encoderAttempts), [
      'no-preference',
      'prefer-software',
    ])
  const duration = await p.evaluate(
    () => (+document.querySelector('#filmSeek').max + 1) / 24,
  )
  await p.evaluate(() => {
    const i = document.createElement('input')
    i.type = 'file'
    i.id = 'verifyFile'
    document.body.append(i)
  })
  await p.setInputFiles('#verifyFile', await download.path())
  const playback = await p.evaluate(async () => {
    const v = document.createElement('video')
    v.muted = true
    v.src = URL.createObjectURL(document.querySelector('#verifyFile').files[0])
    document.body.append(v)
    try {
      await v.play()
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(Error('Playback stalled')), 8000)
        v.ontimeupdate = () => {
          if (v.currentTime > 0.15) {
            clearTimeout(t)
            resolve()
          }
        }
      })
      v.pause()
      for (const time of [v.duration / 2, v.duration - 0.1]) {
        await new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(Error('Seek stalled')), 8000)
          v.onseeked = () => {
            clearTimeout(t)
            resolve()
          }
          v.currentTime = time
        })
      }
      return [v.videoWidth, v.videoHeight, v.duration, v.error?.message || '']
    } finally {
      URL.revokeObjectURL(v.src)
      v.remove()
    }
  })
  console.log('Decoded MP4', playback)
  assert.deepEqual(playback.slice(0, 2), [1280, 720])
  assert.ok(Math.abs(playback[2] - duration) < 0.05)
  assert.equal(playback[3], '')
  const captions = await p.evaluate(() => Array.from(window.captions))
  const values = ['Geçiş 14,00 m', '7,00 m', 'Park 100,00 m²', '20,00 m²']
  for (const value of values)
    assert.ok(captions.includes(value), JSON.stringify(captions))
  assert.ok(captions.includes('Örnek') && captions.includes('Batı çiti'))
  assert.ok(
    captions.every((c) =>
      [
        ...values,
        'Örnek',
        'Batı çiti',
        'Google Maps · Yaklaşık saha referansı',
      ].includes(c),
    ),
    JSON.stringify(captions),
  )
  await click('filmExit')
  assert.deepEqual(await read(), plan)
  assert.deepEqual(errors, [])
  console.log('Presentation, JSON, timeline, MP4 and plan isolation passed')
} finally {
  await browser.close()
}
