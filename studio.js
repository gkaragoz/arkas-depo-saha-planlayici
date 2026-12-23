import * as v from './scene.js'
import { roads, animate, vehiclePosition } from './operations.js'
import { accessible } from './routes.js'
import { dated, events } from './planning.js'
import { area, demo as example, fits, yard } from './layout.js'
import './studio.css'
const el = (id) => document.getElementById(id)
const pane = el('studio'),
  bar = el('timeline')
const click = (id, f) => (el(id).onclick = f)
const num = (id) => Number(el(id).value)
const fmt = (n) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
const field = (id, title, val, min, max, step = 1) =>
  `<label>${title}<input type="number" id="${id}" value="${val}" min="${min}" max="${max}" step="${step}" required></label>`
const btn = (id, text, ico) =>
  `<button id="${id}" title="${text}" aria-label="${text}"><i data-lucide="${ico}"></i></button>`
let api,
  page = '',
  savedTraffic,
  items = [],
  schedule = [],
  index = 0,
  progress = 0,
  playing = false,
  raf = 0,
  stamp = 0,
  previousIndex = -1,
  seed = 42
let fixedItems = [],
  source,
  lastEvent
export function active() {
  return !!page
}
export function closeStudio() {
  if (!page) return
  if (page === 'story' && el('follow')?.value !== 'yard') v.home(source.k)
  cancelAnimationFrame(raf)
  playing = false
  if (savedTraffic !== undefined) {
    v.setTraffic(savedTraffic)
    savedTraffic = undefined
  }
  page = ''
  pane.oninput = null
  document.body.classList.remove('planning', 'watching', 'minimized')
  pane.hidden = bar.hidden = true
  pane.innerHTML = bar.innerHTML = ''
  el('vehicleTag').hidden = true
  el('story').classList.remove('chosen')
  animate()
  roads([])
  v.previewGroup()
  api.update()
}
export function setup(a) {
  api = a
  click('story', () => open('story'))
  document.addEventListener('keydown', (e) => {
    if (!page) return
    if (e.key === 'Escape') closeStudio()
    else if (
      page === 'story' &&
      !['INPUT', 'BUTTON', 'SELECT'].includes(e.target.tagName) &&
      e.code === 'Space'
    ) {
      e.preventDefault()
      toggle()
    }
  })
}
function title(label, ico) {
  return `<div class="row heading"><em><i data-lucide="${ico}"></i></em><h3>${label}</h3>${btn('fold', 'Paneli daralt', 'chevron-up')}${btn('exitPlan', 'Kapat', 'x')}</div>`
}
function head() {
  click('exitPlan', closeStudio)
  click('fold', () => document.body.classList.toggle('minimized'))
  api.icons()
}
export function open(id) {
  if (page === id) {
    closeStudio()
    return
  }
  closeStudio()
  el('notice').textContent = ''
  const ctx = api.read()
  if (Number.isSafeInteger(ctx.B.at(-1)?.seed)) seed = ctx.B.at(-1).seed
  source = ctx
  api.stop()
  page = id
  pane.hidden = false
  document.body.classList.add('planning')
  el('story').classList.add('chosen')
  story(!source.B.length)
}
export function pickPoint(e) {
  const b = v.hit(e)
  if (b) inspect(b.id)
}
function stats(boxes) {
  el('count').textContent = fmt(boxes.length)
  el('percent').textContent =
    '%' +
    fmt(
      (boxes.reduce((s, q) => s + (!q.y ? q.w * q.d : 0), 0) * 100) /
        area(source.k),
    )
}
let temporary = false
function story(demo) {
  temporary = demo
  document.body.classList.add('watching')
  pane.oninput = null
  if (savedTraffic === undefined) savedTraffic = v.setTraffic(false)
  else v.setTraffic(false)
  cancelAnimationFrame(raf)
  playing = false
  const original = source.B
  const options = {
    seed,
    first: 1,
    lot: 'show',
    min: 3,
    max: 14,
  }
  if (demo) {
    const base = example().map((b) => ({
      ...b,
      x: b.x * source.k,
      z: b.z * source.k,
    }))
    items = dated(
      accessible(
        base.filter((b) => fits(b, yard(source.k), source.posts)),
        source.k,
        source.posts,
      ),
      options,
    )
  } else {
    items = accessible(original, source.k, source.posts)
    if (
      items.some(
        (b) => !Number.isFinite(b.arrival) || !Number.isFinite(b.departure),
      )
    ) {
      const ids = items.map((b) => b.id)
      dated(items, options)
      items.forEach((b, i) => (b.id = ids[i]))
    }
  }
  if (!items.length) {
    closeStudio()
    api.notice('Bu ölçekte erişilebilir rota bulunamadı.')
    return
  }
  fixedItems = items.filter((b) => !b.path)
  schedule = events(items.filter((b) => b.path))
  const routed = items.filter((b) => b.path).length
  index = demo ? Math.floor(schedule.length * 0.28) : 0
  progress = 0
  previousIndex = -1
  lastEvent = null
  pane.innerHTML =
    title('Operasyon akışı', 'play') +
    `<div class="studioBody">
 <div class="runState"><span id="runState">Hazır</span><span>${demo ? 'Örnek senaryo' : 'Plan simülasyonu'}</span></div>
 <div class="routeInfo"><b>${routed} erişilebilir</b> · ${fixedItems.length} sabit
 ${original.length ? '<button id="switchScenario">' + (demo ? 'Planıma dön' : 'Örneği izle') + '</button>' : ''}</div>
 <div id="currentJob"></div>
 <div class="two"><label>Hız<select id="speed"><option value="1">1×</option><option value="3">3×</option><option value="10">10×</option><option value="40">40×</option></select></label><label>Görünüm<select id="follow"><option value="yard">Tüm saha</option><option value="load">Aracı takip et</option><option value="people">Yaya yolu</option></select></label></div>
 <div class="sub">Konteyner hareketleri</div>
 <input type="search" id="findBox" placeholder="Numara ile ara · ör. 42">
 <div id="manifest"></div>
 <div id="detail"></div>
 <div class="safety"><b>Çalışma alanları</b>
 <div><i></i>Yaya yolu <i></i>Araç yolu <i></i>Aktif rota</div></div>
 <div class="note">${demo ? 'Geçici örnek akış. Kayıtlı plan değişmez. ' : ''}${fixedItems.length ? 'Kırmızı çerçeveli istiflere yol bulunamadı. Bu istifler sabit. ' : ''}Dört yönlü taşıyıcı ve süreler temsilidir. Manevra, yük kapasitesi ve İSG uygunluğu sahada doğrulanmalıdır.</div></div>`
  bar.hidden = false
  bar.innerHTML = `<div class="row"><div class="runbuttons">${btn('prevEvent', 'Önceki hareket', 'skip-back')}<button id="run" class="primary">Başlat</button>${btn('nextEvent', 'Sonraki hareket', 'skip-forward')}</div>
 <b id="day"></b><small id="counter"></small></div>
 <input type="range" id="scrub" min="0" max="${schedule.length}" step=".005" value="0" aria-label="Operasyon zaman çizelgesi">
 <div class="row"><small>Hareket sırası</small><small>Bekleme ve çıkışlar</small><small>${fmt(schedule.at(-1)?.at ?? 0)} gün</small></div>`
  head()
  el('vehicleTag').hidden = true
  if (original.length) click('switchScenario', () => story(!demo))
  roads(items)
  if (!schedule.length) {
    bar.hidden = true
    animate()
    v.draw(items, source.k, new Set(), new Set(items.map((b) => b.id)))
    el('currentJob').textContent =
      'Yükleme rotası bulunamadı. İstiflerin yanında araç geçişi için boşluk bırakın.'
    manifest()
    return
  }
  click('run', toggle)
  click('prevEvent', () => seek(Math.max(0, index - 1)))
  click('nextEvent', () => seek(Math.min(schedule.length, index + 1)))
  el('scrub').oninput = () => seek(num('scrub'))
  el('findBox').oninput = manifest
  el('follow').onchange = () => {
    if (el('follow').value === 'yard') v.home(source.k)
    if (el('follow').value === 'people') v.walkView(source.k)
    renderEvent()
  }
  v.home(source.k)
  manifest()
  renderEvent()
}
function manifest() {
  const needle = el('findBox').value.trim().replace('#', '')
  const sorted = items.slice().sort((a, b) => a.arrival - b.arrival)
  const visible = sorted.filter((b) => !needle || String(b.id).includes(needle))
  if (needle)
    visible.sort((a, b) => Number(b.id == needle) - Number(a.id == needle))
  el('manifest').innerHTML =
    visible
      .map(
        (b) =>
          `<button data-id="${b.id}"><b>#${b.id}</b><span>${fmt(b.arrival)} → ${fmt(b.departure)}</span><span>${b.path ? fmt(b.departure - b.arrival) + ' gün' : 'Sabit'}</span></button>`,
      )
      .join('') || 'Eşleşme yok'
  el('manifest').onclick = (e) => {
    const row = e.target.closest('button')
    if (row) inspect(+row.dataset.id)
  }
}
function inspect(id) {
  const b = items.find((a) => a.id === id)
  if (!b) return
  if (!b.path) {
    if (playing) pause()
    el('detail').textContent =
      '#' + id + ' · Erişim yok. Bu istif yerinde kalır.'
    v.home(source.k, false, b)
    return
  }
  pause()
  el('detail').innerHTML =
    `<b>#${id} · ${fmt(b.departure - b.arrival)} gün</b><div class="row"><button id="gotoIn">Girişi izle</button><button id="gotoOut">Çıkışı izle</button></div>
 <div class="row">${field('stay', 'Kalış · gün', Math.round(b.departure - b.arrival), 1, 365)}<button class="outline" id="setStay">${temporary ? 'Dene' : 'Kaydet'}</button></div></div>`
  click('setStay', () => {
    if (!el('stay').checkValidity()) return
    const end = b.arrival + num('stay')
    const same = items.filter((a) => a.x === b.x && a.z === b.z && a !== b)
    if (
      same.some((a) =>
        a.y < b.y ? end > a.departure + 1e-7 : end < a.departure - 1e-7,
      )
    ) {
      api.notice('Üstteki konteyner alttakinden sonra çıkamaz.')
      return
    }
    b.days = num('stay')
    b.departure = end
    if (!temporary) {
      source.B = items.map((a) => ({ ...a }))
      api.save(source.B, source.k, true)
      roads(items)
    }
    schedule = events(items.filter((b) => b.path))
    previousIndex = -1
    seek(schedule.findIndex((e) => e.b === b && !e.incoming))
    manifest()
    inspect(id)
  })
  for (const [button, incoming] of [
    ['gotoIn', true],
    ['gotoOut', false],
  ])
    click(button, () => {
      el('follow').value = 'load'
      seek(schedule.findIndex((e) => e.b === b && e.incoming === incoming))
      toggle()
    })
}
function seek(n) {
  pause()
  index = Math.floor(n)
  progress = n - index
  renderEvent()
}
function pause() {
  playing = false
  cancelAnimationFrame(raf)
  v.setTraffic(false)
  el('run').textContent = index === schedule.length ? 'Tekrar' : 'Başlat'
  el('runState').textContent =
    index === schedule.length ? 'Tamamlandı' : 'Duraklatıldı'
}
function toggle() {
  if (!schedule.length) return
  if (playing) {
    pause()
    return
  }
  if (index >= schedule.length) seek(0)
  playing = true
  v.setTraffic(true)
  el('runState').textContent = 'Çalışıyor'
  el('run').textContent = 'Duraklat'
  stamp = performance.now()
  raf = requestAnimationFrame(tick)
}
function tick(now) {
  if (!playing) return
  const b = schedule[index]?.b
  progress +=
    ((now - stamp) * num('speed')) /
    (b?.path ? 5000 + Math.min(8000, b.length * 25) : 1600)
  stamp = now
  if (progress >= 1) {
    index = Math.min(schedule.length, index + Math.floor(progress))
    progress %= 1
  }
  renderEvent()
  if (index === schedule.length) pause()
  else raf = requestAnimationFrame(tick)
}
function renderEvent() {
  const ev = schedule[index],
    b = ev?.b
  const t = ev?.at ?? schedule.at(-1).at
  const changed = index !== previousIndex
  if (changed) {
    previousIndex = index
    const present = new Set(fixedItems)
    for (let i = 0; i < index; i++) {
      const e = schedule[i]
      if (e.incoming) present.add(e.b)
      else present.delete(e.b)
    }
    present.delete(b)
    v.draw(
      [...present],
      source.k,
      new Set(),
      new Set(fixedItems.map((b) => b.id)),
    )
    stats([...present])
    el('counter').textContent =
      Math.min(index + 1, schedule.length) +
      ' / ' +
      schedule.length +
      ' hareket'
    el('day').textContent = 'Gün ' + fmt(t)
  }
  animate(ev, progress)
  el('scrub').value = index === schedule.length ? index : index + progress
  const stage = !ev
    ? 'Tamamlandı'
    : !b.path
      ? 'İstif hareketi'
      : progress < 0.38
        ? 'Sahaya giriş'
        : progress < 0.7
          ? ev.incoming
            ? 'Yük bırakılıyor'
            : 'Yük alınıyor'
          : 'Dönüş yolu'
  if (changed || lastEvent !== stage) {
    lastEvent = stage
    el('currentJob').innerHTML = ev
      ? `<small>${stage}</small><strong>#${b.id} · ${ev.incoming ? 'Giriş' : 'Çıkış'}</strong>
 <div>${Math.round(b.y / b.h) + 1}. kat · ${fmt(b.departure - b.arrival)} gün kalış${b.path ? ' · ' + b.length + ' m' : ''}</div>`
      : '<strong>Operasyon tamamlandı</strong>'
  }
  if (ev && el('follow').value === 'load') v.followVehicle(vehiclePosition())
  const tag = el('vehicleTag')
  tag.hidden = !ev || el('follow').value !== 'yard'
  if (ev) {
    tag.textContent = 'YT-01 · #' + b.id
    v.locate(tag, vehiclePosition())
  }
}
