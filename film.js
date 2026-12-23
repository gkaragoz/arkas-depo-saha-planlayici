import { filmPlan, fps } from './film-model.js'
import { filmView } from './film-view.js'
import { Muxer, ArrayBufferTarget } from 'mp4-muxer'
import './film.css'

const time = (n) =>
  [Math.floor(n / fps / 60), Math.floor(n / fps) % 60]
    .map((a) => String(a).padStart(2, '0'))
    .join(':')
const tick = () => new Promise((r) => setTimeout(r, 0))
export function openFilm(current) {
  if (document.getElementById('filmDialog')) return
  const dialog = document.createElement('dialog')
  dialog.id = 'filmDialog'
  dialog.innerHTML = `<header><b>Etap sunumu</b><button id="useCurrent">Mevcut plan</button><button id="filmImport">JSON seç</button><input type="file" id="filmFile" accept=".json" hidden>
 <span id="filmName"></span><select id="filmRate" aria-label="Yerleştirme temposu"><option value="0" selected>Ölçülü anlatım · 14 sn/grup</option><option value="4">Hızlı · 6 istif/sn</option><option value="6">Normal · 4 istif/sn</option><option value="12">Yavaş · 2 istif/sn</option><option value="48">İnceleme · 2 sn/istif</option></select>
 <button class="primary" id="filmSave">MP4 indir</button><button id="filmExit" aria-label="Sunumu kapat">✕</button></header>
 <canvas id="filmScreen" width="1280" height="720"></canvas>
 <section><div id="filmChapters"></div>
 <div class="filmControls"><select id="filmGroup" aria-label="İstif grubuna git"></select><button id="filmPlay">▶ Oynat</button><output id="filmTime"></output><input id="filmSeek" type="range" min="0" value="0" aria-label="Video zaman çizelgesi"><button id="filmPrev" title="Önceki kare">‹</button><button id="filmNext" title="Sonraki kare">›</button></div>
 <p id="filmStatus" role="status"></p></section>`
  document.body.append(dialog)
  dialog.showModal()
  const el = (id) => dialog.querySelector('#' + id),
    screen = el('filmScreen'),
    slider = el('filmSeek'),
    status = el('filmStatus')
  let film,
    view,
    source,
    frame = 0,
    raf = 0,
    writing = false,
    abort = false,
    version = 0
  const controls = () => dialog.querySelectorAll('button,input,select')
  function lock(on) {
    controls().forEach((b) => {
      b.disabled =
        b.id !== 'filmExit' &&
        (on ||
          (!view && !['useCurrent', 'filmImport', 'filmFile'].includes(b.id)))
    })
  }
  function seek(t) {
    frame = Math.max(0, Math.min(film.total - 1, Math.floor(t)))
    slider.value = frame
    el('filmTime').textContent = time(frame) + ' / ' + time(film.total)
    el('filmChapters')
      .querySelectorAll('button')
      .forEach((b, i) =>
        b.classList.toggle(
          'on',
          film.chapters[i].start <= frame && frame < film.chapters[i].end,
        ),
      )
    if (film.guided)
      el('filmGroup').value =
        Array.from(el('filmGroup').options).find(
          (o) => +o.value <= frame && frame < +o.dataset.end,
        )?.value || ''
    view.draw(frame)
  }
  function pause() {
    cancelAnimationFrame(raf)
    raf = 0
    el('filmPlay').textContent = '▶ Oynat'
  }
  function play() {
    if (raf) return pause()
    if (frame === film.total - 1) seek(0)
    const start = performance.now() - (frame * 1000) / fps
    el('filmPlay').textContent = 'Ⅱ Durdur'
    function loop() {
      const next = Math.floor(((performance.now() - start) * fps) / 1000)
      if (next !== frame) seek(next)
      if (frame >= film.total - 1) pause()
      else raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
  }
  function describe() {
    status.textContent =
      (film.guided
        ? film.zones.reduce((n, z) => n + z.groups.length, 0) + ' grup · '
        : '') +
      film.boxes.length +
      ' kayıt · ' +
      film.m.stacks.length +
      ' istif konumu · ' +
      film.overlapsCount +
      ' çakışan kayıt · Sunum planı değiştirmez. MP4 720p / 24 kare/sn.'
  }
  async function load(data, name) {
    pause()
    lock(true)
    status.textContent = 'Sahne hazırlanıyor…'
    const token = ++version
    try {
      const f = filmPlan(data, +el('filmRate').value)
      const next = await filmView(f, screen)
      if (token !== version) return next.dispose()
      view?.dispose()
      view = next
      film = f
      source = data
      el('filmName').textContent = name
      slider.max = f.total - 1
      const menu = el('filmGroup')
      menu.hidden = !f.guided
      menu.replaceChildren(new Option('Gruba git', ''))
      for (const c of f.chapters)
        for (const g of c.zone?.groups || []) {
          const start = c.start + 36 + (g.index - 1) * c.step
          const option = new Option(c.name + ' · Grup ' + g.index, start)
          option.dataset.end = start + c.step
          menu.append(option)
        }
      menu.onchange = () => {
        if (menu.value) {
          pause()
          seek(+menu.value + Math.round(fps * 2))
        }
      }
      el('filmChapters').replaceChildren(
        ...f.chapters.map((c) => {
          const b = document.createElement('button')
          b.textContent = c.name + (c.zone ? '  ·  ' + c.zone.items.length : '')
          b.onclick = () => {
            pause()
            seek(c.start)
          }
          return b
        }),
      )
      seek(0)
      describe()
    } catch (e) {
      status.textContent = 'Plan açılamadı. ' + e.message
    } finally {
      lock(false)
    }
  }
  function close() {
    if (writing) {
      abort = true
      return
    }
    pause()
    version++
    view?.dispose()
    dialog.close()
    dialog.remove()
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  dialog.onkeydown = (e) => {
    if (writing || !view || e.target.matches('select')) return
    if (e.code === 'Space') {
      e.preventDefault()
      play()
    }
  }
  el('filmExit').onclick = close
  el('filmPlay').onclick = play
  slider.oninput = () => {
    pause()
    seek(+slider.value)
  }
  el('filmPrev').onclick = () => {
    pause()
    seek(frame - 1)
  }
  el('filmNext').onclick = () => {
    pause()
    seek(frame + 1)
  }
  el('filmRate').onchange = () => load(source, el('filmName').textContent)
  el('useCurrent').onclick = () => load(current, 'Mevcut plan')
  el('filmImport').onclick = () => el('filmFile').click()
  el('filmFile').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    try {
      await load(
        JSON.parse((await file.text()).replace(/^\uFEFF/, '')),
        file.name,
      )
    } catch {
      status.textContent = 'JSON okunamadı. Geçerli bir saha planı seçin.'
    }
    e.target.value = ''
  }
  el('filmSave').onclick = async () => {
    pause()
    writing = true
    abort = false
    lock(true)
    el('filmExit').textContent = 'İptal'
    let encoder, error
    try {
      if (!film || !view) throw Error('Önce geçerli bir plan seçin.')
      if (!window.VideoEncoder)
        throw Error('MP4 için güncel Chrome veya Edge kullanın.')
      const config = {
        codec: 'avc1.42001f',
        width: 1280,
        height: 720,
        framerate: fps,
        bitrate: 5000000,
        latencyMode: 'quality',
        avc: { format: 'avc' },
      }
      if (!(await VideoEncoder.isConfigSupported(config)).supported)
        throw Error('Bu tarayıcı H.264 kodlamayı desteklemiyor.')
      const target = new ArrayBufferTarget()
      const mux = new Muxer({
        target,
        video: { codec: 'avc', width: 1280, height: 720, frameRate: fps },
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      })
      encoder = new VideoEncoder({
        output: (chunk, meta) => {
          try {
            mux.addVideoChunk(chunk, meta)
          } catch (e) {
            error = e
          }
        },
        error: (e) => (error = e),
      })
      encoder.configure(config)
      for (let i = 0; i < film.total; i++) {
        if (error) throw error
        if (abort) break
        if (i % 6 === 0) {
          seek(i)
          status.textContent =
            'MP4 hazırlanıyor · %' +
            Math.floor((i * 100) / film.total) +
            ' · ' +
            i +
            ' / ' +
            film.total +
            ' kare'
          await tick()
        } else view.draw(i)
        const image = new VideoFrame(screen, {
          timestamp: Math.round((i * 1e6) / fps),
          duration:
            Math.round(((i + 1) * 1e6) / fps) - Math.round((i * 1e6) / fps),
        })
        try {
          encoder.encode(image, { keyFrame: i % 48 === 0 })
        } finally {
          image.close()
        }
        while (encoder.encodeQueueSize > 8 && !error && !abort) await tick()
      }
      if (abort) {
        status.textContent = 'MP4 oluşturma iptal edildi.'
        return
      }
      await encoder.flush()
      if (error) throw error
      mux.finalize()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([target.buffer], { type: 'video/mp4' }),
      )
      a.download = 'Kartepe-Etap-Sunumu.mp4'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60000)
      seek(film.total - 1)
      status.textContent = 'MP4 hazır · ' + time(film.total) + ' · 1280 × 720'
    } catch (e) {
      status.textContent = 'Video oluşturulamadı. ' + e.message
    } finally {
      if (encoder && encoder.state !== 'closed') encoder.close()
      writing = false
      lock(false)
      el('filmExit').textContent = '✕'
    }
  }
  load(current, 'Mevcut plan')
}
