import { stageNames } from './survey.js'
import * as v from './scene.js'
import { roads, animate, vehiclePosition } from './operations.js'
import { optimise, accessible } from './routes.js'
import { block, respace, dated, events } from './planning.js'
import { area } from './layout.js'
import { stacks } from './group.js'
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
  preview,
  point,
  items = [],
  schedule = [],
  index = 0,
  progress = 0,
  playing = false,
  raf = 0,
  stamp = 0,
  previousIndex = -1,
  staticList = [],
  seed = 42,
  job = 0
let fixedItems = [],
  source,
  selection,
  lastEvent
let previousRegions
export function active() {
  return !!page
}
export function closeStudio() {
  if (!page) return
  if (page === 'smart') {
    v.highlightStages()
    if (previousRegions !== el('regions').classList.contains('on'))
      el('regions').click()
  }
  if (page === 'story' && el('follow')?.value !== 'yard') v.home(source.k)
  job++
  cancelAnimationFrame(raf)
  playing = false
  if (savedTraffic !== undefined) {
    v.setTraffic(savedTraffic)
    savedTraffic = undefined
  }
  page = ''
  preview = null
  point = null
  pane.oninput = null
  document.body.classList.remove('planning', 'watching', 'minimized')
  pane.hidden = bar.hidden = true
  pane.innerHTML = bar.innerHTML = ''
  el('vehicleTag').hidden = true
  for (const id of ['bulk', 'smart', 'story']) el(id).classList.remove('chosen')
  animate()
  roads([])
  v.previewGroup()
  api.update()
}
export function setup(a) {
  api = a
  for (const id of ['bulk', 'smart', 'story']) click(id, () => open(id))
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
  selection = ctx.group
  source = ctx
  api.stop()
  page = id
  pane.hidden = false
  document.body.classList.add('planning')
  el(id === 'space' ? 'bulk' : id).classList.add('chosen')
  if (id === 'story') {
    story(!source.B.length)
    return
  }
  if (id === 'space') {
    spacing()
    return
  }
  const smart = id === 'smart'
  pane.innerHTML =
    title(
      smart ? 'Akıllı dizim' : 'Toplu yerleştir',
      smart ? 'sparkles' : 'grid-2x2',
    ) +
    `<div class="studioBody">
 <div class="two"><label>Konteyner<select id="size"><option value="20">20′ DC</option><option value="40">40′ DC</option><option value="hc">40′ HC</option><option value="custom">Panel ölçüsü</option></select></label>
 <label>Yön<select id="direction"><option value="0">Yatay · 0°</option><option value="1">Dikey · 90°</option></select></label></div>
 <div class="trio">${field('rows', 'Sıra', 10, 1, 100)}${field('cols', 'Sütun', 20, 1, 100)}${field('levels', 'Kat', 3, 1, 6)}</div>
 <div class="two">${field('gx', 'Sütun arası · m', ctx.g, 0, 20, 0.001)}${field('gz', 'Sıra arası · m', ctx.g, 0, 20, 0.001)}</div>
 ${
   smart
     ? `<div class="sub">Yerleşim etapları</div>
 <div class="chips">${stageNames.map((n, i) => '<label><input class="region" type="checkbox" checked value="' + i + '">' + n + '</label>').join('')}</div>
 <div class="two">${field('lane', 'Koridor · m', 11, 10, 22, 0.1)}<div class="seed">${field('seed', 'Seed', seed, 1, 999999)}${btn('reroll', 'Yeni seed', 'shuffle')}</div></div>`
     : ''
 }
 <div class="two">${field('minDay', 'En kısa kalış · gün', 3, 1, 365)}${field('maxDay', 'En uzun · gün', 14, 1, 365)}</div>
 <label class="check"><input id="replacePlan" type="checkbox" ${ctx.sample ? 'checked' : ''}>Mevcut planı değiştir (${ctx.B.length} adet)</label>
 <div class="report" id="review"></div>
 ${smart ? '<button class="full outline" id="calculate">Düzenleri karşılaştır</button>' : ''}
 <button class="primary full" id="confirmPlan" disabled>Yerleştir</button>
 <div class="note">${smart ? 'Sıra × sütun × kat hedef adedi belirler. 4. etapta giriş boş kalır. 16 düzen arasından önce kapasite, sonra kısa taşıma yolu seçilir.' : 'Blok merkezini değiştirmek için sahaya tıklayın. Araç koridoru için Akıllı diz seçeneğini kullanın.'}</div>
 <button class="full outline" id="reflow">Mevcut aralıkları düzenle</button>
 </div>`
  head()
  if (smart) {
    previousRegions = el('regions').classList.contains('on')
    if (!previousRegions) el('regions').click()
    el('size').value = '40'
    click('reroll', () => {
      el('seed').value = 1 + Math.floor(Math.random() * 999999)
      calculate()
    })
    click('calculate', calculate)
  }
  click('reflow', () => open('space'))
  pane.oninput = () => {
    job++
    compute(false)
  }
  click('confirmPlan', () => {
    if (!preview?.ok) return
    const list = dated(preview.list, preview.o)
    const all = [...staticList, ...list]
    const k = ctx.k
    closeStudio()
    api.save(all, k, true)
    api.notice(fmt(list.length) + ' konteyner yerleştirildi · Simülasyon hazır')
  })
  compute(false)
}
function settings() {
  const smart = page === 'smart'
  if ([...pane.querySelectorAll('input')].some((a) => !a.checkValidity()))
    return
  const kind = el('size').value
  let w = kind === '20' ? 6.058 : 12.192,
    d = 2.438,
    h = kind === 'hc' ? 2.896 : 2.591
  if (kind === 'custom') {
    w = Math.max(source.t.w, source.t.d)
    d = Math.min(source.t.w, source.t.d)
    h = source.t.h
  }
  if (num('direction')) [w, d] = [d, w]
  const rows = num('rows'),
    cols = num('cols'),
    levels = num('levels'),
    total = rows * cols * levels
  const first = staticList.reduce((s, b) => Math.max(s, b.id + 1), 1)
  return {
    rows,
    cols,
    levels,
    total,
    t: { w, d, h, color: source.t.color },
    gx: num('gx'),
    gz: num('gz'),
    min: num('minDay'),
    max: num('maxDay'),
    seed: smart ? num('seed') : seed,
    lane: smart ? num('lane') : 0,
    zones: [...pane.querySelectorAll('.region:checked')].map((a) => +a.value),
    first,
    lot: 'plan-' + first,
  }
}
function report(s, warning = false) {
  el('review').classList.toggle('warn', warning)
  el('review').innerHTML = s
}
function compute(calc) {
  const smart = page === 'smart'
  preview = null
  staticList = el('replacePlan').checked ? [] : source.B
  const o = settings(),
    k = source.k
  el('confirmPlan').disabled = true
  el('confirmPlan').textContent = 'Yerleştir'
  v.draw(staticList, k, new Set())
  v.previewGroup()
  roads([])
  stats(staticList)
  if (
    !o ||
    o.max < o.min ||
    [o.t.w, o.t.d, o.t.h].some((n) => !(n >= 1 && n <= 50))
  )
    return report(
      'Ölçüleri, gün aralığını ve sayı sınırlarını kontrol edin.',
      true,
    )
  if (o.total + staticList.length > 5000)
    return report('Tek planda en fazla 5.000 konteyner destekleniyor.', true)
  if (smart) {
    seed = o.seed
    v.highlightStages(o.zones)
    if (!o.zones.length) return report('En az bir etap seçin.', true)
    if (
      Math.max(o.t.w, o.t.d) < 5 ||
      Math.min(o.t.w, o.t.d) > 2.6 ||
      o.t.h > 3 ||
      o.levels > 4 ||
      Math.max(o.t.w, o.t.d) > 12.2
    )
      return report(
        'Araç modeli 5–12,2 m uzunluk, en çok 2,6 m genişlik, 3 m yükseklik ve 4 kat için tanımlı.',
        true,
      )
    if (!calc)
      return report(
        '<strong>' +
          fmt(o.total) +
          ' hedef</strong>Turkuaz şeritler araç için ayrılan alanı gösterecek.',
      )
    const list = optimise(o, staticList, k)
    if (!list.length)
      return report(
        'Erişilebilir konum bulunamadı. Alanı genişletin veya mevcut planı değiştirmeyi seçin.',
        true,
      )
    const avg = list.reduce((s, b) => s + b.length, 0) / list.length
    preview = { ok: true, list, o }
    v.draw([...staticList, ...list], k, new Set())
    roads(list)
    stats([...staticList, ...list])
    report(
      '<strong>' +
        fmt(list.length) +
        ' / ' +
        fmt(o.total) +
        ' yerleşti</strong>' +
        '<div class="two">' +
        stageNames
          .map((a, i) => '<span>'+a + ' · ' + list.filter((b) => b.region === i).length+'</span>')
          .join('') +
        '</div>Ortalama tek yön ' +
        fmt(avg) +
        ' m' +
        (list.length < o.total
          ? '<br>' + fmt(o.total - list.length) + ' adet açıkta kalıyor.'
          : ''),
      list.length < o.total,
    )
  } else {
    const width = o.cols * (o.t.w + o.gx) - o.gx,
      depth = o.rows * (o.t.d + o.gz) - o.gz
    if (!point) point = { x: 190 * k, z: 148 * k }
    const result = block(o, point.x, point.z, staticList, k)
    preview = { ...result, o }
    v.previewGroup(result.list, result.ok)
    if (result.ok) stats([...staticList, ...result.list])
    report(
      '<strong>' +
        fmt(o.total) +
        ' adet · ' +
        fmt(width) +
        ' × ' +
        fmt(depth) +
        ' m</strong>' +
        (result.ok
          ? 'Uygun blok · merkez X ' + fmt(point.x) + ' / Z ' + fmt(point.z)
          : 'Sınır, direk veya konteyner çakışması. Merkezi değiştirin ya da Akıllı diz kullanın.'),
      !result.ok,
    )
  }
  el('confirmPlan').disabled = !preview.ok
  el('confirmPlan').textContent =
    fmt(preview.list.length) + ' konteyneri yerleştir'
}
function calculate() {
  const ticket = ++job
  report('Koridorlar ve yükleme yolları hesaplanıyor…')
  el('confirmPlan').disabled = true
  setTimeout(() => {
    if (ticket === job) compute(true)
  }, 50)
}
export function pickPoint(e) {
  if (page === 'bulk') {
    const p = v.floorPoint(e)
    if (!p) return
    point = {
      x: Math.round(p.x * 1000) / 1000,
      z: Math.round(p.z * 1000) / 1000,
    }
    compute(false)
  } else if (page === 'story') {
    const b = v.hit(e)
    if (b) inspect(b.id)
  }
}
function spacing() {
  const { B, k, g } = source
  pane.innerHTML =
    title('Aralıkları düzenle', 'grid-2x2') +
    `<div class="studioBody"><label>Uygulanacak grup<select id="scope"><option value="all">Tüm plan · ${B.length} adet</option>${selection.length ? '<option value="selection" selected>Seçili istifler</option>' : ''}</select></label>
 <div class="two">${field('gx', 'Sütun arası · m', g, 0, 20, 0.001)}${field('gz', 'Sıra arası · m', g, 0, 20, 0.001)}</div>
 <div class="report" id="review"></div>
 <button class="primary full" id="saveSpace">Aralıkları uygula</button><div class="note">Boşluklar blok bazında güncellenir. Örnek bloklar engelden kaçınmak için en fazla 8 m ötelenebilir. Değişiklik sonrası araç yollarını yenilemek için akıllı dizimi tekrarlayın.</div></div>`
  head()
  function refresh() {
    const target = el('scope').value === 'all' ? B : stacks(B, selection)
    const list =
      target.length && el('gx').checkValidity() && el('gz').checkValidity()
        ? respace(B, target, num('gx'), num('gz'), k)
        : null
    v.draw(list || B, k, new Set(target.map((a) => a.id)))
    v.refresh()
    report(
      list
        ? target.length + ' konteyner · önizleme hazır'
        : 'Uygun düzen bulunamadı. Daha küçük bir grup veya boşluk seçin.',
      !list,
    )
    el('saveSpace').disabled = !list
    click('saveSpace', () => {
      closeStudio()
      api.save(list, k, false)
    })
  }
  pane.oninput = refresh
  refresh()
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
    t: { w: 12.192, d: 2.438, h: 2.591 },
    min: 3,
    max: 14,
    zones: [0, 1, 2, 3],
    gx: 0.5,
    gz: 0.5,
    lane: 11,
    total: 240,
    levels: 3,
  }
  if (demo) {
    items = dated(optimise(options, [], source.k), options)
  } else {
    items = accessible(original, source.k)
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
      'Yükleme rotası bulunamadı. Akıllı diz ile koridor açın veya örneği izleyin.'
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
