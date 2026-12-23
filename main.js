import { stacks, transform, overlap, removeContainers } from './group.js'
import { placement, exposed, preserveStays } from './placement.js'
import * as studio from './studio.js'
import { respace } from './planning.js'
import { roads } from './operations.js'
import '@fontsource-variable/inter'
import './style.css'
import {
  createIcons,
  MapPin,
  Lightbulb,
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
  SkipBack,
  SkipForward,
} from 'lucide'
import * as v from './scene.js'
import {
  slots,
  above,
  colors,
  demo,
  area,
  fits,
  yard,
  defaultPosts,
  poleIssue,
  validPosts,
} from './layout.js'
import { zones, stageNames, stageDifference } from './survey.js'
const icons = () =>
  createIcons({
    icons: {
      MapPin,
      Lightbulb,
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
let lighting = false,
  post = null,
  postMode = ''
let {
  B,
  k,
  sample,
  posts = defaultPosts,
} = JSON.parse(localStorage.getItem(store) || 'null') || {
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
let pressed,
  direct = false,
  hand = false,
  draft,
  lastPointer,
  alt = false,
  obstacles = []
const dimensions = ['len', 'wid', 'hei'].map(el)
const gap = () => el('gap').valueAsNumber
const box = () => {
  let [w, d, h] = dimensions.map((i) => +i.value)
  return rot ? { w: d, d: w, h, color } : { w, d, h, color }
}
const valid = (b) =>
  [b.w, b.d, b.h].every((n) => Number.isFinite(n) && n >= 1 && n <= 50)
const state = () => ({ B, k, sample, posts })
function notice(s) {
  clearTimeout(timer)
  el('notice').textContent = s
  timer = setTimeout(() => (el('notice').textContent = ''), 3000)
}
function apply(q) {
  ;({ B, k, sample, posts } = q)
  try {
    localStorage.setItem(store, JSON.stringify(q))
  } catch {
    el('saved').textContent = 'Kayıt başarısız'
  }
  update()
}
function commit(
  list,
  scale = k,
  example = false,
  keepPaths = false,
  nextPosts = posts,
) {
  if (!keepPaths) list = preserveStays(list)
  history.push(state())
  if (selected) {
    const byId = new Map(list.map((b) => [b.id, b]))
    selected = byId.get(selected.id)
    picked = picked.map((b) => byId.get(b.id)).filter(Boolean)
  }
  if (history.length > 60) history.shift()
  future = []
  apply({ B: list, k: scale, sample: example, posts: nextPosts })
}
function restore(a, b) {
  if (!a.length) return
  b.push(state())
  const previousScale = k
  reset()
  apply(a.pop())
  if (k !== previousScale) v.home(k)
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
  picked = [...new Set(list)]
  selected = picked[0]
  if (selected) $('aside').classList.remove('closed')
  update()
}
function partialStacks() {
  return picked.length > 1 && stacks(B, picked).length !== picked.length
}
function erase(list) {
  if (!list.length) return
  const { list: kept, lowered } = removeContainers(B, list)
  down = null
  endDrag()
  reset()
  commit(kept)
  notice(
    list.length +
      ' konteyner silindi.' +
      (lowered ? ' ' + lowered + ' konteyner aşağı indi.' : '') +
      ' Geri al · Ctrl+Z',
  )
}
function askClear() {
  if (!B.length || studio.active() || clearDialog.open) return
  el('clearText').textContent =
    'Sahadaki ' +
    B.length +
    ' konteyner kaldırılacak. Saha ölçeği korunacak. Ctrl+Z ile geri alabilirsiniz.'
  clearDialog.showModal()
}
function deleteSelection() {
  if (!selected || studio.active() || direct || drag) return
  const selection = group()
  if (selection.length > 1 && selection.length === B.length) return askClear()
  erase(selection)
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
  if (partialStacks())
    return notice('Taşımadan önce istiflerin tamamını seçin.')
  const all = picked.length > 1 ? stacks(B, group()) : [selected]
  if (all.length === 1 && (selected.y || above(selected, B)))
    return notice('Tek parçayı ayırmak için üstteki konteyneri sürükleyin.')
  changeGroup(
    transform(
      B,
      all,
      k,
      (x * step) / 1000,
      (z * step) / 1000,
      rotate,
      0,
      posts,
    ),
  )
}
function groupDestination(e, show) {
  const p = v.floorPoint(e)
  if (!p) return
  const unit = snap ? step / 1000 : 0.001
  const dx = Math.round((p.x - selected.x) / unit) * unit,
    dz = Math.round((p.z - selected.z) / unit) * unit
  const moved = transform(B, picked, k, dx, dz, false, gap(), posts)
  if (show)
    v.previewGroup(
      moved || picked.map((b) => ({ ...b, x: b.x + dx, z: b.z + dz })),
      !!moved,
    )
  return moved
}
function reset() {
  lighting = false
  post = null
  postMode = ''
  v.previewPost()
  direct = false
  pressed = null
  draft = null
  hand = false
  alt = false
  v.controls.enabled = true
  lastPointer = null
  el('cursorNote').hidden = true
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
  const b = draft || selected || box(),
    moving = mode === 'move',
    placing = !!mode
  const many = picked.length > 1,
    batch = mode === 'batch'
  const arr = batch
    ? B.filter((a) => !picked.includes(a))
    : moving
      ? B.filter((a) => a !== selected)
      : B
  obstacles = arr
  el('cursorNote').hidden = true
  v.canvas.style.cursor = placing ? 'crosshair' : 'grab'
  v.draw(arr, k, new Set(group().map((a) => a.id)))
  v.origin(moving ? selected : null)
  v.tagSelection(!many && !placing ? selected : null)
  v.preview()
  targets =
    placing && !batch && valid(b) && gap() >= 0 && gap() <= 50
      ? slots(b, arr, gap(), k, anchor, posts)
      : []
  v.showSlots(snap && !alt ? targets : targets.filter((a) => a.y))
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
  el('clearAll').disabled = !B.length
  el('options').hidden = !!selected
  $('h2').textContent = many
    ? picked.length + ' konteyner seçili'
    : selected
      ? (moving ? 'Taşı · #' : 'Konteyner #') + selected.id
      : 'Konteyner ekle'
  el('selected').innerHTML = selected
    ? `<p class="boxInfo">${fmt(b.w, 3)} × ${fmt(b.d, 3)} × ${fmt(b.h, 3)} m <b>${1 + B.filter((a) => a.x === b.x && a.z === b.z && a.y < b.y).length}. kat</b></p>
 <div class="actions" id="boxActions"><button id="stack"><i data-lucide="layers"></i>Üste ekle</button><button id="copy"><i data-lucide="copy"></i>Kopyala</button><button id="focus"><i data-lucide="focus"></i>Odakla</button><button id="delete"><i data-lucide="trash-2"></i>Sil</button></div>
 <button id="back"><i data-lucide="x"></i>Seçimi kaldır</button>`
    : ''
  if (selected) {
    if (!many && !placing) {
      const column = stacks(B, [b]).sort((a, b) => a.y - b.y)
      if (column.length > 1) {
        const info = el('selected').querySelector('.boxInfo')
        const select = document.createElement('select')
        select.id = 'layer'
        select.setAttribute('aria-label', 'İstiften kat seç')
        column.forEach((a, i) =>
          select.add(
            new Option(
              i + 1 + '. kat · #' + a.id,
              String(a.id),
              false,
              a === b,
            ),
          ),
        )
        select.onchange = () => {
          const chosen = column[select.selectedIndex]
          reset()
          selected = chosen
          update()
          v.canvas.focus({ preventScroll: true })
        }
        info.querySelector('b').replaceWith(select)
      }
    }
    if (many) {
      el('selected').querySelector('p').textContent =
        'Del ile yalnızca seçili ' + picked.length + ' konteyneri silin.'
      for (const id of ['stack', 'copy']) el(id).hidden = true
      el('delete').innerHTML = '<i data-lucide="trash-2"></i>Seçilileri sil'
    }
    el('delete').title = many ? 'Seçilileri sil (Del)' : 'Konteyneri sil (Del)'
    el('selected').insertAdjacentHTML(
      'beforeend',
      `<div id="precision">
 <div class="row"><label for="step">Adım (mm)</label><input id="step" type="number" min="1" value="${step}"><button id="turn" title="90° döndür (R)">90° ↻</button></div>
 <div class="row"><button id="left" title="X azalt">←</button><button id="up" title="Z azalt">↑</button><button id="down" title="Z artır">↓</button><button id="right" title="X artır">→</button></div>
 <div id="coordinates"><label>X (m)<input id="posX" type="number" step=".001" value="${b.x.toFixed(3)}"></label><label>Z (m)<input id="posZ" type="number" step=".001" value="${b.z.toFixed(3)}"></label><button id="setPos" title="Konuma taşı" aria-label="Konuma taşı"><i data-lucide="check"></i></button></div></div>`,
    )
    el('step').oninput = (e) => {
      if (+e.target.value >= 1) step = Math.round(+e.target.value)
    }
    el('step').onchange = (e) => (e.target.value = step)
    el('coordinates').hidden = many
    click('setPos', () => {
      const x = el('posX').valueAsNumber,
        z = el('posZ').valueAsNumber
      if (!Number.isFinite(x) || !Number.isFinite(z))
        return notice('X ve Z için metre cinsinden bir değer girin.')
      if (selected.y || above(selected, B) || mode || many) return
      changeGroup(
        transform(
          B,
          [selected],
          k,
          x - selected.x,
          z - selected.z,
          false,
          0,
          posts,
        ),
      )
    })
    el('coordinates').onkeydown = (e) => {
      if (e.key === 'Enter') el('setPos').click()
    }
    el('precision').hidden =
      placing || partialStacks() || (!many && (!!b.y || !!above(selected, B)))
    el('boxActions').hidden = placing
    el('back').hidden = placing
    if (!many && above(selected, B)) {
      el('stack').disabled = true
    }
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
    click('delete', deleteSelection)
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
  const locked = selected && !many && above(selected, B)
  const badInput = !valid(b) || !(gap() >= 0 && gap() <= 50)
  el('place').disabled = !placing && badInput
  el('place').classList.toggle('cancel', placing)
  el('rotatePreview').hidden = !placing || batch
  el('editMessage').hidden = !badInput
  el('editMessage').textContent = !valid(b)
    ? 'Her ölçü 1–50 m arasında olmalı.'
    : 'Boşluk 0–50 m arasında olmalı.'
  $('aside').classList.toggle('editing', !!selected)
  el('contextHelp').textContent = locked
    ? 'Silince üstteki konteynerler aşağı iner. Taşımak için önce üst katı boşaltın.'
    : placing
      ? 'R ile döndürün · Alt ile serbest taşıyın'
      : many
        ? partialStacks()
          ? 'Grup taşıma için kalan katları da seçin.'
          : 'Grup olarak taşımak için yeni konumu seçin.'
        : selected
          ? 'Sürükleyin veya Taşı ile hedef seçin.'
          : 'Eklemek için sahada bir nokta seçin. Taşımak için bir konteyneri sürükleyin.'
  el('place').innerHTML =
    many && !placing
      ? partialStacks()
        ? '<i data-lucide="layers"></i>İstiflerin tamamını seç'
        : '<i data-lucide="move"></i>Grubu taşı'
      : placing
        ? '<i data-lucide="x"></i>İptal · Esc'
        : locked
          ? '<i data-lucide="layers"></i>Üsttekini seç'
          : selected
            ? '<i data-lucide="move"></i>Konteyneri taşı'
            : '<i data-lucide="plus"></i>Sahaya yerleştir'
  el('grid').classList.toggle('on', placing)
  el('select').classList.toggle('on', !placing && !multi)
  el('hand').classList.toggle('on', hand)
  v.pan(hand)
  el('hint').innerHTML = placing
    ? `<i data-lucide="mouse-pointer-2"></i>${snap ? targets.length + ' uygun konum' : 'Serbest yerleşim'} · ${moving ? 'Taşımak' : 'Yerleştirmek'} için tıkla <kbd>Esc</kbd>`
    : '<i data-lucide="rotate-ccw"></i>Döndür <b>Sol tuş</b><i data-lucide="move"></i>Kaydır <b>Sağ tuş</b><i data-lucide="mouse"></i>Yakınlaştır'
  if (multi)
    el('hint').textContent =
      'Kutuyla seçin veya konteynerlere tıklayın · Ctrl+A tümünü seçer'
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
  renderLights()
  icons()
}
function openLights(chosen = null, action = '') {
  reset()
  lighting = true
  post = chosen
  postMode = action
  $('aside').classList.toggle('closed', !!action && innerWidth <= 760)
  update()
}
function renderLights() {
  el('clearAll').hidden = lighting
  v.drawPosts(posts, post, lighting)
  el('body').hidden = lighting
  el('postPanel').hidden = !lighting
  el('lights').classList.toggle('chosen', lighting)
  el('lights').setAttribute('aria-pressed', lighting)
  $('.heading em').innerHTML = lighting
    ? '<i data-lucide="lightbulb"></i>'
    : '<i data-lucide="package-plus"></i>'
  if (!lighting) return
  $('h2').textContent =
    postMode === 'add'
      ? 'Direk ekle'
      : post
        ? 'Direk #' + post[3]
        : 'Aydınlatma'
  el('postList').replaceChildren(
    new Option('Direk seç · ' + posts.length + ' adet', ''),
    ...posts.map(
      (a) => new Option('Direk #' + a[3] + ' · ' + a[2] + ' m', a[3]),
    ),
  )
  el('postList').value = post?.[3] ?? ''
  el('postActions').hidden = !post || !!postMode
  if (post)
    el('postInfo').textContent =
      'X ' + fmt(post[0] * k) + ' m · Z ' + fmt(post[1] * k) + ' m'
  el('heightRow').hidden = postMode === 'move'
  el('postAdd').innerHTML = postMode
    ? '<i data-lucide="x"></i>İptal · Esc'
    : '<i data-lucide="plus"></i>Direk ekle'
  el('postHelp').textContent = postMode
    ? 'Yeni konumu seçin. Yeşil önizleme uygun, kırmızı önizleme engelli konumu gösterir.'
    : 'Taşımak veya silmek için haritadaki numaraya tıklayın ya da listeden bir direk seçin.'
  el('hint').textContent = postMode
    ? 'Konum seçin · Esc ile iptal'
    : 'Direk seçin · Del ile silin · Ctrl+Z ile geri alın'
  v.canvas.style.cursor = postMode ? 'crosshair' : 'grab'
}
function savePost(next) {
  const message = next ? (post ? ' taşındı' : ' eklendi') : ' silindi'
  const id = (next || post)[3]
  const list = post ? posts.filter((a) => a !== post) : posts
  reset()
  lighting = true
  post = next
  $('aside').classList.remove('closed')
  commit(B, k, false, false, next ? [...list, next] : list)
  notice('Direk #' + id + message + ' · Ctrl+Z ile geri al')
}
function pointPost(e, place) {
  const point = v.floorPoint(e)
  if (!point) return v.previewPost()
  const id = post?.[3] ?? posts.reduce((max, a) => Math.max(max, a[3]), 0) + 1
  const next = [
    Math.round(point.x * 1000) / 1000 / k,
    Math.round(point.z * 1000) / 1000 / k,
    post?.[2] ?? Number(el('postHeight').value),
    id,
  ]
  const issue = poleIssue(
    next,
    posts.filter((a) => a !== post),
    B,
    k,
  )
  if (place) return issue ? notice(issue) : savePost(next)
  v.previewPost(next, k, !issue)
  tip(
    e,
    issue || fmt(point.x) + ' m · ' + fmt(point.z) + ' m',
    issue ? 'invalid' : 'valid',
  )
}
click('lights', () => (lighting ? stop() : openLights()))
click('postClose', stop)
click('postAdd', () => (postMode ? openLights(post) : openLights(null, 'add')))
click('postMove', () => openLights(post, 'move'))
click('postFocus', () =>
  v.home(k, false, { x: post[0] * k, y: 3, z: post[1] * k }),
)
click('postDelete', () => savePost(null))
el('postList').onchange = (e) =>
  openLights(posts.find((a) => a[3] === Number(e.target.value)))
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
  if (lighting) reset()
  if (mode) return cancel()
  hand = false
  multi = false
  if (picked.length > 1) {
    if (partialStacks()) return selectMany(stacks(B, picked))
    mode = 'batch'
    multi = false
    update()
    return
  }
  if (selected && above(selected, B)) {
    selected = exposed(selected, B)
    picked = []
    update()
    return
  }
  if (!valid(selected || box()))
    return notice('Ölçüler 1–50 m arasında olmalı.')
  if (!(gap() >= 0 && gap() <= 50))
    return notice('Boşluk 0–50 m arasında olmalı.')
  mode = selected ? 'move' : 'add'
  if (selected) anchor = selected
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
  if (partialStacks()) return update()
  if (
    !mode &&
    B.length &&
    group().length > 1 &&
    el('gap').value !== '' &&
    gap() >= 0 &&
    gap() <= 20
  ) {
    const target = group()
    const result = respace(B, target, gap(), gap(), k, posts)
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
  if (mode || group().length < 2) update()
}
click('snap', () => {
  snap = !snap
  el('snap').classList.toggle('enabled', snap)
  el('snap').setAttribute('aria-checked', snap)
  update()
})
click('multi', () => {
  if (lighting) reset()
  multi = !multi
  mode = ''
  v.previewGroup()
  update()
})
click('rotatePreview', rotateDraft)
click('place', start)
click('grid', start)
click('select', stop)
click('hand', () => {
  stop()
  hand = true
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
const clearDialog = el('confirmClear')
click('clearAll', askClear)
clearDialog.querySelector('form').onsubmit = (e) => {
  if (e.submitter === el('confirmRemove')) erase(B)
}
for (const id of ['project', 'estimate', 'settings', 'saved'])
  click(id, () => {
    el('distance').value = (55.82 * k).toFixed(2)
    dialog.showModal()
  })
click('close', () => dialog.close())
for (const id of ['empty', 'sample'])
  click(id, () => {
    reset()
    commit(
      id === 'empty' ? [] : demo(),
      1,
      id === 'sample',
      false,
      id === 'sample' ? defaultPosts : posts,
    )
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
    const importedPosts = q.posts === undefined ? defaultPosts : q.posts
    if (!validPosts(importedPosts, q.k)) throw Error()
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
        !fits(a, yard(q.k), importedPosts) ||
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
    commit(records, q.k, false, scheduleValid, importedPosts)
    v.home(k)
    dialog.close()
  } catch {
    alert('Plan geçersiz veya konteynerler çakışıyor.')
  }
  e.target.value = ''
}
function cancel() {
  const keep = mode === 'move' ? selected : null
  reset()
  selected = keep
  update()
}
function rotateDraft() {
  if (mode === 'add') rot = 1 - rot
  else if (mode === 'move') {
    const q = draft || selected
    draft = { ...q, w: q.d, d: q.w }
  } else return
  update()
  if (lastPointer) showTarget(lastPointer)
}
function target(e) {
  const b = v.hit(e, false)
  return placement({
    posts,
    point: v.floorPoint(e),
    shape: draft || selected || box(),
    boxes: obstacles,
    targets,
    support: b,
    snap: snap && !alt && !e.altKey,
    gap: gap(),
    k,
  })
}
function tip(e, text, state) {
  const note = el('cursorNote')
  note.hidden = false
  note.className = state
  note.textContent = text
  note.style.left =
    Math.max(8, Math.min(e.clientX + 16, innerWidth - note.offsetWidth - 12)) +
    'px'
  note.style.top =
    (e.clientY > innerHeight - 70 ? e.clientY - 48 : e.clientY + 20) + 'px'
}
function showTarget(e) {
  lastPointer = e
  const { ok, q, reason, label } = target(e)
  v.preview(q, ok === true)
  v.canvas.style.cursor = ok ? 'crosshair' : 'not-allowed'
  tip(
    e,
    ok ? label + '  ·  X ' + fmt(q.x, 3) + '  Z ' + fmt(q.z, 3) + ' m' : reason,
    ok ? 'valid' : 'invalid',
  )
  v.refresh()
}
function finish(e) {
  const { ok, q, reason } = target(e)
  if (!ok) {
    if (direct) cancel()
    notice(reason)
    return
  }
  const old = selected
  const b = { ...q, id: old?.id ?? nextId() }
  if (old && b.y) {
    const support = obstacles.find((a) => above(a, [b]))
    if (
      support &&
      Number.isFinite(support.departure) &&
      Number.isFinite(old.departure) &&
      (old.departure > support.departure || old.arrival < support.arrival)
    ) {
      if (direct) cancel()
      notice('Kalış süresi alttaki konteynerle uyuşmuyor.')
      return
    }
  }
  reset()
  selected = b
  commit(old ? B.map((a) => (a === old ? b : a)) : [...B, b])
  notice('#' + b.id + (old ? ' taşındı' : ' eklendi') + ' · Ctrl+Z ile geri al')
}
let down
v.canvas.addEventListener(
  'pointerdown',
  (e) => {
    down = e
    if (studio.active() || lighting || mode || e.button || hand) return
    if (multi || e.shiftKey) {
      drag = e
    } else {
      const b = v.hit(e, false)
      if (!b) return
      pressed = b
    }
    v.controls.enabled = false
    v.canvas.setPointerCapture(e.pointerId)
  },
  true,
)
function endDrag() {
  drag = null
  pressed = null
  el('marquee').hidden = true
  v.controls.enabled = true
}
function abortGesture() {
  down = null
  endDrag()
  if (direct) cancel()
}
v.canvas.addEventListener('pointercancel', abortGesture)
window.addEventListener('blur', () => {
  abortGesture()
  if (alt) {
    alt = false
    update()
  }
})
v.canvas.addEventListener('pointermove', (e) => {
  if (studio.active()) return
  if (lighting) {
    if (e.buttons) {
      v.previewPost()
      el('cursorNote').hidden = true
      return
    }
    if (postMode) return pointPost(e, false)
    v.canvas.style.cursor = v.hitPost(e, true) ? 'pointer' : 'grab'
    return
  }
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
  if (pressed && down && !direct) {
    if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 6)
      return
    if (above(pressed, B)) {
      tip(e, 'Önce üstteki konteyneri taşıyın', 'invalid')
      return
    }
    if (!(gap() >= 0 && gap() <= 50)) return
    selected = pressed
    picked = []
    direct = true
    mode = 'move'
    anchor = selected
    update()
  }
  if (e.buttons && !direct) {
    el('cursorNote').hidden = true
    return
  }
  if (mode === 'batch') {
    groupDestination(e, true)
    return
  }
  if (mode) {
    showTarget(e)
    return
  }
  if (!hand && !multi && e.pointerType === 'mouse') {
    const b = v.hit(e, false)
    const lamp = !b && v.hitPost(e, false)
    v.canvas.style.cursor = b || lamp ? 'pointer' : 'grab'
    if (lamp) return tip(e, 'Direk #' + lamp[3] + ' · Seç', 'inspect')
    if (b)
      tip(
        e,
        '#' + b.id + ' · ' + (above(b, B) ? 'Altta · Seç' : 'Sürükle veya seç'),
        'inspect',
      )
    else el('cursorNote').hidden = true
  }
})
v.canvas.addEventListener('pointerleave', () => {
  v.previewPost()
  el('cursorNote').hidden = true
  lastPointer = null
  if (studio.active() || direct) return
  v.preview()
  v.previewGroup()
  v.refresh()
})
v.canvas.addEventListener('pointerup', (e) => {
  const start = down
  down = null
  if (!start || start.pointerId !== e.pointerId) return
  const moved =
    Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 5
  if (studio.active()) {
    if (!e.button && !moved) studio.pickPoint(e)
    return
  }
  if (lighting) {
    if (moved || e.button) return
    if (postMode) return pointPost(e, true)
    return openLights(v.hitPost(e, true))
  }
  if (drag) {
    const keep = multi
    const b = v.hit(e)
    const old = group()
    const list = moved
      ? [...(e.shiftKey ? old : []), ...B.filter((a) => v.inRect(a, drag, e))]
      : !b
        ? []
        : old.includes(b)
          ? old.filter((a) => a !== b)
          : [...old, b]
    endDrag()
    selectMany(list)
    multi = keep && !moved
    update()
    return
  }
  const hit = pressed
  endDrag()
  if (direct) {
    if (document.elementFromPoint(e.clientX, e.clientY) !== v.canvas) {
      cancel()
      return
    }
    finish(e)
    return
  }
  if (e.button || moved || hand) return
  if (!mode) {
    const b = hit || v.hit(e)
    const lamp = !b && v.hitPost(e, false)
    if (lamp) return openLights(lamp)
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
  finish(e)
})
window.addEventListener('keyup', (e) => {
  if (e.key === 'Alt' && alt) {
    alt = false
    if (mode) {
      update()
      if (lastPointer) showTarget(lastPointer)
    }
  }
})

window.addEventListener('keydown', (e) => {
  if (studio.active()) return
  if (
    dialog.open ||
    clearDialog.open ||
    e.target.matches('input,textarea,[contenteditable=true]')
  )
    return
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === 'a' &&
    !direct &&
    !drag
  ) {
    e.preventDefault()
    if (B.length) selectMany(B)
    return
  }
  if (lighting && e.key === 'Delete' && post && !postMode && !e.repeat) {
    e.preventDefault()
    savePost(null)
    return
  }
  if (e.key === 'Escape') {
    if (postMode) return openLights(post)
    down = null
    endDrag()
    cancel()
    return
  }
  if (mode && mode !== 'batch' && e.key === 'Alt' && !alt) {
    e.preventDefault()
    alt = true
    update()
    if (lastPointer) showTarget(lastPointer)
  }
  if (mode && e.key.toLowerCase() === 'r' && !e.repeat) {
    rotateDraft()
    return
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
  if (e.key === 'Delete' && selected && !e.repeat) {
    e.preventDefault()
    deleteSelection()
    return
  }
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
  read: () => ({ B, k, posts }),
  update,
  stop,
  icons,
  notice,
  save: (list, scale, preserve) => {
    reset()
    commit(list, scale, false, preserve)
  },
})

click('traffic', () => trafficIcon(v.toggleTraffic()))
v.home(k)
update()
if (innerWidth <= 760) $('aside').classList.add('closed')
