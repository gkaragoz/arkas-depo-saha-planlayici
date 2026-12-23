import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export function walkways(scene, people = true) {
  const root = new T.Group(),
    walkers = [],
    rails = []
  const cube = new T.BoxGeometry(),
    round = new T.SphereGeometry(1, 10, 8)
  const materials = new Map()
  function mesh(parent, at, size, c, geom = cube) {
    if (!materials.has(c))
      materials.set(c, new T.MeshStandardMaterial({ color: c }))
    const m = new T.Mesh(geom, materials.get(c))
    m.position.set(...at)
    m.scale.set(...size)
    parent.add(m)
    return m
  }
  for (const [x, z, len, angle] of [
    [29, 1.28, 44, 0],
    [116, 110, 87, -Math.PI / 2],
  ]) {
    const path = new T.Group()
    path.position.set(x, 0.32, z)
    path.rotation.y = angle
    root.add(path)
    mesh(path, [0, 0, 0], [len, 0.08, 1.94], 0x1f9b84)
    for (const s of [-1, 1]) {
      mesh(path, [0, 0.08, s * 0.91], [len, 0.04, 0.08], 0xf6f9ff)
      mesh(path, [0, 1.05, s * 0.94], [len, 0.09, 0.08], 0xfcb322)
      for (let j = -len / 2; j <= len / 2; j += 2.5) {
        const m = new T.Matrix4().makeScale(0.09, 1, 0.09)
        m.setPosition(j, 0.55, s * 0.94)
        rails.push(cube.clone().applyMatrix4(m))
      }
    }
    path.add(
      new T.Mesh(mergeGeometries(rails.splice(0)), materials.get(0xfcb322)),
    )
    if (!people) continue
    for (let i = 0; i < (len > 50 ? 4 : 3); i++) {
      const human = new T.Group(),
        body = new T.Group(),
        limbs = []
      path.add(human)
      human.add(body)
      mesh(body, [0, 1.17, 0], [0.32, 0.59, 0.48], 0xff751b)
      for (const height of [1.11, 1.31])
        mesh(body, [0, height, 0], [0.34, 0.065, 0.49], 0xf7ff87)
      mesh(body, [0, 1.61, 0], [0.14, 0.18, 0.14], 0xab7650, round)
      mesh(body, [0, 1.75, 0], [0.18, 0.125, 0.18], 0xffcf2b, round)
      mesh(body, [0.045, 1.72, 0], [0.38, 0.045, 0.35], 0xffcf2b)
      for (const sign of [-1, 1]) {
        for (const arm of [false, true]) {
          const limb = new T.Group()
          limb.position.set(0, arm ? 1.39 : 0.9, sign * (arm ? 0.292 : 0.125))
          body.add(limb)
          mesh(
            limb,
            [0, arm ? -0.29 : -0.37, 0],
            [0.15, arm ? 0.59 : 0.76, 0.145],
            0x223956,
          )
          if (!arm) mesh(limb, [0.045, -0.76, 0], [0.256, 0.13, 0.17], 0x182639)
          limbs.push(limb)
        }
      }
      walkers.push({
        body,
        human,
        limbs,
        len,
        offset: i * 0.255,
        sign: i % 2 ? 1 : -1,
      })
    }
  }
  scene.add(root)
  return (time, k) => {
    root.scale.set(k, 1, k)
    for (const { body, human, limbs, len, offset, sign } of walkers) {
      const u = (offset + (time * 1.27) / (2 * (len - 3))) % 1
      const dir = u < 0.5 ? 1 : -1
      human.position.set(
        (0.5 - Math.abs(u * 2 - 1)) * (len - 3),
        0.055,
        dir * 0.415,
      )
      human.rotation.y = dir === 1 ? 0 : Math.PI
      const t = 6.4 * time + offset * 25
      body.position.y = Math.abs(Math.cos(t)) * 0.042
      limbs.forEach(
        (l, i) =>
          (l.rotation.z = (i === 1 || i === 2 ? -1 : 1) * Math.sin(t) * 0.42),
      )
    }
  }
}
