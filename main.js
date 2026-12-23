import { stacks, transform, overlap } from './group.js'
import * as studio from './studio.js'
import { respace } from './planning.js'
import { roads } from './operations.js'
import '@fontsource-variable/inter'
import './style.css'
import {
  createIcons,
  MapPin,
  ChevronDown,
  CloudCheck,
  Undo2,
  Redo2,
  Download,
  Container,
  Scan,
  ChartPie,
  MousePointer2,
  Hand,
  Grid2x2,
  Map as MapIcon,
  Box,
  Maximize,
  Settings2,
  Plus,
  Minus,
  PackagePlus,
  ChevronUp,
  RectangleHorizontal,
  RectangleVertical,
  Magnet,
  Mouse,
  Move,
  Layers,
  Trash2,
  Copy,
  Check,
  X,
  Focus,
  Truck,
  Pause,
  Play,
  SquareDashedMousePointer,
  RotateCcw,
  Sparkles,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide'
import * as v from './scene.js'
import { slots, above, colors, demo, area, fits, yard } from './layout.js'
import { zones, stageNames, stageDifference } from './survey.js'
const icons = () =>
  createIcons({
    icons: {
      MapPin,
      ChevronDown,
      CloudCheck,
      Undo2,
      Redo2,
      Download,
      Container,
      Scan,
      ChartPie,
      MousePointer2,
      Hand,
      Grid2x2,
      Map: MapIcon,
      Box,
      Maximize,
      Settings2,
      Plus,
      Minus,
      PackagePlus,
      ChevronUp,
      RectangleHorizontal,
      RectangleVertical,
      Magnet,
      Mouse,
      Move,
      Layers,
      Trash2,
      Copy,
      Check,
      X,
      Focus,
      Truck,
      Pause,
      Play,
      SquareDashedMousePointer,
      RotateCcw,
      Sparkles,
      Shuffle,
      SkipBack,
      SkipForward,
    },
  })
const $ = (q) => document.querySelector(q),
  el = (id) => $('#' + id),
  click = (id, f) => (el(id).onclick = f)
const fmt = (n, d = 2) =>
  n.toLocaleString('tr-TR', {
    maximumFractionDigits: d,
    minimumFractionDigits: d,
  })
const store = 'kartepe-v3'
let { B, k, sample } = JSON.parse(localStorage.getItem(store) || 'null') || {
  B: demo(),
  k: 1,
  sample: true,
}
let selected,
  mode = '',
  rot = 0,
  color = colors[0],
  snap = true,
  anchor,
  history = [],
  future = [],
  timer,
  targets = []
const dimensions = ['len', 'wid', 'hei'].map(el)
const gap = () => Number(el('gap').value)
const box = () => {
  let [w, d, h] = dimensions.map((i) => +i.value)
  return rot ? { w: d, d: w, h, color } : { w, d, h, color }
}
const valid = (b) =>
  [b.w, b.d, b.h].every((n) => Number.isFinite(n) && n >= 1 && n <= 50)
const state = () => ({ B, k, sample })
function notice(s) {
  clearTimeout(timer)
  el('notice').textContent = s
  timer = setTimeout(() => (el('notice').textContent = ''), 3000)
}
function apply(q) {
  ;({ B, k, sample } = q)
  try {
    localStorage.setItem(store, JSON.stringify(q))
  } catch {
    el('saved').textContent = 'Kayıt başarısız'
  }
  update()
}
function commit(list, scale = k, example = false, keepPaths = false) {
  if (!keepPaths)
    list = list.map((b) => {
      if (!b.path && b.arrival === undefined) return b
      const { path, vehicle, length, dock, arrival, days, departure, ...rest } =
        b
      return rest
    })
  history.push(state())
  if (selected) {
    const byId = new Map(list.map((b) => [b.id, b]))
    selected = byId.get(selected.id)
    picked = picked.map((b) => byId.get(b.id)).filter(Boolean)
  }
  if (history.length > 60) history.shift()
  future = []
  apply({ B: list, k: scale, sample: example })
}
function restore(a, b) {
  if (!a.length) return
  b.push(state())
  reset()
  apply(a.pop())
  v.home(k)
}
let picked = [],
  multi = false,
  step = 1,
  drag
function group() {
  return picked.length ? picked : selected ? [selected] : []
}
function selectMany(list) {
  reset()
  picked = stacks(B, list)
  selected = picked[0]
  if (selected) $('aside').classList.remove('closed')
  update()
}
function changeGroup(moved) {
  if (!moved)
    return notice('Sınır, direk veya başka bir konteyner hareketi engelliyor.')
  const replacements = new Map(moved.map((b) => [b.id, b]))
  const list = B.map((b) => replacements.get(b.id) || b)
  const id = selected.id
  reset()
  picked = moved
  selected = replacements.get(id)
  commit(list, k, sample)
}
function nudge(x, z, rotate = false) {
  const all = stacks(B, group())
  changeGroup(
    transform(B, all, k, (x * step) / 1000, (z * step) / 1000, rotate),
  )
}
function groupDestination(e, show) {
  const p = v.floorPoint(e)
  if (!p) return
  const unit = snap ? step / 1000 : 0.001
  const dx = Math.round((p.x - selected.x) / unit) * unit,
    dz = Math.round((p.z - selected.z) / unit) * unit
  const moved = transform(B, picked, k, dx, dz, false, gap())
  if (show)
    v.previewGroup(
      moved || picked.map((b) => ({ ...b, x: b.x + dx, z: b.z + dz })),
      !!moved,
    )
  return moved
}
function reset() {
  picked = []
  multi = false
  v.previewGroup()

  mode = ''
  selected = anchor = null
  v.pan(false)
  v.preview()
}
function stop() {
  reset()
  update()
}
function art(b) {
  const small = Math.max(b.w, b.d) < 9
  const x = small ? 77 : 40,
    w = small ? 90 : 160
  const h = b.h > 2.8 ? 51 : 44
  el('art').innerHTML = `<g fill="${b.color}" transform="translate(${x} 30)">
 <path fill="#1d326b" opacity=".16" d="M-4 ${h + 4}l${w} 19 58 -19 -${w} -19Z" style="filter:blur(4px)"/>
 <g transform="skewY(6)"><rect width="${w}" height="${h}"/>
 ${Array.from({ length: Math.floor(w / 5) - 1 }, (_, i) => `<path d="M${5 + i * 5} 3v${h - 6}" stroke="#10214c" stroke-width="2.8" opacity=".34"/><path d="M${6 + i * 5} 3v${h - 6}" stroke="white" opacity=".27"/>`).join('')}
 <rect width="${w}" height="${h}" stroke="#101f54" stroke-opacity=".4" stroke-width="1.5" fill="none"/></g>
 <g transform="translate(${w} ${w * 0.105}) skewY(-21)"><rect width="45" height="${h}"/><rect width="45" height="${h}" fill="#081a42" opacity=".42"/>
 ${[5, 16, 28, 39].map((i) => `<path d="M${i} 2V${h - 2}" stroke="#cad6f4" stroke-width="1.6"/><path d="M${i - 2} 30h6" stroke="#fff"/>`).join('')}<path d="M22 0v${h}" stroke="#132a5a"/></g>
 <path id="roof" d="M0 0 45 -17.3l${w} ${w * 0.105} -45 17.3Z"/><use href="#roof" style="fill:white" opacity=".26"/>
 ${Array.from({ length: Math.floor(w / 5) - 1 }, (_, i) => `<path d="M${8 + i * 5} ${i * 0.525 - 1}l37 -14" stroke="white" opacity=".32" stroke-width="2"/>`).join('')}</g>`
}
function update() {
  roads([])
  const b = selected || box(),
    moving = mode === 'move',
    placing = !!mode
  const many = picked.length > 1,
    batch = mode === 'batch'
  const arr = batch
    ? B.filter((a) => !picked.includes(a))
    : moving
      ? B.filter((a) => a !== selected)
      : B
  v.canvas.style.cursor = placing ? 'crosshair' : 'grab'
  v.draw(arr, k, new Set(group().map((a) => a.id)))
  v.preview()
  targets =
    placing && !batch && valid(b) && gap() >= 0 && gap() <= 50
      ? slots(b, arr, gap(), k, anchor)
      : []
  v.showSlots(snap ? targets : targets.filter((a) => a.y))
  v.refresh()
  el('legend').innerHTML = zones
    .map(
      (n, i) =>
        '<div><span>' +
        stageNames[i] +
        '</span>' +
        fmt(n * k * k) +
        ' m²</div>',
    )
    .join('')
  el('count').textContent = B.length.toLocaleString('tr-TR')
  el('area').innerHTML = fmt(area(k)) + ' <small>m²</small>'
  el('percent').textContent =
    '%' +
    fmt((B.reduce((s, a) => s + (a.y ? 0 : a.w * a.d), 0) * 100) / area(k), 1)
  el('undo').disabled = !history.length
  el('redo').disabled = !future.length
  el('options').hidden = !!selected
  $('h2').textContent = many
    ? picked.length + ' konteyner seçili'
    : selected
      ? 'Konteyner #' + selected.id
      : 'Konteyner ekle'
  el('selected').innerHTML = selected
    ? `<p>${b.w} × ${b.d} × ${b.h} m<br>Taban kotu · ${fmt(b.y)} m</p>
 <div class="actions"><button id="stack"><i data-lucide="layers"></i>Üste ekle</button><button id="copy"><i data-lucide="copy"></i>Yanına ekle</button><button id="focus">Odakla</button><button id="delete"><i data-lucide="trash-2"></i>Sil</button></div>
 <button id="back">Seçimi bırak</button>`
    : ''
  if (selected) {
    if (many) {
      el('selected').querySelector('p').textContent =
        'Tüm seçili istifler birlikte hareket eder.'
      for (const id of ['stack', 'copy', 'delete']) el(id).hidden = true
    }
    el('selected').insertAdjacentHTML(
      'beforeend',
      `<div id="precision">
 <div class="row"><label>Adım (mm)</label><input id="step" type="number" min="1" value="${step}"><button id="turn" title="İstifi 90° döndür">90° ↻</button></div>
 <div class="row"><button id="left" title="X azalt">←</button><button id="up" title="Z azalt">↑</button><button id="down" title="Z artır">↓</button><button id="right" title="X artır">→</button></div>
 <small>X ${fmt(b.x, 3)} m · Z ${fmt(b.z, 3)} m<br>Oklar tüm istifi kaydırır. Shift ile çoklu seçim.</small></div>`,
    )
    el('step').oninput = (e) => {
      if (+e.target.value >= 1) step = Math.round(+e.target.value)
    }
    el('step').onchange = (e) => (e.target.value = step)
    click('turn', () => nudge(0, 0, true))
    for (const [id, x, z] of [
      ['left', -1, 0],
      ['up', 0, -1],
      ['down', 0, 1],
      ['right', 1, 0],
    ])
      click(id, () => nudge(x, z))
    click('back', stop)
    click('focus', () => v.home(k, false, b))
    click('delete', () => {
      if (blocked()) return
      reset()
      commit(B.filter((a) => a !== b))
    })
    click('stack', () => {
      if (blocked()) return
      reset()
      const q = { ...b, id: nextId(), y: b.y + b.h }
      selected = q
      commit([...B, q])
    })
    click('copy', () => {
      dimensions.forEach(
        (a, i) => (a.value = [Math.max(b.w, b.d), Math.min(b.w, b.d), b.h][i]),
      )
      rot = +(b.d > b.w)
      color = b.color
      tabs('types', 3)
      reset()
      anchor = b
      mode = 'add'
      update()
    })
  }
  art(b)
  tabs('rotation', rot)
  Array.from(el('colors').children).forEach(
    (a, i) =>
      (a.innerHTML = colors[i] === color ? '<i data-lucide="check"></i>' : ''),
  )
  el('multi').classList.toggle('on', multi)
  el('place').innerHTML =
    many && !placing
      ? '<i data-lucide="move"></i>Grubu taşı'
      : placing
        ? '<i data-lucide="x"></i>Yerleştirmeyi bitir'
        : selected
          ? '<i data-lucide="move"></i>Konteyneri taşı'
          : '<i data-lucide="plus"></i>Yerleştirmeyi başlat'
  el('grid').classList.toggle('on', placing)
  el('select').classList.toggle('on', !placing && !multi)
  el('hand').classList.remove('on')
  v.pan(false)
  el('hint').innerHTML = placing
    ? `<i data-lucide="mouse-pointer-2"></i>${snap ? targets.length + ' uygun konum' : 'Serbest yerleşim'} · ${moving ? 'Taşımak' : 'Yerleştirmek'} için tıkla <kbd>Esc</kbd>`
    : '<i data-lucide="rotate-ccw"></i>Döndür <b>Sol tuş</b><i data-lucide="move"></i>Kaydır <b>Sağ tuş</b><i data-lucide="mouse"></i>Yakınlaştır'
  if (multi)
    el('hint').textContent =
      'Kutuyla seçmek için sürükleyin veya istiflere tıklayın'
  if (batch)
    el('hint').textContent = 'Grubu taşımak için tıklayın · Esc ile iptal'
  el('plan').innerHTML =
    (sample ? 'Örnek yerleşim' : 'Yerel plan') +
    ' · ' +
    B.length +
    ' konteyner<br>Genel alan ' +
    fmt(area(k)) +
    ' m² · Çevre ' +
    fmt(1057.48 * k) +
    ' m<br>' +
    zones
      .map((n, i) => stageNames[i] + ' &nbsp; ' + fmt(n * k * k) + ' m²')
      .join('<br>') +
    '<br>Bağımsız ölçümler arasındaki fark ' +
    fmt(stageDifference * k * k) +
    ' m². 4. etapta yalnızca taralı kısım kullanılır. Giriş sahası boştur.'
  el('saved').innerHTML =
    '<i data-lucide="cloud-check"></i>' +
    (sample ? 'Örnek plan' : 'Yerel kayıt')
  icons()
}
function nextId() {
  return B.reduce((s, b) => Math.max(s, b.id), 0) + 1
}
function blocked() {
  if (above(selected, B)) {
    notice('Önce üstteki konteyneri kaldırın.')
    return true
  }
}
function start() {
  if (mode) return stop()
  if (picked.length > 1) {
    mode = 'batch'
    multi = false
    update()
    return
  }
  if (selected && blocked()) return
  if (!valid(selected || box()))
    return notice('Ölçüler 1–50 m arasında olmalı.')
  if (!(gap() >= 0 && gap() <= 50))
    return notice('Boşluk 0–50 m arasında olmalı.')
  mode = selected ? 'move' : 'add'
  update()
  if (innerWidth <= 760) $('aside').classList.add('closed')
}
function tabs(id, index) {
  Array.from(el(id).children).forEach((b, i) =>
    b.classList.toggle('active', i === index),
  )
}
Array.from(el('types').children).forEach(
  (a, i) =>
    (a.onclick = () => {
      tabs('types', i)
      if (i < 3)
        dimensions.forEach(
          (n, j) =>
            (n.value = [
              i === 0 ? 6.058 : 12.192,
              2.438,
              i === 2 ? 2.896 : 2.591,
            ][j]),
        )
      else el('len').focus()
      anchor = null
      update()
    }),
)
dimensions.forEach(
  (n) =>
    (n.oninput = () => {
      tabs('types', 3)
      anchor = null
      update()
    }),
)
Array.from(el('rotation').children).forEach(
  (a, i) =>
    (a.onclick = () => {
      rot = i
      anchor = null
      update()
    }),
)
colors.forEach((c, i) => {
  const a = document.createElement('button')
  a.title = ['Mavi', 'Turuncu', 'Turkuaz', 'Sarı', 'Kırmızı', 'Gri'][i]
  a.style.background = c
  a.onclick = () => {
    color = c
    update()
  }
  el('colors').append(a)
})
for (const [id, step] of [
  ['less', -0.1],
  ['more', 0.1],
])
  click(id, () => {
    el('gap').value = Math.min(50, Math.max(0, gap() + step)).toFixed(1)
    gapChanged()
  })
function gapChanged() {
  if (
    !mode &&
    B.length &&
    (sample || group().length > 1) &&
    el('gap').value !== '' &&
    gap() >= 0 &&
    gap() <= 20
  ) {
    const target = group().length > 1 ? group() : B
    const result = respace(B, target, gap(), gap(), k)
    if (result) {
      if (selected) {
        picked = picked.map((b) => result[B.indexOf(b)])
        selected = result[B.indexOf(selected)]
      }
      commit(result, k, sample)
      return
    }
    notice('Bu boşluk sığmıyor. Plan değişmedi.')
  }
  update()
}
el('gap').onchange = gapChanged
el('gap').oninput = () => {
  if (mode) update()
}
click('snap', () => {
  snap = !snap
  el('snap').classList.toggle('enabled', snap)
  el('snap').setAttribute('aria-checked', snap)
  update()
})
click('multi', () => {
  multi = !multi
  mode = ''
  v.previewGroup()
  update()
})
click('place', start)
click('grid', start)
click('select', stop)
click('hand', () => {
  stop()
  v.pan(true)
  el('hand').classList.add('on')
  el('select').classList.remove('on')
})
click('plus', () => v.zoom(1.3))
click('minus', () => v.zoom(1 / 1.3))
function camera(on) {
  v.projection(on)
  el('projection').classList.toggle('chosen', on)
  el('projection').querySelector('span').textContent = on
    ? 'Perspektif'
    : 'Ortografik'
}
click('projection', () => camera(!v.isPerspective()))
click('top', () => {
  camera(false)
  v.home(k, true)
})
click('home', () => v.home(k))
click('fit', () => {
  camera(false)
  v.wide(k)
})
click('regions', () => {
  const on = v.toggleAreas()
  el('regions').classList.toggle('on', on)
  el('legend').hidden = !on
})
click('collapse', () => $('aside').classList.toggle('closed'))
click('undo', () => restore(history, future))
click('redo', () => restore(future, history))
const dialog = $('dialog')
for (const id of ['project', 'estimate', 'settings', 'saved'])
  click(id, () => {
    el('distance').value = (55.82 * k).toFixed(2)
    dialog.showModal()
  })
click('close', () => dialog.close())
for (const id of ['empty', 'sample'])
  click(id, () => {
    reset()
    commit(id === 'empty' ? [] : demo(), 1, id === 'sample')
    dialog.close()
    v.home(1)
  })
click('calibrate', () => {
  const scale = +el('distance').value / 55.82
  if (scale < 0.8 || scale > 1.2)
    return alert('Ölçek düzeltmesi en fazla %20 olabilir.')
  if (B.length) return alert('Kalibrasyon için önce boş plan oluşturun.')
  commit([], scale)
  dialog.close()
  v.home(k)
})
click('export', () => {
  const a = document.createElement('a')
  a.download = 'kartepe-plan.json'
  a.href = URL.createObjectURL(
    new Blob(
      [JSON.stringify({ ...state(), unit: 'm', area: area(k) }, null, 2)],
      { type: 'application/json' },
    ),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
})
click('import', () => el('file').click())
el('file').onchange = async (e) => {
  try {
    const q = JSON.parse(await e.target.files[0].text())
    if (
      !(q.k >= 0.8 && q.k <= 1.2 && Number.isFinite(q.k)) ||
      !Array.isArray(q.B) ||
      q.B.length > 5000
    )
      throw Error()
    const list = []
    for (const a of q.B.sort((a, b) => a.y - b.y)) {
      if (
        !valid(a) ||
        ![a.x, a.z, a.y].every(Number.isFinite) ||
        !Number.isSafeInteger(a.id) ||
        !/^#[0-9a-f]{6}$/i.test(a.color) ||
        !fits(a, yard(q.k)) ||
        list.some((b) => b.id === a.id || overlap(a, b, 0)) ||
        (a.y && !list.some((b) => above(b, [a])))
      )
        throw Error()
      list.push(a)
    }
    reset()
    // Discard imported paths. Access is recomputed against the actual plan.
    const records = list.map(({ path, dock, length, ...rest }) => rest)
    const scheduleValid = records.every(
      (b) =>
        Number.isFinite(b.arrival) &&
        Number.isFinite(b.departure) &&
        b.arrival >= 0 &&
        b.departure > b.arrival &&
        b.departure <= 370 &&
        (!b.y ||
          records.some(
            (a) =>
              above(a, [b]) &&
              a.arrival <= b.arrival &&
              a.departure >= b.departure,
          )),
    )
    commit(records, q.k, false, scheduleValid)
    v.home(k)
    dialog.close()
  } catch {
    alert('Plan geçersiz veya konteynerler çakışıyor.')
  }
  e.target.value = ''
}
function target(e) {
  const b = v.hit(e, true)
  if (b || snap) return b
  const p = v.floorPoint(e)
  if (!p) return
  const a = { ...(selected || box()), x: p.x, z: p.z, y: 0 }
  if (
    valid(a) &&
    gap() >= 0 &&
    gap() <= 50 &&
    fits(a, yard(k)) &&
    !B.some((o) => o !== selected && overlap(a, o, gap()))
  )
    return a
}
let down
v.canvas.addEventListener(
  'pointerdown',
  (e) => {
    down = e
    if (studio.active()) return
    if (!mode && !e.button && (multi || e.shiftKey)) {
      drag = e
      v.controls.enabled = false
      v.canvas.setPointerCapture(e.pointerId)
    }
  },
  true,
)
function endDrag() {
  drag = null
  el('marquee').hidden = true
  v.controls.enabled = true
}
v.canvas.addEventListener('pointercancel', endDrag)
v.canvas.addEventListener('pointermove', (e) => {
  if (studio.active()) return
  if (drag) {
    const m = el('marquee')
    m.hidden = false
    Object.assign(m.style, {
      left: Math.min(drag.clientX, e.clientX) + 'px',
      top: Math.min(drag.clientY, e.clientY) + 'px',
      width: Math.abs(drag.clientX - e.clientX) + 'px',
      height: Math.abs(drag.clientY - e.clientY) + 'px',
    })
    return
  }
  if (e.buttons || !mode) return
  if (mode === 'batch') {
    groupDestination(e, true)
    return
  }
  const t = target(e)
  v.preview(t)
  v.canvas.style.cursor = t ? 'crosshair' : 'default'
  v.refresh()
})
v.canvas.addEventListener('pointerleave', () => {
  if (studio.active()) return
  v.preview()
  v.previewGroup()
  v.refresh()
})
v.canvas.addEventListener('pointerup', (e) => {
  if (studio.active()) {
    if (
      down &&
      !e.button &&
      Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 5
    )
      studio.pickPoint(e)
    return
  }
  if (drag) {
    const keep = multi
    const rect =
      Math.hypot(drag.clientX - e.clientX, drag.clientY - e.clientY) > 5
    const b = v.hit(e)
    const old = group()
    const list = rect
      ? [...(e.shiftKey ? old : []), ...B.filter((a) => v.inRect(a, drag, e))]
      : !b
        ? []
        : old.includes(b)
          ? old.filter((a) => a.x !== b.x || a.z !== b.z)
          : [...old, b]
    endDrag()
    selectMany(list)
    multi = keep && !rect
    update()
    return
  }
  if (
    !down ||
    e.button ||
    Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 5
  )
    return
  if (!mode) {
    const b = v.hit(e)
    reset()
    selected = b
    if (b) $('aside').classList.remove('closed')
    update()
    return
  }
  if (mode === 'batch') {
    changeGroup(groupDestination(e, false))
    return
  }
  const a = target(e)
  if (!a) return notice('Bu konum uygun değil.')
  const b = { ...a, id: selected?.id ?? nextId() }
  if (selected) {
    const old = selected
    reset()
    selected = b
    commit(B.map((o) => (o === old ? b : o)))
  } else {
    anchor = b
    commit([...B, b])
  }
})
window.addEventListener('keydown', (e) => {
  if (studio.active()) return
  if (dialog.open || e.target.tagName === 'INPUT') return
  if (e.key === 'Escape') {
    endDrag()
    stop()
  }
  const dir = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowDown: [0, 1],
    ArrowUp: [0, -1],
  }[e.key]
  if (dir && selected && !mode) {
    e.preventDefault()
    nudge(...dir)
  }
  if (e.key.toLowerCase() === 'r' && selected && !mode) nudge(0, 0, true)
  if (e.key === 'Delete' && selected && picked.length < 2) el('delete').click()
  if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key)) {
    e.preventDefault()
    el(e.key === 'y' || e.shiftKey ? 'redo' : 'undo').click()
  }
})
function trafficIcon(active) {
  el('traffic').innerHTML =
    '<i data-lucide="truck"></i> Araç trafiği <i data-lucide="' +
    (active ? 'pause' : 'play') +
    '"></i>'
  el('traffic').title = 'Temsili trafiği ' + (active ? 'durdur' : 'başlat')
  icons()
}
trafficIcon(true)
studio.setup({
  read: () => ({ B, k, sample, t: box(), g: gap(), group: group() }),
  update,
  stop,
  icons,
  notice,
  save: (list, scale, preserve) => {
    reset()
    commit(list, scale, false, preserve)
  },
})
click('spacing', () => studio.open('space'))
click('traffic', () => trafficIcon(v.toggleTraffic()))
v.home(k)
update()
if (innerWidth <= 760) $('aside').classList.add('closed')
