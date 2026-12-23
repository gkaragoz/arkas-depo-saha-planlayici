import * as T from 'three'
// Build in local metres along X. The editor's ground group scales X/Z only.
export function addFence(
  group,
  { x, z, w, h, angle },
  k = 1,
  selected = false,
) {
  const points = [],
    left = -w / 2,
    right = w / 2,
    top = h,
    bottom = Math.min(0.08, h * 0.1)
  const wire = (a, b, c, d) => points.push(a / k, b, 0, c / k, d, 0)
  const pitch = 0.22
  for (let u = left - h; u < right; u += pitch) {
    const a = Math.max(left, u),
      b = Math.min(right, u + top - bottom)
    if (b <= a) continue
    wire(a, bottom + a - u, b, bottom + b - u)
    wire(a, top - a + u, b, top - b + u)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const frame = new T.Group()
  frame.position.set(x / k, 0.33, z / k)
  frame.rotation.y = -angle
  const mesh = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      color: selected ? 0x195dfc : 0x386e61,
      transparent: true,
      opacity: 0.48,
    }),
  )
  frame.add(mesh)
  const n = Math.ceil(w / 2.5),
    posts = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({ color: selected ? 0x174aff : 0x15564c }),
      n + 3,
    )
  const m = new T.Matrix4()
  for (let i = 0; i <= n; i++)
    posts.setMatrixAt(
      i,
      m
        .makeScale(0.09 / k, h, 0.09 / k)
        .setPosition((left + (w * i) / n) / k, h / 2, 0),
    )
  for (const [i, y] of [bottom, top - 0.035].entries())
    posts.setMatrixAt(
      n + 1 + i,
      m.makeScale(w / k, 0.07, 0.07 / k).setPosition(0, y, 0),
    )
  posts.castShadow = true
  frame.add(posts)
  frame.dispose = () => {
    posts.dispose()
    posts.geometry.dispose()
    posts.material.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  group.add(frame)
  return frame
}
