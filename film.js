import { managePresentation } from './presentation.js'
import { filmPlan, fps } from './film-model.js'
import { filmView } from './film-view.js'
import { encodeMP4 } from './film-encode.js'
import './film.css'

const time = (n) =>
  [Math.floor(n / fps / 60), Math.floor(n / fps) % 60]
    .map((a) => String(a).padStart(2, '0'))
    .join(':')
export function openFilm(current, onSettings) {
  if (document.getElementById('filmDialog')) return
  const dialog = document.createElement('dialog')
  dialog.id = 'filmDialog'
  dialog.innerHTML = `<header><b>Etap sunumu</b><button id="useCurrent">Mevcut plan</button><button id="filmImport">JSON seç</button><input type="file" id="filmFile" accept=".json" hidden>
 <span id="filmName"></span><select id="filmRate" aria-label="Yerleştirme temposu"><option value="0" selected>Perspektif · Grup yerleşimi</option><option value="4">Hızlı · 6 istif/sn</option><option value="6">Normal · 4 istif/sn</option><option value="12">Yavaş · 2 istif/sn</option><option value="48">İnceleme · 2 sn/istif</option></select>
 <button id="filmManage">Sunum yönetimi</button><button class="primary" id="filmSave">MP4 indir</button><button id="filmExit" aria-label="Sunumu kapat">✕</button></header>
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
    if (film.guided || film.cues.length)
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
        ? film.chapters.reduce(
            (n, c) => n + (c.zone?.groups?.length ?? 0) + (c.build ? 1 : 0),
            0,
          ) + ' grup · '
        : '') +
      film.cues.length +
      ' gösterim · ' +
      film.boxes.length +
      ' kayıt · ' +
      film.m.stacks.length +
      ' istif konumu · ' +
      film.overlapsCount +
      ' çakışan kayıt · MP4 720p / 24 kare/sn.'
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
      el('filmRate').hidden = !!f.cues.length && !f.chapters.some((c) => c.zone)
      slider.max = f.total - 1
      const menu = el('filmGroup')
      menu.hidden = !f.guided && !f.cues.length
      menu.replaceChildren(
        new Option(f.cues.length ? 'Etikete git' : 'Gruba git', ''),
      )
      for (const c of f.chapters)
        if (c.cue) {
          const option = new Option(c.name, c.reveal)
          option.dataset.end = c.end
          menu.append(option)
        }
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
          seek(
            +menu.value +
              (f.chapters.some((c) => c.reveal === +menu.value) ? 0 : fps * 2),
          )
        }
      }
      el('filmChapters').replaceChildren(
        ...f.chapters.map((c) => {
          const b = document.createElement('button')
          b.textContent = c.name + (c.zone ? '  ·  ' + c.zone.items.length : '')
          b.title = c.name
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
  el('filmManage').onclick = () => {
    pause()
    const external = source !== current
    managePresentation(
      source,
      (next) => {
        source.presentation = next
        if (!external) onSettings(next)
        load(source, el('filmName').textContent)
      },
      external,
    )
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
    try {
      if (!film || !view) throw Error('Önce geçerli bir plan seçin.')
      const buffer = await encodeMP4(
        screen,
        film.total,
        fps,
        (i, retry) => {
          if (i % 6 === 0) {
            seek(i)
            status.textContent =
              (retry
                ? 'Yazılımsal kodlayıcıyla yeniden deneniyor'
                : 'MP4 hazırlanıyor') +
              ' · %' +
              Math.floor((i * 100) / film.total) +
              ' · ' +
              i +
              ' / ' +
              film.total +
              ' kare'
          } else view.draw(i)
        },
        () => abort,
      )
      if (abort || !buffer) {
        status.textContent = 'MP4 oluşturma iptal edildi.'
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([buffer], { type: 'video/mp4' }))
      a.download = 'Kartepe-Etap-Sunumu.mp4'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60000)
      seek(film.total - 1)
      status.textContent = 'MP4 hazır · ' + time(film.total) + ' · 1280 × 720'
    } catch (e) {
      status.textContent = 'Video oluşturulamadı. ' + e.message
    } finally {
      writing = false
      lock(false)
      el('filmExit').textContent = '✕'
    }
  }
  load(current, 'Mevcut plan')
}
