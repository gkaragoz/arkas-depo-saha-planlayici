import { isPanel, panelCamera } from './panel-camera.js'
import { cargoLabels, labelTargets } from './scene-labels.js'
import { managePresentation } from './presentation.js'
import { timingMap } from './cue-list.js'
import { createAreaTool } from './area-tool.js'
import { validAreas, closest, dist } from './area-model.js'
import { createRuler, validMeasures, normalizeLabels } from './ruler.js'
import { stacks, transform, overlap, removeContainers } from './group.js'
import { copyLane, snapshot } from './copy.js'
import { placement, exposed, preserveStays } from './placement.js'
import * as studio from './studio.js'
import { respace } from './planning.js'
import { roads } from './operations.js'
import '@fontsource-variable/inter'
import './style.css'
import {
  createIcons,
  MapPin,
  Zap,
  Pentagon,
  Building2,
  Building,
  Route,
  Fence,
  ListOrdered,
  Lightbulb,
  ChevronDown,
  CloudCheck,
  Undo2,
  Redo2,
  Download,
  FileDown,
  Tag,
  Satellite,
  Ruler,
  Eye,
  EyeOff,
  Film,
  Weight,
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
  outline,
  striped,
  validBounds,
  footprint,
  intersects,
  useBounds,
} from './layout.js'
import { metrics, regions, stageNames } from './survey.js'
const icons = () =>
  createIcons({
    icons: {
      MapPin,
      Zap,
      Pentagon,
      Building2,
      Building,
      Route,
      Fence,
      ListOrdered,
      Lightbulb,
      ChevronDown,
      CloudCheck,
      Undo2,
      Redo2,
      Download,
      FileDown,
      Tag,
      Satellite,
      Ruler,
      Eye,
      EyeOff,
      Film,
      Weight,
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
const revision = 13
const backupKey = store + '-before-' + revision
let lastSaved = localStorage.getItem(store),
  saveError = ''
function backupLink() {
  const key = Array.from(
    { length: revision },
    (_, i) => store + '-before-' + (revision - i),
  ).find((key) => localStorage.getItem(key))
  el('backup').hidden = !key
  el('backup').onclick = () => {
    const a = document.createElement('a')
    a.download = key + '.json'
    a.href = URL.createObjectURL(
      new Blob([localStorage.getItem(key)], { type: 'application/json' }),
    )
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
}
backupLink()
window.addEventListener('beforeunload', (e) => {
  if (saveError) {
    e.preventDefault()
    e.returnValue = true
  }
})
let lighting = false,
  post = null,
  postMode = ''
let {
  B,
  k,
  sample,
  posts = defaultPosts,
  bounds = striped,
  stages = regions,
  measures = [],
  measureLabels = [],
  areas = [],
  postLabels = {},
  presentation = null,
} = JSON.parse(lastSaved || 'null') || {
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
const state = () => ({
  B,
  k,
  sample,
  posts,
  bounds,
  stages,
  measures,
  measureLabels,
  areas,
  postLabels,
  presentation,
})
function notice(s) {
  clearTimeout(timer)
  el('notice').textContent = s
  timer = setTimeout(() => (el('notice').textContent = ''), 3000)
}
function apply(q) {
  ;({
    B,
    k,
    sample,
    posts,
    bounds,
    stages,
    measures,
    measureLabels,
    areas,
    postLabels,
    presentation,
  } = q)
  try {
    if (
      localStorage.getItem(store) !== lastSaved ||
      JSON.parse(lastSaved || 'null')?.revision > revision
    )
      throw Error('conflict')
    if (
      lastSaved &&
      (JSON.parse(lastSaved).revision ?? 0) < revision &&
      !localStorage.getItem(backupKey)
    ) {
      localStorage.setItem(backupKey, lastSaved)
      backupLink()
    }
    const raw = JSON.stringify({ ...q, revision })
    localStorage.setItem(store, raw)
    lastSaved = raw
    saveError = ''
  } catch (error) {
    saveError =
      error.message === 'conflict'
        ? 'Kayıt başka sekmede değişti'
        : 'Depolama alanı yetersiz'
    notice(saveError + ' · Kaydedilemedi, planı dışa aktarın')
  }
  update()
}
function commit(
  list,
  scale = k,
  example = false,
  keepPaths = false,
  nextPosts = posts,
  nextBounds = bounds,
  nextStages = stages,
  nextMeasures = measures,
  nextAreas = areas,
  nextLabels = postLabels,
  nextMeasureLabels = measureLabels,
  nextPresentation = presentation,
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
  apply({
    B: list,
    k: scale,
    sample: example,
    posts: nextPosts,
    bounds: nextBounds,
    stages: nextStages,
    measures: nextMeasures,
    measureLabels: nextMeasureLabels,
    areas: nextAreas,
    presentation: nextPresentation,
    postLabels: Object.fromEntries(
      nextPosts
        .filter(
          (p) =>
            typeof nextLabels[p[3]] === 'string' && nextLabels[p[3]].trim(),
        )
        .map((p) => [p[3], nextLabels[p[3]].trim().slice(0, 70)]),
    ),
  })
}
function restore(a, b) {
  if (!a.length) return
  b.push(state())
  const previousScale = k
  const keepEditor = editingBounds,
    keepRuler = ruler.active,
    keepAreas = areaTool.active
  reset()
  editingBounds = keepEditor
  if (keepRuler) ruler.open()
  if (keepAreas) areaTool.open(false)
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
function baseOf(b) {
  return !b.y ? b : B.find((a) => !a.y && a.x === b.x && a.z === b.z)
}
function labelText(b) {
  return [baseOf(b)?.stackLabel, b.label].filter(Boolean).join(' · ')
}
function editLabels() {
  const boxes = group()
  const bases = [...new Set(boxes.map(baseOf).filter(Boolean))]
  const fields = [
    ['containerLabel', 'label', boxes],
    ['stackLabel', 'stackLabel', bases],
  ]
  el('labelScope').textContent =
    boxes.length === 1
      ? 'Konteyner #' + boxes[0].id + ' · İstif tabanı #' + bases[0].id
      : boxes.length + ' konteyner · ' + bases.length + ' istif'
  const options = new Set(
    B.flatMap((a) => [a.label, a.stackLabel]).filter(Boolean),
  )
  el('labelOptions').replaceChildren(
    ...[...options].map((s) => new Option(s, s)),
  )
  const dirty = new Set()
  const groups = cargoLabels(B, true)
  for (const [id, key, items] of fields) {
    const actions = el(id + 'Actions')
    actions.replaceChildren()
    const { direct, targets } = labelTargets(B, items, key, groups)
    function addDelete(list, caption) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'labelDelete'
      button.textContent = caption
      button.onclick = () => {
        const ids = new Set(list.map((b) => b.id))
        const updated = B.map((b) => {
          if (!ids.has(b.id)) return b
          const next = { ...b }
          delete next[key]
          delete next[key + 'Batch']
          return next
        })
        const pending = fields.find(
          ([, other]) => other !== key && dirty.has(other),
        )
        const draft = pending && el(pending[0]).value
        el('labelDialog').close()
        commit(updated, k, false, true)
        if (pending) {
          editLabels()
          const input = el(pending[0])
          input.value = draft
          input.oninput()
          input.focus()
        }
        notice(ids.size + ' etiket silindi · Ctrl+Z ile geri al')
      }
      actions.append(button)
    }
    if (direct.length)
      addDelete(
        direct,
        direct.length === 1
          ? 'Etiketi sil'
          : 'Seçili etiketleri sil (' + direct.length + ')',
      )
    if (targets.length > direct.length)
      addDelete(targets, 'Grup etiketini sil (' + targets.length + ')')
    const input = el(id)
    const values = new Set(items.map((a) => a[key] || ''))
    input.value = values.size === 1 ? [...values][0] : ''
    input.placeholder =
      values.size > 1
        ? 'Karışık · değiştirilmez'
        : key === 'label'
          ? 'Örn. İhracat 24A'
          : 'Örn. Alt istif'
    input.oninput = () => dirty.add(key)
  }
  el('labelForm').onsubmit = (e) => {
    e.preventDefault()
    const changes = new Map()
    for (const [id, key, items] of fields) {
      if (!dirty.has(key)) continue
      const value = el(id).value.trim()
      const batch = value && items.length > 1 ? crypto.randomUUID() : null
      for (const a of items) {
        const next = changes.get(a) || { ...a }
        if (batch) next[key + 'Batch'] = batch
        else delete next[key + 'Batch']
        if (value) next[key] = value
        else delete next[key]
        changes.set(a, next)
      }
    }
    el('labelDialog').close()
    if (changes.size) {
      commit(
        B.map((a) => changes.get(a) ?? a),
        k,
        false,
        true,
      )
      notice('Etiketler kaydedildi · Ctrl+Z ile geri al')
    }
  }
  el('labelDialog').showModal()
  el('containerLabel').focus()
}
click('cancelLabels', () => el('labelDialog').close())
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
let clipboard = [],
  pull,
  lastRun
function freshCopy(item, id) {
  const copy = { ...item, id }
  delete copy.labelBatch
  delete copy.stackLabelBatch
  return copy
}
function copySelection() {
  clipboard = snapshot(group())
  notice(clipboard.length + ' konteyner kopyalandı · Ctrl+V ile yerleştir')
}
function paste() {
  if (!clipboard.length) return
  reset()
  if (clipboard.length === 1) {
    const [b] = clipboard
    dimensions.forEach(
      (a, i) => (a.value = [Math.max(b.w, b.d), Math.min(b.w, b.d), b.h][i]),
    )
    rot = +(b.d > b.w)
    color = b.color
    tabs('types', 3)
    anchor = b
    mode = 'add'
  } else mode = 'paste'
  update()
  if (innerWidth <= 760) $('aside').classList.add('closed')
  notice('Yapıştırmak için konum seçin · Esc ile iptal')
}
function insertCopies(items) {
  if (!items) return notice('Yerleşim sınırı, direk veya konteyner engelliyor.')
  if (B.length + items.length > 5000)
    return notice('Plan sınırı · 5.000 konteyner')
  const id = nextId()
  const added = items.map((a, i) => freshCopy(a, id + i))
  reset()
  picked = added
  selected = added[0]
  commit([...B, ...added])
  notice(added.length + ' konteyner yapıştırıldı · Ctrl+Z ile geri al')
}
function groupDestination(e, show) {
  const p = v.floorPoint(e)
  if (!p) return
  const items = mode === 'paste' ? clipboard : picked
  const origin = mode === 'paste' ? items[0] : selected
  const unit = snap ? step / 1000 : 0.001
  const dx = Math.round((p.x - origin.x) / unit) * unit,
    dz = Math.round((p.z - origin.z) / unit) * unit
  const moved =
    gap() >= 0 && gap() <= 50
      ? transform(B, items, k, dx, dz, false, gap(), posts)
      : undefined
  if (show)
    v.previewGroup(
      moved || items.map((b) => ({ ...b, x: b.x + dx, z: b.z + dz })),
      !!moved,
    )
  return moved
}
const ruler = createRuler(
  v,
  state,
  (next, labels) =>
    commit(
      B,
      k,
      sample,
      true,
      posts,
      bounds,
      stages,
      next,
      areas,
      postLabels,
      labels,
    ),
  stop,
)
const areaTool = createAreaTool(
  v,
  state,
  (next) => commit(B, k, sample, true, posts, bounds, stages, measures, next),
  stop,
)
click('areaTool', () => {
  const open = !areaTool.active
  reset()
  if (open) areaTool.open()
  update()
})
click('ruler', () => {
  const open = !ruler.active
  reset()
  if (open) ruler.open()
  update()
})
function reset() {
  ruler.close()
  areaTool.close()
  editingBounds = false
  selectedVertex = null
  lastRun = null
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
let stageIndex = -1
function editShape() {
  return stages[stageIndex] ?? bounds
}
function gridStage() {
  return stages[editingBounds ? stageIndex : +el('zoneLimit').value]
}
function revisedStages(poly) {
  return stages.map((p, i) => (i === stageIndex ? poly : p))
}
function commitBoundary(next) {
  if (stageIndex < 0) commit(B, k, sample, true, posts, next)
  else commit(B, k, sample, true, posts, bounds, revisedStages(next))
}
el('shapeSelect').onchange = (e) => {
  selectedVertex = null
  stageIndex = +e.target.value
  update()
}
el('zoneLimit').onchange = () => update()
let editingBounds = false,
  vertexDrag
const gridKey = store + '-grid'
let gridSaved = localStorage.getItem(gridKey)
try {
  const prefs = JSON.parse(gridSaved)
  if (
    prefs &&
    prefs.values.length === 3 &&
    prefs.values.every((n) => n >= 1 && n <= 50) &&
    prefs.gap >= 0 &&
    prefs.gap <= 50
  ) {
    dimensions.forEach((n, i) => (n.value = prefs.values[i]))
    el('zoneLimit').value = prefs.limit ?? '-1'
    rot = prefs.rot === 1 ? 1 : 0
    el('gap').value = prefs.gap
    tabs('types', prefs.type ?? 3)
  }
} catch {
  gridSaved = null
}
function drawGrid(poly, b = box(), cells = null, mask = gridStage()) {
  const g = gap()
  v.pavement(
    poly,
    valid(b) && g >= 0 && g <= 50 ? b : null,
    g,
    k,
    anchor,
    posts,
    cells,
    mask,
  )
  if (valid(box()) && g >= 0 && g <= 50) {
    const data = JSON.stringify({
      values: dimensions.map((i) => i.valueAsNumber),
      rot,
      gap: g,
      limit: el('zoneLimit').value,
      type: [...el('types').children].findIndex((b) =>
        b.classList.contains('active'),
      ),
    })
    if (gridSaved !== data)
      try {
        localStorage.setItem(gridKey, data)
        gridSaved = data
      } catch {}
  }
}
function boundaryIssue(poly) {
  if (stageIndex >= 0)
    return validBounds(poly, regions[stageIndex])
      ? ''
      : 'Etap sınırı kendi üzerinden geçemez veya saha dışına taşamaz.'
  if (!validBounds(poly))
    return 'Sınır saha içinde kalmalı ve kendi üzerinden geçmemeli.'
  const p = yard(k, poly)
  const blocked = B.find((b) => !b.y && !fits(b, p, []))
  return blocked ? 'Konteyner #' + blocked.id + ' sınır dışında kalıyor.' : ''
}
let selectedVertex = null,
  insertion
const addVertex = el('insertVertex')
function hideInsertion() {
  insertion = null
  addVertex.hidden = true
}
v.controls.addEventListener('change', hideInsertion)
function hoverEdge(e) {
  if (!editingBounds || vertexDrag || e.buttons) return hideInsertion()
  insertion = v.vertexTarget(e, editShape())
  if (!insertion) return hideInsertion()
  addVertex.style.left = insertion.left + 'px'
  addVertex.style.top = insertion.top + 'px'
  addVertex.hidden = false
}
function addCorner(target) {
  if (!editingBounds || !target || vertexDrag) return
  const next = editShape().slice()
  next.splice(target.index, 0, target.point)
  const issue = boundaryIssue(next)
  if (issue) return notice(issue)
  selectedVertex = target.index
  commitBoundary(next)
}
addVertex.onclick = () => addCorner(insertion)
addVertex.onpointermove = (e) => {
  if (e.target.tagName !== 'B' && !e.buttons) hoverEdge(e)
}
addVertex.onpointerleave = (e) => {
  if (e.relatedTarget !== v.canvas) hideInsertion()
}
function deleteCorner() {
  if (selectedVertex === null || !editingBounds || vertexDrag) return
  const next = editShape().filter((_, i) => i !== selectedVertex)
  if (next.length < 3) return notice('Sınırda en az üç köşe kalmalı.')
  const issue = boundaryIssue(next)
  if (issue) return notice(issue)
  selectedVertex = null
  commitBoundary(next)
}
click('deleteVertex', deleteCorner)
function displayVertices(poly) {
  el('usable').textContent = fmt(Math.abs(metrics(poly)[0]) * k * k) + ' m²'
  el('deleteVertex').hidden = selectedVertex === null
  el('deleteVertex').textContent = 'Köşe ' + (selectedVertex + 1) + ' · Sil'
  v.editVertices(poly, beginVertex, selectedVertex)
}
function renderBounds() {
  hideInsertion()
  document.body.classList.toggle('editingBounds', editingBounds)
  el('boundaryBar').hidden = !editingBounds
  el('bounds').classList.toggle('chosen', editingBounds)
  el('bounds').setAttribute('aria-pressed', editingBounds)
  v.updateStages(
    stages,
    editingBounds ? stageIndex : -1,
    el('regions').classList.contains('on'),
  )
  if (editingBounds) displayVertices(editShape())
  else v.editVertices()
}
function beginVertex(e, i) {
  if (e?.button || vertexDrag) return
  hideInsertion()
  selectedVertex = i
  displayVertices(editShape())
  if (!e) return
  const start = v.floorPoint(e, 0.32)
  if (!start) return
  e.preventDefault()
  const button = e.currentTarget
  button.setPointerCapture(e.pointerId)
  v.controls.enabled = false
  vertexDrag = { button, id: e.pointerId }
  function move(ev) {
    if (ev.pointerId !== e.pointerId || !vertexDrag) return
    if (
      !vertexDrag.next &&
      Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3
    )
      return
    const pos = v.floorPoint(ev, 0.32)
    if (!pos) return
    const shape = editShape()
    const next = shape.slice()
    const x = Math.round((shape[i][0] * k + pos.x - start.x) * 1000) / 1000
    const z = Math.round((shape[i][1] * k + pos.z - start.z) * 1000) / 1000
    next[i] = [x / k, z / k]
    const issue = boundaryIssue(next)
    vertexDrag.next = next
    vertexDrag.issue = issue
    button.classList.toggle('invalid', !!issue)
    if (!issue) {
      if (stageIndex < 0) drawGrid(next)
      else {
        drawGrid(bounds, box(), null, next)
        v.updateStages(revisedStages(next), stageIndex, true)
      }
      displayVertices(next)
    }
    tip(
      ev,
      issue || 'X ' + fmt(x, 3) + ' · Z ' + fmt(z, 3) + ' m',
      issue ? 'invalid' : 'valid',
    )
  }
  button.onpointermove = move
  button.onpointerup = (ev) => {
    if (ev.pointerId === e.pointerId) {
      move(ev)
      finishVertex(true)
    }
  }
  button.onpointercancel = button.onlostpointercapture = () =>
    finishVertex(false)
}
function finishVertex(save) {
  if (!vertexDrag) return
  const { button, id, next, issue } = vertexDrag
  vertexDrag = null
  button.onpointerup =
    button.onpointermove =
    button.onpointercancel =
    button.onlostpointercapture =
      null
  button.classList.remove('invalid')
  if (button.hasPointerCapture(id)) button.releasePointerCapture(id)
  v.controls.enabled = true
  if (
    save &&
    next &&
    !issue &&
    JSON.stringify(next) !== JSON.stringify(editShape())
  )
    commitBoundary(next)
  else {
    update()
    if (save && issue) notice(issue)
  }
}
click('bounds', () => {
  if (editingBounds) return stop()
  reset()
  editingBounds = true
  stageIndex = -1
  el('shapeSelect').value = '-1'
  camera(false)
  v.home(k, true)
  update()
  notice('Çizgiye gelerek köşe ekleyin · Köşeyi seçip Del ile silin')
})
click('exitBounds', stop)
click('originalBounds', () => {
  const original = regions[stageIndex] ?? striped
  const issue = boundaryIssue(original)
  if (issue) return notice(issue)
  selectedVertex = null
  commitBoundary(original)
})
function update() {
  useBounds(bounds)
  if (mode || selected || multi || lighting || studio.active()) setObjects(true)
  ruler.sync()
  areaTool.sync()
  const zones = stages.map((p) => Math.abs(metrics(p)[0]))
  const stageDifference = area(1) - zones.reduce((sum, n) => sum + n, 0)
  roads([])
  const b = draft || selected || box(),
    moving = mode === 'move',
    placing = !!mode
  const many = picked.length > 1,
    batch = mode === 'batch' || mode === 'paste'
  const arr =
    mode === 'batch'
      ? B.filter((a) => !picked.includes(a))
      : moving
        ? B.filter((a) => a !== selected)
        : B
  obstacles = arr
  el('cursorNote').hidden = true
  v.canvas.style.cursor =
    placing || ruler.active || areaTool.active ? 'crosshair' : 'grab'
  v.draw(arr, k, new Set(group().map((a) => a.id)))
  v.origin(moving ? selected : null)
  const handles = selected && !many && !placing && !multi
  v.tagSelection(!handles && !many && !placing ? selected : null)
  v.showHandles(handles ? selected : null)
  v.preview()
  targets =
    placing && !batch && valid(b) && gap() >= 0 && gap() <= 50
      ? slots(b, arr, gap(), k, anchor, posts)
      : []
  if (gridStage() && targets.length) {
    const clip = yard(k, gridStage())
    targets = targets.filter((b) => fits(b, clip, []))
  }
  drawGrid(bounds, b, placing && !batch && snap && !alt ? targets : null)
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
  el('clearAll').disabled = !B.length || !objectsVisible
  el('options').hidden = !!selected
  $('h2').textContent = many
    ? picked.length + ' konteyner seçili'
    : selected
      ? (moving ? 'Taşı · #' : 'Konteyner #') + selected.id
      : 'Konteyner ekle'
  el('selected').innerHTML = selected
    ? `<p class="boxInfo">${fmt(b.w, 3)} × ${fmt(b.d, 3)} × ${fmt(b.h, 3)} m <b>${1 + B.filter((a) => a.x === b.x && a.z === b.z && a.y < b.y).length}. kat</b></p>
 <div class="actions" id="boxActions"><button id="stack"><i data-lucide="layers"></i>Üste ekle</button><button id="copy"><i data-lucide="copy"></i>Kopyala</button><button id="focus"><i data-lucide="focus"></i>Odakla</button><button id="delete"><i data-lucide="trash-2"></i>Sil</button></div>
 <button id="labels"><i data-lucide="tag"></i><span></span></button>
 <button id="back"><i data-lucide="x"></i>Seçimi kaldır</button>`
    : ''
  if (selected) {
    el('labels').hidden = placing
    el('labels').querySelector('span').textContent = many
      ? 'Seçimi etiketle'
      : labelText(selected) || 'Etiket ekle'
    el('labels').title = 'Konteyner ve istif etiketlerini düzenle'
    click('labels', editLabels)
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
              i + 1 + '. kat · #' + a.id + (a.label ? ' · ' + a.label : ''),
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
      el('stack').hidden = true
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
      delete q.label
      delete q.stackLabel
      delete q.labelBatch
      delete q.stackLabelBatch
      selected = q
      commit([...B, q])
    })
    click('copy', () => {
      copySelection()
      paste()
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
          ? 'Taşımak için gövdeyi, kopyalamak için okları sürükleyin.'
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
  el('select').classList.toggle(
    'on',
    !placing && !multi && !ruler.active && !areaTool.active,
  )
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
  if (mode === 'paste')
    el('hint').textContent =
      clipboard.length + ' konteyneri yapıştırmak için tıklayın · Esc ile iptal'
  if (handles)
    el('hint').textContent =
      'Okları çekerek çoğaltın · Ctrl+C Kopyala · Ctrl+V Yapıştır'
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
  if (saveError) el('saved').textContent = 'Kaydedilemedi'
  renderLights()
  v.showTimings(timingMap(state()))
  renderBounds()
  icons()
}
let tool = 'lights',
  panelType = 'small'
tabs('panelTypes', 0)
const sizes = ['eqW', 'eqD', 'eqH'].map(el)
let roadStart = null
const tools = {
  bridges: ['Kantar', 'Araç kantarı', 'weight'],
  buildings: ['Bina', 'Katlı bina', 'building'],
  offices: ['Ofis', 'Konteyner ofis', 'building-2'],
  fences: ['Çit', 'Tel çit', 'fence'],
  lanes: ['Yol', 'Yol çiz', 'route'],
  lights: ['Direk', 'Aydınlatma', 'lightbulb'],
  panels: ['Pano', 'Elektrik panoları', 'zap'],
}
function kind(p) {
  if (p[4] === 'fence') return 'fences'
  if (p[4] === 'building') return 'buildings'
  if (p[4] === 'bridge') return 'bridges'
  return p[4] === 'road'
    ? 'lanes'
    : p[4] === 'office'
      ? 'offices'
      : p[4]
        ? 'panels'
        : 'lights'
}
function nameOf(p) {
  return tools[kind(p)][0] + ' #' + p[3]
}
function sizeValues() {
  return sizes.map((i) => i.valueAsNumber)
}
function setSizes(type, values) {
  panelType = type
  tabs('panelTypes', type === 'small' ? 0 : 1)
  values.forEach((n, i) => (sizes[i].value = n))
}
Array.from(el('panelTypes').children).forEach(
  (btn, i) =>
    (btn.onclick = () =>
      i
        ? setSizes('large', [2, 0.8, 2.2])
        : setSizes('small', [0.8, 0.4, 1.2])),
)
function floorSummary() {
  const n = el('floorCount').valueAsNumber,
    h = el('eqH').valueAsNumber
  el('floorSummary').textContent =
    Number.isInteger(n) && n >= 1 && n <= 100 && h >= 0.05 && h <= 50
      ? 'Toplam ' + fmt(n * h, 3) + ' m'
      : 'Kat ve yüksekliği kontrol et'
}
el('floorCount').oninput = el('eqH').oninput = floorSummary
function openLights(chosen = null, action = '', target = tool) {
  reset()
  lighting = true
  post = chosen
  const previous = tool
  tool = chosen ? kind(chosen) : target
  roadStart = null
  if (previous !== tool && tool === 'bridges') setSizes('bridge', [18, 3, 0.35])
  if (previous !== tool) el('bridgeAngle').value = 0
  if (post?.[4])
    el('bridgeAngle').value = +(((post[7] ?? 0) * 180) / Math.PI).toFixed(8)
  if (previous !== tool && tool === 'buildings') {
    setSizes('building', [12, 8, 3])
    el('floorCount').value = 2
  }
  if (previous !== tool && tool === 'offices') setSizes('office', [6, 2.4, 2.6])
  if (previous !== tool && tool === 'panels') setSizes('small', [0.8, 0.4, 1.2])
  postMode = action
  if (post?.[4] === 'fence') el('fenceHeight').value = post[2]
  else if (post?.[4] === 'road') el('roadWidth').value = post[6]
  else if (post?.[4] === 'building') {
    el('floorCount').value = post[8]
    setSizes('building', [post[5], post[6], +(post[2] / post[8]).toFixed(9)])
  } else if (post?.[4]) setSizes(post[4], [post[5], post[6], post[2]])
  $('aside').classList.toggle('closed', !!action && innerWidth <= 760)
  update()
}
function renderLights() {
  el('clearAll').hidden = lighting
  v.drawPosts(posts, post, lighting, postLabels)
  el('body').hidden = lighting
  el('postPanel').hidden = !lighting
  for (const id in tools) {
    const active = lighting && tool === id
    el(id).classList.toggle('chosen', active)
    el(id).setAttribute('aria-pressed', active)
  }
  const [label, title, icon] = tools[tool]
  $('.heading em').innerHTML =
    '<i data-lucide="' + (lighting ? icon : 'package-plus') + '"></i>'
  if (!lighting) return
  $('h2').textContent =
    postMode === 'add' ? label + ' ekle' : post ? nameOf(post) : title
  const options = posts.filter((a) => kind(a) === tool)
  el('postList').replaceChildren(
    new Option(label + ' seç · ' + options.length + ' adet', ''),
    ...options.map(
      (a) =>
        new Option(
          nameOf(a) +
            (postLabels[a[3]] ? ' · ' + postLabels[a[3]] : '') +
            (a[4] === 'building' ? ' · ' + a[8] + ' kat' : '') +
            ' · ' +
            (a[4] ? [a[5], a[6], a[2]].join(' × ') : a[2]) +
            ' m',
          a[3],
        ),
    ),
  )
  el('postList').setAttribute('aria-label', label + ' seç')
  el('postList').value = post?.[3] ?? ''
  el('postList').title = el('postList').selectedOptions[0]?.text || ''
  el('postLabel').value = postLabels[post?.[3]] || ''
  el('postLabelDelete').hidden = !el('postLabel').value
  el('fenceRow').hidden = tool !== 'fences' || postMode === 'move'
  el('postActions').hidden = !post || !!postMode
  if (post)
    el('postInfo').textContent =
      'X ' + fmt(post[0] * k) + ' m · Z ' + fmt(post[1] * k) + ' m'
  el('heightRow').hidden = tool !== 'lights' || postMode === 'move'
  el('roadRow').hidden = tool !== 'lanes' || postMode === 'move'
  el('roadAlignRow').hidden = tool !== 'bridges'
  el('eqW').parentElement.firstChild.textContent =
    tool === 'bridges' ? 'Boy (m)' : 'En (m)'
  el('eqD').parentElement.firstChild.textContent =
    tool === 'bridges' ? 'En (m)' : 'Derinlik (m)'
  el('floorRow').hidden = tool !== 'buildings'
  el('eqH').parentElement.firstChild.textContent =
    tool === 'buildings' ? 'Kat yüksekliği (m)' : 'Yükseklik (m)'
  if (tool === 'buildings') floorSummary()
  el('panelTypes').hidden = tool !== 'panels'
  el('equipment').hidden =
    tool === 'lanes' ||
    tool === 'fences' ||
    tool === 'lights' ||
    postMode === 'move'
  el('eqResize').textContent =
    tool === 'buildings'
      ? 'Bina değişikliklerini uygula'
      : 'Ölçü ve açıyı uygula'
  el('eqResize').hidden = !post || !!postMode
  el('postAdd').innerHTML = postMode
    ? '<i data-lucide="x"></i>İptal · Esc'
    : '<i data-lucide="plus"></i>' + label + ' ekle'
  el('postHelp').textContent = postMode
    ? 'Haritada serbestçe konum seçin. Kırmızı alanlar uygun değil.'
    : tool === 'lights'
      ? 'Haritadan veya listeden bir direk seçin.'
      : 'Açı girip uygula veya R ile 90° döndür. Shift+R sola döndürür.'
  el('hint').textContent = postMode
    ? 'Konum seçin · Esc ile iptal'
    : label + ' seçin · Del ile silin · Ctrl+Z ile geri alın'
  if (tool === 'bridges')
    el('postHelp').textContent =
      'Uzunluk, genişlik ve yükseklik metre cinsindendir. Yola hizala açıkken kantar yolun açısını alır.'
  if (tool === 'fences') {
    el('postHelp').textContent =
      'Başlangıca ve köşelere tıkla. Saha, etap, alan ve çit uçlarına yakalanır. Alt ile serbest çiz. Esc ile bitir.'
    el('postAdd').textContent =
      postMode === 'add' ? 'Çizimi bitir' : postMode ? 'İptal' : 'Tel çit çiz'
    if (postMode === 'add')
      el('hint').textContent = roadStart
        ? 'Sonraki nokta · Esc ile bitir'
        : 'Çitin başlangıcını seç'
  }
  if (tool === 'lanes') {
    el('postHelp').textContent =
      'Genişliği girin. Başlangıca ve her dönüş noktasına tıklayın. Her parça ayrı kaydedilir. Esc ile bitirin.'
    if (postMode === 'add') {
      el('postAdd').textContent = 'Çizimi bitir'
      el('hint').textContent = roadStart
        ? 'Sonraki noktayı seçin · Esc ile bitir'
        : 'Yolun başlangıcını seçin'
    } else if (!postMode) el('postAdd').textContent = 'Yol çiz'
  }
  v.canvas.style.cursor = postMode ? 'crosshair' : 'grab'
}
function savePost(next) {
  const message = next ? (post ? ' güncellendi' : ' eklendi') : ' silindi'
  const label = nameOf(next || post)
  const list = post ? posts.filter((a) => a !== post) : posts
  reset()
  lighting = true
  post = next
  if (next?.[4])
    el('bridgeAngle').value = +(((next[7] ?? 0) * 180) / Math.PI).toFixed(8)
  $('aside').classList.remove('closed')
  commit(B, k, false, false, next ? [...list, next] : list)
  notice(label + message + ' · Ctrl+Z ile geri al')
}
function equipment(x, z, id) {
  if (tool === 'lights') return [x, z, Number(el('postHeight').value), id]
  const [w, d, h] = sizeValues()
  if (tool === 'bridges')
    return [x, z, h, id, 'bridge', w, d, bridgeAngle(x, z)]
  const data = [x, z, h, id, panelType, w, d]
  const angle = (el('bridgeAngle').valueAsNumber * Math.PI) / 180
  if (tool === 'buildings') {
    const floors = el('floorCount').valueAsNumber
    return [x, z, +(h * floors).toFixed(9), id, 'building', w, d, angle, floors]
  }
  if (angle !== 0) data.push(angle)
  return data
}
function bridgeAngle(
  x,
  z,
  angle = (el('bridgeAngle').valueAsNumber * Math.PI) / 180,
) {
  if (el('alignRoad').checked) {
    const road = posts.find(
      (a) =>
        a[4] === 'road' &&
        intersects(footprint(a, k), { x: x * k, z: z * k, w: 0, d: 0 }),
    )
    if (road) return road[7]
  }
  return angle
}
el('bridgeAngle').oninput = () => {
  if (tool === 'bridges') el('alignRoad').checked = false
}
function turnEquipment(step) {
  const field = el('bridgeAngle')
  const prev = field.value
  const align = el('alignRoad').checked
  field.value = ((field.valueAsNumber || 0) + step) % 360
  if (tool === 'bridges') el('alignRoad').checked = false
  if (post && !postMode) {
    const next = equipment(post[0], post[1], post[3])
    const issue = checkEquipment(next)
    if (issue) {
      field.value = prev
      el('alignRoad').checked = align
      return notice(issue)
    }
    savePost(next)
  } else if (postMode && lastPostPointer) pointPost(lastPostPointer, false)
}
let lastPostPointer
click('turnLeft', () => turnEquipment(-90))
click('turnRight', () => turnEquipment(90))
function checkEquipment(next) {
  return poleIssue(
    next,
    posts.filter((a) => a !== post),
    B,
    k,
  )
}
function snapFence(e, q) {
  if (e.altKey || !el('snapFence').checked) return
  const rect = v.canvas.getBoundingClientRect(),
    cursor = [e.clientX - rect.left, e.clientY - rect.top]
  let best = 13,
    match
  function consider(p, penalty = 0) {
    const s = v.screenPoint(p)
    if (!s) return
    const score = dist(s, cursor) + penalty
    if (score < best) {
      best = score
      match = p
    }
  }
  for (const p of [
    outline,
    bounds,
    ...stages,
    ...areas.flatMap((a) => a.rings),
  ])
    p.forEach((a, i) => {
      consider(a)
      consider(closest(q, a, p[(i + 1) % p.length]), 4)
    })
  for (const [x, z, , , type, w, , a] of posts)
    if (type === 'fence')
      for (const sign of [-1, 1])
        consider([
          x + (sign * w * Math.cos(a)) / (2 * k),
          z + (sign * w * Math.sin(a)) / (2 * k),
        ])
  return match
}
function pointPost(e, place) {
  lastPostPointer = e
  const point = v.floorPoint(e)
  if (!point) return v.previewPost()
  const id = post?.[3] ?? posts.reduce((max, a) => Math.max(max, a[3]), 0) + 1
  let x = Math.round(point.x * 1000) / 1000 / k,
    z = Math.round(point.z * 1000) / 1000 / k
  const fence = tool === 'fences'
  if ((tool === 'lanes' || fence) && !post) {
    const snap = fence && snapFence(e, [x, z])
    if (snap) [x, z] = snap
    const height = fence ? el('fenceHeight').valueAsNumber : 0.12,
      type = fence ? 'fence' : 'road'
    if (fence && !(height >= 0.3 && height <= 10))
      return notice('Çit yüksekliği 0,3–10 m olmalı')
    const width = fence ? 0.1 : el('roadWidth').valueAsNumber
    if (!fence && !(width >= 0.5 && width <= 50))
      return notice('Yol genişliği 0,5–50 m olmalı')
    if (!roadStart) {
      if (place) {
        roadStart = [x, z]
        el('hint').textContent = 'Sonraki noktayı seçin · Esc ile bitir'
      }
      v.previewPost(
        [x, z, height, id, type, 0.5, fence ? 0.5 : width, 0],
        k,
        true,
      )
      if (fence)
        tip(e, snap ? 'Sınıra veya uca hizalı' : 'Başlangıç noktası', 'valid')
      return
    }
    const [u, t] = roadStart
    const length = Math.hypot(x - u, z - t) * k
    const segment = [
      (x + u) / 2,
      (z + t) / 2,
      height,
      id,
      type,
      length,
      width,
      Math.atan2(z - t, x - u),
    ]
    const reason = checkEquipment(segment)
    if (place) {
      if (reason) return notice(reason)
      roadStart = [x, z]
      v.previewPost()
      commit(B, k, false, false, [...posts, segment])
      return
    }
    v.previewPost(segment, k, !reason)
    tip(
      e,
      reason ||
        fmt(length) +
          (fence
            ? snap
              ? ' m · Hizalı'
              : ' m'
            : ' m · ' + width + ' m genişlik'),
      reason ? 'invalid' : 'valid',
    )
    return
  }
  const next = post ? [x, z, ...post.slice(2)] : equipment(x, z, id)
  if (post?.[4] && tool !== 'lanes' && tool !== 'fences') {
    const angle = (el('bridgeAngle').valueAsNumber * Math.PI) / 180
    if (tool === 'bridges') next[7] = bridgeAngle(x, z, angle)
    else if (angle !== 0 || next.length === 8) next[7] = angle
  }
  const issue = checkEquipment(next)
  if (place) return issue ? notice(issue) : savePost(next)
  v.previewPost(
    next.every((n) => typeof n !== 'number' || Number.isFinite(n))
      ? next
      : null,
    k,
    !issue,
  )
  tip(
    e,
    issue ||
      fmt(point.x, 3) +
        ' m · ' +
        fmt(point.z, 3) +
        ' m' +
        (next[4] && tool !== 'lanes' && tool !== 'fences'
          ? ' · ' + fmt(((next[7] ?? 0) * 180) / Math.PI) + '°'
          : ''),
    issue ? 'invalid' : 'valid',
  )
}
for (const id in tools)
  click(id, () => (lighting && tool === id ? stop() : openLights(null, '', id)))
click('postClose', stop)
click('eqResize', () => {
  const next = equipment(post[0], post[1], post[3])
  const issue = checkEquipment(next)
  if (issue) return notice(issue)
  savePost(next)
})
click('postAdd', () => {
  if (postMode) return openLights(post)
  if (
    tool === 'buildings' &&
    (!el('floorCount').value || !el('floorCount').checkValidity())
  )
    return notice('Kat sayısı 1–100 arasında tam sayı olmalı')
  if (
    tool !== 'lights' &&
    tool !== 'lanes' &&
    tool !== 'fences' &&
    !sizeValues().every((n) => n >= 0.05 && n <= 50)
  )
    return notice('Ölçüler 0,05–50 m arasında olmalı')
  openLights(null, 'add')
})
click('postMove', () => openLights(post, 'move'))
click('postFocus', () => {
  const panel = isPanel(post[4]) ? panelCamera(B, posts, k).view(post[3]) : null
  v.home(
    k,
    false,
    { x: post[0] * k, y: panel?.y ?? post[2] / 2, z: post[1] * k },
    panel,
  )
})
function savePostLabel() {
  if (!post || postMode) return
  const label = el('postLabel')
    .value.replace(/[\r\n]+/g, ' ')
    .trim()
  commit(B, k, sample, true, posts, bounds, stages, measures, areas, {
    ...postLabels,
    [post[3]]: label,
  })
  notice(label ? 'Etiket kaydedildi' : 'Etiket kaldırıldı')
}
click('postLabelSave', savePostLabel)
click('postLabelDelete', () => {
  el('postLabel').value = ''
  savePostLabel()
})
el('postLabel').onkeydown = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    savePostLabel()
  }
}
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
  if (lighting || ruler.active || areaTool.active) reset()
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
  if (lighting || ruler.active || areaTool.active) reset()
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
v.setupImagery()
let objectsVisible = true
function setObjects(show) {
  if (objectsVisible === show) return
  objectsVisible = show
  v.showObjects(show)
  const button = el('objects')
  button.setAttribute('aria-pressed', show)
  button.innerHTML =
    '<i data-lucide="' + (show ? 'eye' : 'eye-off') + '"></i>Objeler'
  document.body.classList.toggle('objectsHidden', !show)
  icons()
}
click('objects', () => {
  if (!ruler.active && !editingBounds && !areaTool.active) reset()
  setObjects(!objectsVisible)
  update()
})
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
      id === 'sample' ? striped : bounds,
      id === 'sample' ? regions : stages,
      measures,
      areas,
      id === 'sample' ? {} : postLabels,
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
click('pdf', async () => {
  const button = el('pdf')
  if (button.disabled) return
  // Use only committed objects, even while a placement preview is visible.
  const plan = structuredClone({
    ...state(),
    satellite:
      el('satellite').getAttribute('aria-pressed') === 'true'
        ? Number(el('satOpacity').value) / 100
        : 0,
    grid: { ...box(), gap: gap(), stage: Number(el('zoneLimit').value) },
  })
  button.disabled = true
  button.setAttribute('aria-busy', 'true')
  button.querySelector('span').textContent = 'Hazırlanıyor'
  notice('A3 kroki ve ölçü tabloları hazırlanıyor…')
  try {
    const { downloadPlan } = await import('./pdf.js')
    const pages = await downloadPlan(plan)
    notice(pages + ' sayfalık PDF hazır · A3 kağıda %100 ölçekte yazdırın.')
  } catch (error) {
    console.error(error)
    notice('PDF oluşturulamadı. Bağlantınızı kontrol edip tekrar deneyin.')
  } finally {
    button.disabled = false
    button.removeAttribute('aria-busy')
    button.querySelector('span').textContent = 'PDF indir'
  }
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
    if (!validMeasures(q.measures ?? []) || !validAreas(q.areas ?? []))
      throw Error()
    const importedBounds = q.bounds ?? striped
    const importedStages = q.stages ?? regions
    if (
      !Array.isArray(importedStages) ||
      importedStages.length !== 4 ||
      !importedStages.every((p, i) => validBounds(p, regions[i]))
    )
      throw Error()
    if (!validBounds(importedBounds)) throw Error()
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
        [a.label, a.stackLabel].some(
          (s) => s !== undefined && (typeof s !== 'string' || s.length > 70),
        ) ||
        ![a.x, a.z, a.y].every(Number.isFinite) ||
        !Number.isSafeInteger(a.id) ||
        !/^#[0-9a-f]{6}$/i.test(a.color) ||
        !fits(a, yard(q.k, importedBounds), importedPosts) ||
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
    commit(
      records,
      q.k,
      false,
      scheduleValid,
      importedPosts,
      importedBounds,
      importedStages,
      q.measures ?? [],
      q.areas ?? [],
      q.postLabels ?? {},
      normalizeLabels(q.measures ?? [], q.measureLabels),
      q.presentation ?? null,
    )
    v.home(k)
    dialog.close()
  } catch (error) {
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
  if (b.y) {
    delete b.stackLabel
    delete b.stackLabelBatch
  }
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
// Keep the editable tail scoped to the most recent uninterrupted pull.
// Pulling inward must never remove containers that predate that gesture.
function beginPull(e, handle) {
  if (pull || !selected || mode || studio.active() || e?.button) return
  const { node, axis, sign } = handle
  const y = selected.y + selected.h + 0.3
  const origin = e && v.floorPoint(e, y)
  if (e && !origin) return
  const lane = copyLane(selected, axis, sign, gap(), B, k, posts)
  const run =
    lastRun?.boxes === B &&
    lastRun.handle === handle &&
    lastRun.gap === gap() &&
    lastRun.tail.at(-1) === selected
      ? lastRun
      : null
  pull = {
    ...lane,
    handle,
    origin,
    y,
    source: selected,
    tail: run?.tail ?? [],
    base: run?.base ?? selected,
    stride: (axis === 'x' ? selected.w : selected.d) + gap(),
    start: e,
    moved: false,
    count: 0,
  }
  if (!e) return endPull(1)
  e.preventDefault()
  node.setPointerCapture(e.pointerId)
  v.controls.enabled = false
  v.showHandles(selected, handle)
  node.onpointermove = (ev) => {
    if (pull?.start === e && ev.pointerId === e.pointerId) previewPull(ev)
  }
  node.onpointerup = (ev) => {
    if (pull?.start !== e || ev.pointerId !== e.pointerId) return
    previewPull(ev)
    endPull(pull.moved ? pull.requested : 1)
  }
  node.onlostpointercapture = node.onpointercancel = (ev) => {
    if (pull?.start === e && ev.pointerId === e.pointerId) endPull()
  }
}
function previewPull(e) {
  const p = pull
  const { axis, sign } = p.handle
  const point = v.floorPoint(e, p.y)
  if (Math.hypot(e.clientX - p.start.clientX, e.clientY - p.start.clientY) > 4)
    p.moved = true
  const delta = point ? (point[axis] - p.origin[axis]) * sign : 0
  const n = (p.requested =
    p.moved && p.stride > 0 ? Math.round(delta / p.stride) : 0)
  const count = Math.max(-p.tail.length, Math.min(p.result.length, n))
  if (p.count !== count) {
    if (p.count < 0 || count < 0) {
      const hidden = new Set(count < 0 ? p.tail.slice(count) : [])
      v.draw(
        B.filter((a) => !hidden.has(a)),
        k,
        new Set(),
      )
    }
    p.count = count
    v.previewGroup(p.result.slice(0, Math.max(0, count)), true)
    v.showHandles(
      count > 0
        ? p.result[count - 1]
        : count < 0
          ? (p.tail.at(count - 1) ?? p.base)
          : p.source,
      p.handle,
    )
  }
  const label = count < 0 ? -count + ' kopyayı kaldır' : '+' + count + ' kopya'
  tip(
    e,
    label +
      (n > count
        ? ' · ' + p.reason
        : n < count
          ? ' · Başlangıç'
          : ' · Esc ile iptal'),
    n === count ? 'valid' : 'invalid',
  )
}
function endPull(requested = 0) {
  const p = pull
  pull = null
  const { node } = p.handle
  node.onpointermove =
    node.onpointerup =
    node.onpointercancel =
    node.onlostpointercapture =
      null
  if (p.start && node.hasPointerCapture(p.start.pointerId))
    node.releasePointerCapture(p.start.pointerId)
  v.controls.enabled = true
  el('cursorNote').hidden = true
  v.previewGroup()
  const count = Math.max(-p.tail.length, Math.min(requested, p.result.length))
  if (!count) {
    update()
    if (requested > 0) notice(p.reason)
    return
  }
  const id = nextId()
  const copies = p.result
    .slice(0, Math.max(0, count))
    .map((b, i) => freshCopy(b, id + i))
  const removed = new Set(count < 0 ? p.tail.slice(count) : [])
  const tail = [...p.tail.filter((a) => !removed.has(a)), ...copies]
  selected = tail.at(-1) ?? p.base
  picked = []
  commit([...B.filter((a) => !removed.has(a)), ...copies])
  const byId = new Map(B.map((a) => [a.id, a]))
  lastRun = {
    boxes: B,
    handle: p.handle,
    gap: gap(),
    base: byId.get(p.base.id),
    tail: tail.map((a) => byId.get(a.id)),
  }
  notice(
    Math.abs(count) +
      (count > 0 ? ' kopya eklendi' : ' kopya kaldırıldı') +
      ' · Ctrl+Z ile geri al',
  )
}
v.initHandles(beginPull)
let down
v.canvas.addEventListener(
  'pointerdown',
  (e) => {
    down = e
    if (ruler.active || areaTool.active || !objectsVisible) return
    if (
      studio.active() ||
      editingBounds ||
      lighting ||
      mode ||
      e.button ||
      hand
    )
      return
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
  if (vertexDrag) finishVertex(false)
  if (pull) endPull()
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
  if (areaTool.active) return areaTool.hover(e)
  if (ruler.active) return ruler.hover(e)
  if (editingBounds) return hoverEdge(e)
  if (studio.active()) return
  if (lighting) {
    if (e.buttons) {
      v.previewPost()
      el('cursorNote').hidden = true
      return
    }
    if (postMode) return pointPost(e, false)
    v.canvas.style.cursor = v.hitPost(e, true, tool === 'lanes')
      ? 'pointer'
      : 'grab'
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
  if (mode === 'batch' || mode === 'paste') {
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
    if (lamp) return tip(e, nameOf(lamp) + ' · Seç', 'inspect')
    if (b)
      tip(
        e,
        '#' +
          b.id +
          ' · ' +
          (labelText(b) || (above(b, B) ? 'Altta · Seç' : 'Sürükle veya seç')),
        'inspect',
      )
    else el('cursorNote').hidden = true
  }
})
v.canvas.addEventListener('pointerleave', (e) => {
  if (areaTool.active) return areaTool.hover(null)
  if (ruler.active) return ruler.hover(null)
  if (
    !addVertex.contains(
      e.relatedTarget instanceof Node ? e.relatedTarget : null,
    )
  )
    hideInsertion()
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
  if (areaTool.active) {
    if (!moved && !e.button) areaTool.place(e)
    return
  }
  if (ruler.active) {
    if (!moved && !e.button) ruler.place(e)
    return
  }
  if (editingBounds) {
    if (moved || e.button) return
    const target = v.vertexTarget(e, editShape())
    if (target) return addCorner(target)
    selectedVertex = null
    displayVertices(editShape())
    return
  }
  if (studio.active()) {
    if (!e.button && !moved) studio.pickPoint(e)
    return
  }
  if (lighting) {
    if (moved || e.button) return
    if (postMode) return pointPost(e, true)
    return openLights(v.hitPost(e, true, tool === 'lanes'))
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
  if (mode === 'paste') return insertCopies(groupDestination(e, false))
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
  if (document.querySelector('#filmDialog[open],#presentationManager[open]'))
    return
  if (studio.active()) return
  if (vertexDrag) {
    if (e.key === 'Escape') finishVertex(false)
    e.preventDefault()
    return
  }
  if (pull) {
    if (e.key === 'Escape') endPull()
    e.preventDefault()
    return
  }
  if (
    dialog.open ||
    el('labelDialog').open ||
    clearDialog.open ||
    e.target.matches('input,textarea,[contenteditable=true]')
  )
    return
  if (
    (ruler.active || areaTool.active) &&
    !((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase()))
  )
    return areaTool.active ? areaTool.key(e) : ruler.key(e)
  if (editingBounds && e.key === 'Delete') {
    e.preventDefault()
    if (!e.repeat) deleteCorner()
    return
  }
  if (
    (e.ctrlKey || e.metaKey) &&
    !drag &&
    !direct &&
    !lighting &&
    !editingBounds &&
    !e.altKey
  ) {
    const key = e.key.toLowerCase()
    if (key === 'c' && selected && !mode) {
      e.preventDefault()
      if (!e.repeat) copySelection()
      return
    }
    if (key === 'v' && clipboard.length) {
      e.preventDefault()
      if (!e.repeat) paste()
      return
    }
  }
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
  if (
    lighting &&
    tool !== 'lights' &&
    tool !== 'lanes' &&
    tool !== 'fences' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    e.key.toLowerCase() === 'r'
  ) {
    e.preventDefault()
    if (!e.repeat) turnEquipment(e.shiftKey ? -90 : 90)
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
  if ((mode === 'move' || mode === 'add') && e.key === 'Alt' && !alt) {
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
  stop: () => {
    setObjects(true)
    stop()
  },
  icons,
  notice,
  save: (list, scale, preserve) => {
    reset()
    commit(list, scale, false, preserve)
  },
})

function savePresentation(next) {
  commit(
    B,
    k,
    sample,
    true,
    posts,
    bounds,
    stages,
    measures,
    areas,
    postLabels,
    measureLabels,
    next,
  )
  if (!saveError) notice('Sunum sırası ve süreler kaydedildi')
}
click('manageFilm', () => {
  studio.closeStudio()
  managePresentation(state(), savePresentation)
})
click('film', async () => {
  studio.closeStudio()
  const { openFilm } = await import('./film.js')
  openFilm(structuredClone(state()), savePresentation)
})
click('traffic', () => trafficIcon(v.toggleTraffic()))
v.home(k)
update()
if (innerWidth <= 760) $('aside').classList.add('closed')
