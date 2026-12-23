import * as T from 'three'

import west from './aerial/west.png'
import east from './aerial/east.png'

// Inverse of survey.js, shifted by (27,34) to the eastern screenshot.
const c = 1 / (0.318 * (1 + 0.08 ** 2)),
  s = 0.08 * c,
  u = 1329 / 2 - (63 + 27),
  v = 897 / 2 - (67 + 34)
async function aerial() {
  const mosaic = document.createElement('canvas')
  mosaic.width = 1329
  mosaic.height = 897
  const ctx = mosaic.getContext('2d')
  // Both supplied screenshots share a pixel grid. Use only their unmarked halves.
  const [left, right] = await Promise.all(
    [west, east].map(async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      return img
    }),
  )
  ctx.drawImage(left, 23, 75, 650, 897, 0, 0, 650, 897)
  ctx.drawImage(right, 650, 0, 679, 897, 650, 0, 679, 897)
  const map = new T.CanvasTexture(mosaic)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const scale = Math.hypot(c, s)
  const plane = new T.Mesh(
    new T.PlaneGeometry(mosaic.width / scale, mosaic.height / scale).rotateX(
      -Math.PI / 2,
    ),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  plane.rotation.y = Math.atan2(s, c)
  plane.position.set(
    (c * u + s * v) / scale ** 2,
    0.18,
    (c * v - s * u) / scale ** 2,
  )
  plane.renderOrder = -2
  return plane
}
export function imagery(land, paint, refresh) {
  const button = document.querySelector('#satellite'),
    options = document.querySelector('#satOptions'),
    slider = document.querySelector('#satOpacity'),
    state = document.querySelector('#satState')
  let enabled = false,
    plane,
    pending = false
  function update() {
    button.setAttribute('aria-pressed', String(enabled))
    options.hidden = !enabled
    slider.disabled = !plane
    state.textContent = plane ? '%' + slider.value : 'Yükleniyor…'
    if (plane) {
      plane.visible = enabled
      plane.material.opacity = slider.value / 100
      paint.material.opacity = enabled
        ? 0.64 - 0.45 * plane.material.opacity
        : 0.64
      refresh()
    }
  }
  slider.oninput = update
  button.onclick = async () => {
    enabled = !enabled
    update()
    if (!enabled || plane || pending) return
    pending = true
    try {
      plane = await aerial()
      land.add(plane)
      update()
    } catch {
      enabled = false
      button.setAttribute('aria-pressed', 'false')
      state.textContent = 'Yüklenemedi · Uydu’ya tekrar basın'
    } finally {
      pending = false
    }
  }
}
