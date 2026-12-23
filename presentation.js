import { cueList, settings } from './cue-list.js'
import './presentation.css'
export function managePresentation(data, onSave, external = false) {
  const rows = cueList(data),
    dialog = document.createElement('dialog')
  dialog.id = 'presentationManager'
  dialog.setAttribute('aria-labelledby', 'managerTitle')
  dialog.innerHTML = `<form id="cueForm">
 <div class="cueHead"><div><h2 id="managerTitle">Sunum yönetimi</h2><p id="cueTotal"></p></div><button type="button" aria-label="Kapat" id="cueClose">×</button></div>
 <p class="cueNote">Satırı sürükle veya sıra numarasını değiştir. Süre, kamera hedefe ulaştığında başlar.</p>
 <div class="cueRow cueLegend"><span></span><span>Sıra</span><span>Etiket</span><span>Süre (sn)</span><span>Taşı</span></div>
 <div id="cueRows"></div>
 <div class="cueBottom"><label><input type="checkbox" id="cueShow"> Sıra ve süreyi sahnede göster</label><button type="button" id="cueCancel">Vazgeç</button><button class="primary" id="cueSave">Kaydet</button></div>
 </form>`
  document.body.append(dialog)
  const get = (id) => dialog.querySelector('#' + id),
    list = get('cueRows')
  const show = get('cueShow')
  show.checked = data.presentation?.show ?? true
  if (external) {
    show.parentElement.textContent =
      'Bu JSON için yalnızca açık sunumda geçerli.'
    get('cueSave').textContent = 'Uygula'
  }
  function summary() {
    const seconds = rows.reduce((s, r) => s + r.seconds, 0)
    get('cueTotal').textContent =
      rows.length +
      ' gösterim · ' +
      seconds.toLocaleString('tr-TR') +
      ' sn etiket süresi'
  }
  let dragged
  function move(row, to) {
    const from = rows.indexOf(row)
    to = Math.max(0, Math.min(rows.length - 1, to))
    if (to === from) return
    rows.splice(from, 1)
    rows.splice(to, 0, row)
    const el = list.children[from]
    el.remove()
    list.insertBefore(el, list.children[to] || null)
    Array.from(list.children).forEach((node, i) => {
      node.querySelector('.cueIndex').value = i + 1
      node.querySelector('.cueUp').disabled = i === 0
      node.querySelector('.cueDown').disabled = i === rows.length - 1
    })
    el.scrollIntoView({ block: 'nearest' })
    el.animate([{ background: '#d4e6ff' }, { background: 'transparent' }], 350)
  }
  rows.forEach((row, i) => {
    const el = document.createElement('div')
    el.className = 'cueRow'
    el.innerHTML = `<span class="cueGrip" draggable="true" title="Sürükleyerek sırala">⠿</span>
 <input type="number" class="cueIndex" min="1" max="${rows.length}" step="1" required>
 <div class="cueText"><strong></strong><small></small></div>
 <input type="number" class="cueDuration" min="0.5" max="120" step="0.5" required>
 <div><button type="button" class="cueUp" title="Yukarı taşı">↑</button><button type="button" class="cueDown" title="Aşağı taşı">↓</button></div>`
    const find = (s) => el.querySelector(s)
    find('strong').textContent = row.text
    find('small').textContent =
      row.kind + ' · X ' + Math.round(row.x) + ' / Z ' + Math.round(row.z)
    const number = find('.cueIndex'),
      seconds = find('.cueDuration')
    number.value = i + 1
    seconds.value = row.seconds
    number.setAttribute('aria-label', row.text + ' sırası')
    seconds.setAttribute('aria-label', row.text + ' süresi')
    number.onchange = () => {
      if (number.checkValidity()) move(row, number.valueAsNumber - 1)
    }
    seconds.oninput = () => {
      if (seconds.validity.valid) {
        row.seconds = seconds.valueAsNumber
        summary()
      }
    }
    el.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target.matches('input')) {
        e.preventDefault()
        e.target.blur()
      }
    }
    const up = find('.cueUp'),
      down = find('.cueDown')
    up.disabled = i === 0
    down.disabled = i === rows.length - 1
    up.onclick = () => move(row, rows.indexOf(row) - 1)
    down.onclick = () => move(row, rows.indexOf(row) + 1)
    el.ondragstart = (e) => {
      dragged = row
      e.dataTransfer.setData('text/plain', row.key)
      e.dataTransfer.effectAllowed = 'move'
      el.classList.add('dragging')
    }
    el.ondragend = () => {
      dragged = null
      el.classList.remove('dragging')
      list.querySelectorAll('.drop').forEach((n) => n.classList.remove('drop'))
    }
    el.ondragover = (e) => {
      if (dragged && row !== dragged) {
        e.preventDefault()
        el.classList.add('drop')
      }
    }
    el.ondragleave = (e) => {
      if (!el.contains(e.relatedTarget)) el.classList.remove('drop')
    }
    el.ondrop = (e) => {
      e.preventDefault()
      el.classList.remove('drop')
      if (dragged) move(dragged, rows.indexOf(row))
    }
    list.append(el)
  })
  if (!rows.length) {
    list.textContent =
      'Sahnede bir objeye etiket ekle veya ölçüm çiz. Sunum sırasını buradan düzenleyebilirsin.'
    get('cueSave').disabled = true
  }
  summary()
  get('cueCancel').onclick = get('cueClose').onclick = () => dialog.close()
  dialog.onclose = () => dialog.remove()
  get('cueForm').onsubmit = (e) => {
    e.preventDefault()
    dialog.close()
    onSave(settings(rows, show.checked))
  }
  dialog.showModal()
}
