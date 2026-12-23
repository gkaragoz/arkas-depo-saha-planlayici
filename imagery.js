import * as T from 'three'

// Similarity fit from local survey metres to pixels relative to tile 152961/98546 at z18.
const c = 2.2028594,
  s = 0.17471689,
  u = 640 - 177.3755,
  v = 384 - 162.6643
async function aerial() {
  const mosaic = document.createElement('canvas')
  mosaic.width = 1280
  mosaic.height = 768
  const ctx = mosaic.getContext('2d')
  await Promise.all(
    Array.from({ length: 15 }, async (_, i) => {
      const x = i % 5,
        y = Math.floor(i / 5)
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src =
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/' +
        (98546 + y) +
        '/' +
        (152961 + x)
      await img.decode()
      ctx.drawImage(img, x * 256, y * 256, 256, 256)
    }),
  )
  const map = new T.CanvasTexture(mosaic)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const scale = Math.hypot(c, s)
  const plane = new T.Mesh(
    new T.PlaneGeometry(1280 / scale, 768 / scale).rotateX(-Math.PI / 2),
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
