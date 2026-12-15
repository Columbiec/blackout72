import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { CHAPTERS } from '../content'
import type { State, Forecast } from '../engine'
import type { Puzzle } from './puzzles'
import type { Stage } from './state'
import { scenarioIds, type ScenarioId } from '../scenarios'

export interface Model {
  view: string
  state: State
  forecast: Forecast
  stage: Stage
  puzzle: Puzzle
  site: ScenarioId
  quality: number
  lang: 'ru' | 'en'
}
const steel = 0x486573,
  edge = 0x94a9a7,
  coal = 0x1b2b39,
  black = 0x0b141d,
  brass = 0xc28a4c,
  copper = 0x9c5030,
  cream = 0xffdda0,
  ice = 0x85ffe4,
  red = 0xff5634,
  amber = 0xffae43
const pi = Math.PI
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
type Root = T.Object3D

// A workshop owns all geometry, materials and maps for one location.
export function workshop(m: Model, previous?: Model) {
  const { view, state, stage: s, puzzle: p, quality: q, site, forecast: f } = m
  const scene = new T.Scene(),
    ticks: ((t: number, k: number) => void)[] = [],
    spots = new Map<string, T.Vector3>()
  const mats = new Map<string, T.Material>(),
    shapes = new Map<string, T.BufferGeometry>(),
    textures = new Set<T.Texture>()
  const from = previous?.view === view ? previous.stage : undefined
  const city = view === 'city',
    desk = view === 'desk' || view === 'calls',
    item = view.startsWith('item'),
    close = view === 'panel'
  const live = (id: string) => f.powered.includes(id) || !!f.outputByNode[id]
  const lit = live(site),
    on = lit && (s.done || view === 'tour')
  scene.background = new T.Color(city ? 0x132537 : 0x101e29)
  scene.fog = new T.FogExp2(city ? 0x20384e : 0x142937, city ? 0.021 : 0.033)
  scene.add(new T.HemisphereLight(0xc8eaff, 0x645264, city ? 1.38 : 1.55))
  const moon = new T.DirectionalLight(0xc2e4ff, 2.1)
  moon.position.set(-6, 10, 5)
  scene.add(moon)
  if (q > 0 && !city) {
    moon.castShadow = true
    moon.shadow.mapSize.setScalar(q === 2 ? 1024 : 512)
    Object.assign(moon.shadow.camera, {
      left: -7,
      right: 7,
      bottom: -6,
      top: 7,
    })
    moon.shadow.normalBias = 0.026
  }
  function texture(
    fn: (c: CanvasRenderingContext2D) => void,
    w = 256,
    h = 256,
  ) {
    const a = document.createElement('canvas')
    a.width = w
    a.height = h
    fn(a.getContext('2d')!)
    const map = new T.CanvasTexture(a)
    map.colorSpace = T.SRGBColorSpace
    textures.add(map)
    return map
  }
  let seed = 72
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const wear = texture((c) => {
    c.fillStyle = '#eee9dd'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 13000; i++) {
      c.fillStyle = i % 3 ? '#1e2b3833' : '#99451d33'
      c.fillRect(
        rand() * 256,
        rand() * 256,
        rand() * (i % 33 ? 2 : 24),
        rand() * 2,
      )
    }
    for (let i = 0; i < 90; i++) {
      c.fillStyle = '#632e162b'
      c.fillRect(rand() * 256, rand() * 256, rand() * 4, rand() * 38)
    }
  })
  const halo = texture((c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.21, '#ffffff51')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  })
  function group(parent: Root, x = 0, y = 0, z = 0, id = '') {
    const a = new T.Group()
    a.position.set(x, y, z)
    parent.add(a)
    if (id) a.name = id
    return a
  }
  function mat(color: number, light = false) {
    const key = color + '-' + light
    if (!mats.has(key))
      mats.set(
        key,
        light
          ? new T.MeshBasicMaterial({ color })
          : new T.MeshStandardMaterial({
              color,
              map: wear,
              metalness: 0.18,
              roughness: 0.71,
            }),
      )
    return mats.get(key)!
  }
  function mesh(
    parent: Root,
    key: string,
    make: () => T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
    light = false,
  ) {
    if (!shapes.has(key)) shapes.set(key, make())
    const a = new T.Mesh(shapes.get(key)!, mat(color, light))
    a.position.set(x, y, z)
    parent.add(a)
    a.castShadow = a.receiveShadow = !light && !city
    return a
  }
  function box(
    a: Root,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    l = false,
    r = 0,
  ) {
    const b = mesh(
      a,
      r ? [w, h, d, r].join('/') : 'b',
      () => (r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry()),
      x,
      y,
      z,
      col,
      l,
    )
    if (!r) b.scale.set(w, h, d)
    return b
  }
  function cyl(
    a: Root,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    col: number,
    front = false,
    l = false,
    top = 1,
  ) {
    const b = mesh(
      a,
      'c' + top,
      () => new T.CylinderGeometry(top, 1, 1, city ? 10 : 24),
      x,
      y,
      z,
      col,
      l,
    )
    b.scale.set(r, h, r)
    if (front) b.rotation.x = pi / 2
    return b
  }
  function ring(
    a: Root,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    col: number,
  ) {
    return mesh(
      a,
      'r' + r + '/' + d,
      () => new T.TorusGeometry(r, d, 6, city ? 18 : 40),
      x,
      y,
      z,
      col,
    )
  }
  function rod(
    a: Root,
    from: number[],
    to: number[],
    r: number,
    col: number,
    l = false,
  ) {
    const A = new T.Vector3().fromArray(from),
      B = new T.Vector3().fromArray(to),
      mid = A.clone().lerp(B, 0.5)
    const b = cyl(a, mid.x, mid.y, mid.z, r, A.distanceTo(B), col, false, l)
    b.quaternion.setFromUnitVectors(vec(0, 1, 0), B.sub(A).normalize())
    return b
  }
  function wire(a: Root, pts: number[][], r = 0.022, col = black) {
    const curve = new T.CatmullRomCurve3(
      pts.map((pt) => new T.Vector3().fromArray(pt)),
    )
    mesh(
      a,
      'w' + shapes.size,
      () => new T.TubeGeometry(curve, 20, r, 5, false),
      0,
      0,
      0,
      col,
    )
  }
  function glow(
    a: Root,
    x: number,
    y: number,
    z: number,
    r: number,
    color: number,
    opacity = 0.6,
  ) {
    const g = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color,
        blending: T.AdditiveBlending,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
    )
    g.scale.setScalar(r)
    g.position.set(x, y, z)
    a.add(g)
    return g
  }
  function point(
    a: Root,
    x: number,
    y: number,
    z: number,
    col: number,
    power: number,
  ) {
    const b = new T.PointLight(col, power, 9)
    b.position.set(x, y, z)
    a.add(b)
    return b
  }
  function plate(
    a: Root,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    label: string,
    col = '#ffe1a0',
    bg = '#15232a',
  ) {
    const map = texture(
      (c) => {
        c.fillStyle = bg
        c.fillRect(0, 0, 512, 128)
        c.strokeStyle = col
        c.lineWidth = 3
        c.strokeRect(5, 5, 502, 118)
        c.fillStyle = col
        c.font = 'bold 78px monospace'
        c.textAlign = 'center'
        c.fillText(label, 256, 91, 478)
      },
      512,
      128,
    )
    const b = box(a, x, y, z, w, h, 0.018, black, true)
    b.material = new T.MeshBasicMaterial({ map })
    return b
  }
  function bolts(a: Root, w: number, h: number, z: number) {
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        cyl(a, i * w, j * h, z, 0.049, 0.04, edge, true)
        box(a, i * w, j * h, z + 0.024, 0.07, 0.012, 0.008, black).rotation.z =
          i * j
      }
  }
  function gear(
    a: Root,
    x: number,
    y: number,
    z: number,
    r: number,
    col = brass,
  ) {
    const b = group(a, x, y, z)
    ring(b, 0, 0, 0, r * 0.8, r * 0.14, col)
    cyl(b, 0, 0, 0, r * 0.32, 0.16, col, true)
    cyl(b, 0, 0, 0.1, r * 0.14, 0.06, black, true)
    for (let i = 0; i < 16; i++) {
      const j = group(b)
      j.rotation.z = (i * pi) / 8
      box(j, 0, r * 0.94, 0, r * 0.2, r * 0.23, 0.13, col)
      if (i % 4 === 0) box(j, 0, r * 0.45, 0, r * 0.17, r * 0.65, 0.1, col)
    }
    return b
  }
  function gauge(
    a: Root,
    x: number,
    y: number,
    z: number,
    r: number,
    val: number,
  ) {
    const b = group(a, x, y, z)
    cyl(b, 0, 0, 0, r, 0.14, coal, true)
    ring(b, 0, 0, 0.078, r, 0.035, brass)
    cyl(b, 0, 0, 0.08, r * 0.91, 0.02, cream, true, true)
    for (let i = 0; i < 21; i++) {
      const j = group(b)
      j.rotation.z = (i - 10) * 0.21
      box(
        j,
        0,
        r * 0.73,
        0.1,
        0.019,
        r * (i % 5 ? 0.1 : 0.22),
        0.012,
        i < 4 ? red : black,
      )
    }
    const n = group(b, 0, 0, 0.12)
    box(n, 0, r * 0.28, 0, 0.035, r * 0.94, 0.01, copper)
    cyl(n, 0, 0, 0, r * 0.1, 0.05, black, true)
    ticks.push(
      (t, k) => (n.rotation.z = (0.5 - val) * 4 * k + Math.sin(t * 4) * 0.025),
    )
    return b
  }
  function piece(a: Root, x: number, y: number, z: number, pin = false) {
    const b = group(a, x, y, z)
    if (pin) {
      cyl(b, 0, 0, 0, 0.12, 0.85, brass)
      cyl(b, 0, 0.36, 0, 0.21, 0.17, edge)
      for (let i = 0; i < 5; i++)
        cyl(b, 0, -0.14 - i * 0.06, 0, 0.135, 0.036, steel)
    } else
      switch (p.kind) {
        case 'gears':
        case 'discs':
        case 'dish':
          gear(b, 0, 0, 0, 0.54)
          break
        case 'tape':
          box(b, 0, 0, 0, 1.15, 0.74, 0.19, steel, false, 0.05)
          for (const j of [-0.26, 0.26]) gear(b, j, 0, 0.11, 0.21)
          break
        case 'wave':
        case 'pressure':
        case 'pipes':
          cyl(b, 0, 0, 0, 0.28, 0.96, edge)
          for (let i = -3; i <= 3; i++)
            cyl(b, 0, i * 0.108, 0, 0.32, 0.075, copper)
          break
        default:
          ring(b, 0, 0.28, 0, 0.22, 0.07, brass)
          box(b, 0, -0.21, 0, 0.13, 0.68, 0.14, brass)
          box(b, 0.1, -0.44, 0, 0.27, 0.15, 0.13, brass)
      }
    if (!pin) {
      const badge = plate(b, 0, -0.21, -0.19, 0.4, 0.15, 'III–I–II')
      badge.rotation.y = pi
      badge.material = new T.MeshBasicMaterial({
        map: (badge.material as T.MeshBasicMaterial).map,
        side: T.FrontSide,
      })
      badge.geometry = new T.PlaneGeometry(0.4, 0.15)
      shapes.set('badge', badge.geometry)
      badge.scale.setScalar(1)
    }
    return b
  }
  function skyline() {
    const wall = box(scene, 0, 3, -4.6, 19, 10, 0.1, black, true)
    const map = new T.TextureLoader().load(
      './media/missions/power.webp',
      () => {
        scene.userData.refresh = true
      },
    )
    map.colorSpace = T.SRGBColorSpace
    textures.add(map)
    wall.material = new T.MeshBasicMaterial({ map, color: 0x9fc3ff })
    for (let i = -4; i <= 4; i++)
      box(scene, i * 1.65, 3, -4.3, 0.12, 10, 0.18, black)
    for (const y of [0.6, 3.8, 5.5])
      box(scene, 0, y, -4.3, 17, 0.14, 0.18, coal)
  }
  function radio(a: Root, x: number, y: number, z: number) {
    const b = group(a, x, y, z, 'radioSet')
    box(b, 0, 0, 0, 1.8, 1, 0.75, coal, false, 0.09)
    plate(b, 0, 0.16, 0.39, 1.52, 0.38, '▏▏▎ 72 ▎▏▏', '#9bffdf')
    for (let i = -2; i <= 2; i++) {
      cyl(b, i * 0.33, -0.21, 0.41, 0.13, 0.13, brass, true)
      box(b, i * 0.33, -0.18, 0.48, 0.02, 0.1, 0.01, cream)
    }
    rod(b, [0.6, 0.4, 0], [1.08, 1.95, 0], 0.022, edge)
  }
  function deskScene() {
    skyline()
    box(scene, 0, 0.07, 0, 12, 0.35, 4.6, 0x7d4835)
    for (let i = 0; i < 12; i++)
      box(
        scene,
        0,
        0.26,
        i * 0.38 - 2.1,
        12,
        0.035,
        0.365,
        i % 2 ? 0x855840 : 0x78503b,
      )
    const terminal = group(scene, -0.45, 1.71, -0.78, 'chat')
    box(terminal, 0, 0, 0, 3.7, 2.66, 1.7, steel, false, 0.18)
    box(terminal, 0, 0, 0.83, 3.31, 2.25, 0.25, black, false, 0.16)
    const screen = texture(
      (c) => {
        c.fillStyle = '#083031'
        c.fillRect(0, 0, 512, 320)
        c.strokeStyle = '#28615b'
        for (let i = 0; i < 32; i++) {
          c.strokeRect(i * 20, 0, 1, 320)
          c.strokeRect(0, i * 20, 512, 1)
        }
        c.font = 'bold 27px monospace'
        c.fillStyle = '#a0ffd4'
        c.fillText(
          'B–72  /  ' + String(state.turn * 3).padStart(2, '0') + ' H',
          24,
          44,
        )
        c.strokeStyle = '#74c1aa'
        c.lineWidth = 3
        const pos = (id: string) => {
          const n = state.nodes.find((n) => n.id === id)!
          return [66 + n.x * 64, 76 + n.y * 41] as const
        }
        for (const l of state.lines) {
          c.beginPath()
          c.moveTo(...pos(l.a))
          c.lineTo(...pos(l.b))
          c.stroke()
        }
        for (const n of state.nodes) {
          const [x, y] = pos(n.id)
          c.fillStyle =
            n.id === site ? '#ff8148' : live(n.id) ? '#fff3a2' : '#80c6b7'
          c.fillRect(x - 7, y - 7, 14, 14)
          if (n.id === site) c.strokeRect(x - 15, y - 15, 30, 30)
        }
      },
      512,
      320,
    )
    box(terminal, 0, 0, 0.97, 2.95, 1.91, 0.03, black, true).material =
      new T.MeshBasicMaterial({ map: screen })
    bolts(terminal, 1.71, 1.14, 0.86)
    point(scene, -0.4, 1.5, 0.9, ice, 3)
    radio(scene, 2.52, 0.83, -0.76)
    gauge(scene, 2.52, 2, -0.77, 0.57, site === 'water' ? 0.08 : 0.72)
    const lamp = group(scene, -3.22, 0.3, -0.08, 'lamp')
    cyl(lamp, 0, 0.07, 0, 0.55, 0.13, coal)
    rod(lamp, [0, 0, 0], [-0.65, 1.68, 0], 0.07, brass)
    rod(lamp, [-0.65, 1.68, 0], [0.21, 2.45, 0], 0.07, brass)
    cyl(lamp, 0.21, 2.3, 0, 0.65, 0.56, 0x396052, false, false, 0.35)
    cyl(lamp, 0.21, 2, 0, 0.55, 0.033, cream, false, s.lamp || view === 'calls')
    if (s.lamp || view === 'calls') {
      point(lamp, 0.21, 1.8, 0, amber, 13)
      glow(lamp, 0.21, 1.98, 0.2, 2, amber)
    }
    const paper = group(scene, -2.36, 0.32, 1.09, 'note')
    paper.rotation.x = -pi / 2
    paper.rotation.z = -0.22
    box(paper, 0, 0, 0, 1.6, 1.3, 0.03, cream)
    for (let i = 0; i < 7; i++)
      box(
        paper,
        0,
        0.4 - i * 0.13,
        0.02,
        1.23 - rand() * 0.52,
        0.028,
        0.01,
        coal,
      )
    if (s.pinned) {
      const sheet = plate(
        scene,
        1.31,
        0.33,
        1.12,
        1.75,
        0.92,
        p.marks,
        '#e1fff6',
        '#265365',
      )
      sheet.rotation.x = -pi / 2
      sheet.name = 'note'
    }
    if (s.lamp) plate(paper, 0, 0, 0.045, 1.3, 0.4, 'III  I  II')
    const drawer = group(scene, 2.27, -0.28, 1.5, 'drawer')
    box(drawer, 0, 0, 0, 2.35, 0.76, 1.8, steel, false, 0.06)
    box(drawer, 0, 0.09, 0.96, 0.8, 0.14, 0.15, brass)
    ticks.push(
      (_, k) =>
        (drawer.position.z =
          1.5 +
          T.MathUtils.lerp(
            Number(from?.drawer ?? s.drawer),
            Number(s.drawer),
            k,
          )),
    )
    for (let i = 0; i < 3; i++) {
      const b = group(
        scene,
        -0.87 + i * 0.68,
        0.39,
        1.24,
        view === 'calls' ? scenarioIds[i] : 'key' + i,
      )
      cyl(b, 0, 0, 0, 0.27, 0.16, black)
      const active =
        view === 'calls'
          ? scenarioIds[i] === site
          : s.lamp
            ? [2, 0, 1].slice(0, s.secret).includes(i)
            : live(scenarioIds[i])
      cyl(b, 0, 0.12, 0, 0.2, 0.13, active ? amber : steel, false, active)
      if (active) {
        const bulb = glow(b, 0, 0.2, 0, 1.18, site === 'hospital' ? red : amber)
        if (view === 'calls')
          ticks.push(
            (t) =>
              (bulb.material.opacity =
                0.6 + Math.sin(t * (site === 'radio' ? 13 : 4)) * 0.35),
          )
      }
      plate(
        b,
        0,
        0.21,
        0,
        0.26,
        0.21,
        (view === 'calls' ? ['✚', '≈', '↯'] : ['I', 'II', 'III'])[i],
      ).rotation.x = -pi / 2
    }
    cyl(scene, 3.65, 0.71, 0.85, 0.35, 0.85, 0xb3ccb9)
    cyl(scene, 3.65, 1.14, 0.85, 0.3, 0.012, black)
    ring(scene, 4, 0.72, 0.85, 0.23, 0.06, edge)
    for (let i = 0; i < 9; i++)
      box(
        scene,
        -4.94,
        0.39 + i * 0.14,
        -0.4,
        1.4,
        0.13,
        2.1,
        i % 2 ? steel : brass,
      ).rotation.y = rand() * 0.22
    const clock = gauge(scene, -2.1, 4.13, -3.97, 0.64, state.turn / 24)
    clock.name = 'clock'
    wire(
      scene,
      [
        [-4, 5, -3],
        [-1, 3.4, -3],
        [4, 5, -3],
      ],
      0.044,
    )
  }
  function room() {
    const archive = view === 'archive',
      water = site === 'water',
      tower = site === 'radio'
    box(scene, 0, -0.15, 0, 16, 0.3, 12, steel)
    for (let i = -6; i <= 6; i++)
      for (let j = -4; j <= 3; j++)
        box(
          scene,
          i,
          0.01,
          j,
          0.98,
          0.04,
          0.98,
          (i + j) % 2 ? 0x344656 : 0x405362,
        )
    if (tower) skyline()
    else box(scene, 0, 3, -4.65, 16, 7, 0.4, 0x405c64)
    for (const j of [-1, 1]) {
      box(scene, j * 6.2, 2.4, -1, 0.3, 6, 8, coal)
      for (let i = 0; i < 5; i++) {
        const x = j * (3 + i * 0.55)
        cyl(scene, x, 2.7, -3.86, 0.19, 5.4, i % 2 ? copper : steel)
        for (const y of [0.5, 2.8, 4.7])
          cyl(scene, x, y, -3.86, 0.23, 0.16, edge)
        wire(
          scene,
          [
            [x, 4, -3.9],
            [x, 4.77, -2.9],
            [x, 4.8, 4],
          ],
          0.16,
          i % 2 ? copper : steel,
        )
      }
    }
    for (let i = 0; i < 6; i++)
      wire(
        scene,
        [
          [-6, 5, -2 - i * 0.2],
          [-2, 3.8 + rand(), -3],
          [3, 4 + rand(), -3],
          [6, 5, -2],
        ],
        0.036,
        i % 2 ? black : copper,
      )
    const unit = group(scene, 0, 1.77, -1.62, archive ? 'note' : 'machine')
    box(
      unit,
      0,
      0,
      0,
      3.22,
      3.48,
      1.52,
      water ? 0x326868 : tower ? steel : 0x718984,
      false,
      0.11,
    )
    box(unit, 0, 0, 0.81, 2.84, 3.18, 0.15, coal)
    if (archive) {
      for (let j = 0; j < 4; j++) {
        box(unit, 0, j * 0.76 - 1.42, 1, 3, 0.08, 0.8, brass)
        for (let i = 0; i < 10; i++)
          box(
            unit,
            i * 0.26 - 1.18,
            j * 0.76 - 1.08,
            1,
            0.23,
            0.42 + rand() * 0.21,
            0.65,
            [steel, copper, edge, brass][i % 4],
          )
      }
      plate(unit, 0, 0, 1.56, 2, 0.48, p.marks)
    } else {
      for (let j = -1; j < 2; j++) {
        gauge(unit, j * 0.88, 0.87, 0.94, 0.33, on ? 0.7 : 0.09)
        cyl(unit, j * 0.71, -1.1, 0.94, 0.084, 0.08, on ? ice : red, true, true)
      }
      const door = group(unit, -1.41, -0.09, 0.98)
      box(door, 1.4, 0, 0, 2.8, 1.32, 0.16, steel, false, 0.05)
      plate(
        door,
        1.4,
        0.15,
        0.1,
        1.65,
        0.42,
        m.lang === 'ru' ? p.name.ru.toUpperCase() : p.kind.toUpperCase(),
      )
      box(door, 2.5, -0.05, 0.17, 0.1, 0.79, 0.14, brass)
      for (let i = -1; i <= 1; i++) {
        const drive = gear(unit, i * 0.78, -0.13, 0.91, 0.36)
        ticks.push((t) => (drive.rotation.z = on ? t * (i === 0 ? 2 : -2) : 0))
      }
      ticks.push((_, k) => (door.rotation.y = s.done ? -1.49 * k : 0))
    }
    const bench = group(scene, -3.29, 0.89, 0.45, 'drawer')
    box(bench, 0, 0, 0, 2.35, 0.18, 1.54, brass)
    for (const j of [-1, 1])
      box(bench, j * 0.95, -0.46, 0, 0.16, 0.9, 1.33, steel)
    const bin = group(bench, 0, -0.36, 0)
    box(bin, 0, 0, 0, 1.61, 0.12, 1.42, coal)
    box(bin, 0, 0.19, 0.72, 1.75, 0.41, 0.13, copper)
    box(bin, 0, 0.19, 0.84, 0.83, 0.09, 0.16, brass)
    ticks.push(
      (_, k) =>
        (bin.position.z =
          T.MathUtils.lerp(
            Number(from?.drawer ?? s.drawer),
            Number(s.drawer),
            k,
          ) * 1.12),
    )
    if (s.drawer && !s.part) {
      const part = piece(bin, 0, 0.31, 0.2)
      part.name = 'part'
      part.rotation.x = -1
      part.scale.setScalar(0.68)
      glow(part, 0, 0, 0.1, 1.25, amber)
    }
    const sign = plate(
      bench,
      -0.58,
      1.92,
      -0.72,
      1.48,
      0.45,
      site === 'hospital' ? '+ 03' : site === 'water' ? '≈ 12' : 'FM 72',
    )
    sign.name = 'annex'
    const lamp = group(bench, -0.58, 0.7, 0, 'lamp')
    cyl(lamp, 0, 0, 0, 0.09, 1.4, coal)
    cyl(lamp, 0, 0.65, 0, 0.41, 0.36, steel, false, false, 0.35)
    if (s.lamp) {
      point(lamp, 0, 0.35, 0.1, amber, 9)
      glow(lamp, 0, 0.41, 0, 1.2, cream)
    }
    const note = plate(
      bench,
      0.39,
      0.39,
      0.2,
      1.03,
      0.59,
      s.lamp ? 'III I II' : 'B–72',
      '#21190d',
      '#eed9ad',
    )
    note.rotation.x = -0.62
    note.name = 'note'
    const side = group(scene, 3.43, 1.38, -0.04, archive ? 'pin' : 'archive')
    if (archive) {
      box(side, 0, -0.76, 0, 2.3, 1.24, 1.4, steel)
      if (!s.pin) {
        const pin = piece(side, 0, 0.36, 0, true)
        pin.rotation.z = 0.4
        glow(pin, 0, 0, 0, 1.8, amber)
      }
    } else if (water) {
      cyl(side, 0, 0.4, 0, 0.93, 3.42, steel)
      for (const h of [-1, 0.6, 1.83]) cyl(side, 0, h, 0, 1, 0.18, brass)
      box(side, 0, 0.1, 1, 0.31, 2, 0.12, black)
      const level = box(side, 0, -0.85, 1.08, 0.22, 1, 0.03, ice, true)
      ticks.push((_, k) => {
        level.scale.y = on ? k * 1.8 : 0.13
        level.position.y = -0.86 + level.scale.y / 2
      })
      wire(
        side,
        [
          [0, -0.76, 0.7],
          [0, -0.76, 1.4],
          [0, -1.12, 1.68],
          [-2.2, -1.12, 1.68],
        ],
        0.18,
        copper,
      )
    } else if (tower) {
      box(side, 0, 0, 0, 2.08, 2.83, 1.22, coal)
      for (let i = 0; i < 4; i++) {
        radio(side, 0, i * 0.63 - 0.92, 0.62)
        side.children.at(-1)!.scale.setScalar(0.64)
      }
    } else {
      box(side, 0, -0.48, 0, 2.47, 1.63, 1.63, steel, false, 0.1)
      cyl(side, 0, 0.41, 0, 0.4, 0.18, coal)
      for (const j of [-1, 1])
        box(
          side,
          0,
          0.4,
          0.89,
          j === 1 ? 0.21 : 0.96,
          j === 1 ? 0.96 : 0.21,
          0.08,
          red,
          true,
        )
    }
    const fan = gear(side, 0, -0.34, 1.19, 0.67, copper)
    fan.visible = !archive && !tower
    if (tower && !archive) {
      for (let i = 0; i < 3; i++) {
        const reel = cyl(
          unit,
          (i - 1) * 0.86,
          0.87,
          1.13,
          0.37,
          0.11,
          coal,
          true,
        )
        const tape = gear(unit, (i - 1) * 0.86, 0.87, 1.23, 0.29, edge)
        ticks.push((t) => {
          if (on) tape.rotation.z = t * (i === 1 ? -2 : 2)
        })
        reel.name = 'machine'
      }
      for (let j = 0; j < 12; j++) {
        const v = box(
          unit,
          -1.13 + j * 0.2,
          -0.92,
          1.06,
          0.105,
          0.15,
          0.1,
          ice,
          true,
        )
        ticks.push(
          (t) =>
            (v.scale.y = on
              ? 0.1 + 0.21 * Math.abs(Math.sin(t * 3 + j))
              : 0.04),
        )
      }
    }
    if (water && !archive) {
      for (const j of [-1, 1]) {
        const tube = group(scene, j * 2.15, 0, -1, 'machine')
        cyl(tube, 0, 1.57, 0, 0.21, 3.14, copper)
        for (let i = 0; i < 4; i++)
          cyl(tube, 0, 0.32 + i * 0.79, 0, 0.25, 0.13, brass)
        ring(tube, 0, 1.44, 0.36, 0.33, 0.06, copper)
        const drop = glow(tube, 0.17, 1, 0.28, 0.32, ice)
        ticks.push((t) => (drop.position.y = 1.35 - ((t * 1.9 + j + 1) % 1.3)))
      }
      wire(
        scene,
        [
          [1.27, 0.2, 1.65],
          [1, 0.2, 1.6],
          [1, 0.2, -0.37],
        ],
        0.18,
        copper,
      )
    }
    if (!archive && !tower && !water) {
      for (let i = 0; i < 4; i++) {
        const c = group(scene, -2.14 + i * 0.28, 0, -2.9)
        cyl(c, 1, 2.06, 0, 0.1, 4, brass)
      }
      plate(
        scene,
        -3.15,
        2.63,
        -3.33,
        2.28,
        0.51,
        '+   03   +',
        '#ffc9b4',
        '#903a2c',
      )
      for (const j of [-1, 1]) {
        const cord = group(unit, j * 1.21, 0, 1)
        wire(
          cord,
          [
            [0, 1.4, 0],
            [j * 0.42, 0.33, 0.25],
            [j * 0.62, -1.59, 0.12],
          ],
          0.037,
          black,
        )
      }
    }
    ticks.push((t) => (fan.rotation.z = on ? t * 2 : 0))
    plate(
      side,
      0,
      -1.08,
      1.42,
      1.66,
      0.35,
      archive ? (m.lang === 'ru' ? 'ШТИФТ' : 'PIN') : 'B–72 / II',
    )
    if (site === 'hospital' && state.chapter === 3)
      for (const j of [-1, 1]) {
        box(scene, j * 4, 0.73, 2, 1.73, 0.27, 2.76, edge, false, 0.13)
        box(scene, j * 4, 0.93, 1.23, 1.28, 0.19, 0.57, cream, false, 0.09)
        for (const x of [-0.65, 0.65])
          cyl(scene, j * 4 + x, 0.35, 2, 0.06, 0.75, coal)
      }
    for (const j of [-1, 1]) {
      box(scene, 2 * j, 4.48, -1, 2.32, 0.13, 0.41, coal)
      box(scene, 2 * j, 4.38, -1, 2, 0.09, 0.21, on ? cream : ice, true)
      glow(scene, 2 * j, 4.24, -1, 2.8, on ? amber : ice, on ? 0.67 : 0.22)
    }
    point(scene, 0, 3.9, 0.45, on ? amber : 0x59beff, on ? 28 : 10)
    point(scene, 3, 1.32, 2, on ? ice : red, 5)
  }
  function annex() {
    const outside = site !== 'water'
    if (outside) {
      for (let j = -5; j <= 5; j++) {
        const h = 2 + rand() * 5
        box(scene, j * 2.71, h / 2, -8, 2.44, h, 2, coal)
        for (let i = 0; i < h - 1; i++)
          for (let x = 0; x < 3; x++)
            box(
              scene,
              j * 2.71 + x * 0.58 - 0.6,
              i + 0.65,
              -6.96,
              0.29,
              0.45,
              0.05,
              rand() > 0.77 ? amber : black,
              true,
            )
      }
      for (let j = -2; j <= 2; j++) {
        cyl(scene, j * 4, 2.65, -4, 0.083, 5.3, steel)
        wire(
          scene,
          [
            [j * 4, 5.17, -4],
            [j * 4 + 2, 4.7, -4],
            [j * 4 + 4, 5.17, -4],
          ],
          0.031,
          black,
        )
      }
    } else {
      box(scene, 0, 2.4, -4.4, 16, 6, 0.35, steel)
      for (let i = -6; i < 7; i++)
        cyl(scene, i, 2.8, -4, 0.23, 5.7, i % 2 ? steel : copper)
    }
    box(scene, 0, -0.17, 0, 18, 0.3, 14, steel)
    for (let i = -7; i < 8; i++) box(scene, i, 0.01, 0, 0.93, 0.05, 12, coal)
    const ready = s.relay === 7
    if (site === 'hospital') {
      const van = group(scene, -2.61, 0.12, -1.94)
      van.rotation.y = -0.44
      box(van, 0, 1.22, 0, 2.26, 1.83, 3.98, edge, false, 0.15)
      box(van, 0, 1.49, 1.89, 2.07, 0.7, 0.27, black, false, 0.09)
      box(van, 0, 1, 2.12, 2.27, 0.42, 0.55, steel, false, 0.09)
      for (const i of [-1, 1]) {
        for (const j of [-1, 1]) {
          const tire = cyl(van, i * 1.1, 0.38, j * 1.36, 0.41, 0.26, black)
          tire.rotation.z = pi / 2
        }
        box(van, i * 0.65, 2.21, 0, 0.48, 0.21, 0.38, red, true)
        box(van, i * 0.83, 0.95, 2.43, 0.41, 0.24, 0.06, cream, ready)
        if (ready) glow(van, i * 0.83, 0.95, 2.55, 2, amber)
        box(
          van,
          1.15,
          1.32,
          -0.46,
          0.06,
          i === 1 ? 0.93 : 0.25,
          i === 1 ? 0.25 : 0.93,
          red,
          true,
        )
      }
      for (let i = 0; i < 5; i++) {
        box(scene, 1.62 + i * 0.68, 1.22, -2, 0.54, 2.45, 1.24, steel)
        cyl(scene, 1.62 + i * 0.68, 2.65, -2, 0.12, 0.48, brass)
      }
    } else if (site === 'radio') {
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          rod(scene, [2 + i * 1.42, 0, -2 + j * 1.42], [2, 7, -2], 0.096, steel)
          for (let n = 0; n < 5; n++)
            rod(
              scene,
              [2 + i * (5 - n) * 0.28, n * 1.4, -2 + j * (5 - n) * 0.28],
              [2 - i * (4 - n) * 0.28, (n + 1) * 1.4, -2 + j * (4 - n) * 0.28],
              0.059,
              n % 2 ? edge : copper,
            )
        }
      const dish = group(scene, -2.53, 2.68, -2)
      cyl(dish, 0, 0, 0, 0.51, 1.21, edge, true, false, 2.85)
      rod(dish, [0, 0, 0], [0, 0, 1.64], 0.067, copper)
      ring(dish, 0, 0, 0.59, 1.49, 0.07, brass)
      cyl(scene, -2.55, 1.32, -2, 0.17, 2.71, steel)
      ticks.push((t) => {
        dish.rotation.y = ready ? Math.sin(t) * 0.67 : 0.73
        dish.rotation.x = -0.44
      })
    } else {
      for (let j = 0; j < 3; j++) {
        const x = (j - 1) * 3
        cyl(scene, x, 1.57, -1.82, 1.26, 3.12, steel)
        for (const y of [0.23, 2, 2.82])
          cyl(scene, x, y, -1.82, 1.3, 0.14, copper)
        gauge(scene, x, 2.57, -0.49, 0.48, s.relay & (1 << j) ? 0.73 : 0.08)
        wire(
          scene,
          [
            [x, 2, -1],
            [x, 1.52, 0],
            [x - 0.12, 0.31, 0.14],
            [x - 1, 0.21, 0.14],
          ],
          0.18,
          brass,
        )
      }
    }
    const panel = group(scene, 0, 1.24, 1.35)
    box(panel, 0, 0, 0, 4.36, 2.21, 1, steel, false, 0.14)
    box(panel, 0, 0, 0.5, 4.12, 1.93, 0.12, coal)
    for (let i = 0; i < 3; i++) {
      const lit = !!(s.relay & (1 << i)),
        slot = group(panel, (i - 1) * 1.19, 0, 0.63, 'lever' + i)
      cyl(slot, 0, 0.57, 0, 0.15, 0.11, lit ? ice : red, true, true)
      glow(slot, 0, 0.57, 0.13, 0.8, lit ? ice : red)
      box(slot, 0, -0.19, 0, 0.27, 0.87, 0.11, black)
      const lever = group(slot, 0, -0.22, 0.13)
      rod(lever, [0, 0, 0], [0, 0, 0.47], 0.062, edge)
      box(lever, 0, 0, 0.46, 0.58, 0.18, 0.21, brass, false, 0.065)
      ticks.push((_, k) => (lever.rotation.x = (lit ? -1 : 1) * 0.84 * k))
    }
    point(scene, 0, 3.25, 2.51, ready ? amber : 0x50c4ff, 12)
  }
  function mechanism() {
    const b = group(scene)
    box(b, 0, 0, -0.47, 6.83, 4.41, 0.84, 0x455b61, false, 0.16)
    box(b, 0, 0, -0.04, 6.39, 4, 0.16, coal, false, 0.08)
    bolts(b, 3.03, 1.83, 0.07)
    for (const j of [-1, 1]) {
      wire(
        b,
        [
          [j * 4, 2.6, -1],
          [j * 3.65, 1.3, 0],
          [j * 3.71, -1.8, 0.2],
          [j * 2.9, -2.54, 0.1],
        ],
        0.13,
        copper,
      )
      for (let i = 0; i < 5; i++)
        box(b, j * 2.55, 1.25 - i * 0.12, 0.07, 0.63, 0.055, 0.05, black)
    }
    plate(
      b,
      0,
      1.59,
      0.07,
      2.97,
      0.41,
      s.note || s.pinned ? p.marks : 'B–72  /  0' + (state.chapter + 1),
    )
    const socket = group(b, -2.73, -1.48, 0.21, 'install')
    cyl(socket, 0, 0, 0, 0.38, 0.16, black, true)
    ring(socket, 0, 0, 0.1, 0.38, 0.043, brass)
    if (s.installed) piece(socket, 0, 0, 0.19).scale.setScalar(0.56)
    else glow(socket, 0, 0, 0.14, 1.26, amber)
    const v = s.values,
      steps = 'steps' in p ? p.steps : undefined
    if (steps)
      for (let i = 0; i < steps.length; i++) {
        const x = (i - (steps.length - 1) / 2) * 0.57
        cyl(
          b,
          x,
          0.91,
          0.16,
          0.15,
          0.12,
          i < v[0] ? ice : steel,
          true,
          i < v[0],
        )
        if (i < v[0]) glow(b, x, 0.91, 0.3, 0.76, ice)
      }
    if (p.kind === 'pressure')
      for (let i = 0; i < 2; i++)
        gauge(b, i * 1.68 - 0.84, 0.87, 0.16, 0.51, v[i] / 6)
    if (p.kind === 'tape') {
      for (let j = 0; j < 2; j++) {
        const reel = gear(b, j * 3 - 1.5, 0.89, 0.24, 0.46, edge)
        ticks.push((t) => (reel.rotation.z = v[0] * 2 + (on ? t : 0)))
      }
      wire(
        b,
        [
          [-1.85, 0.88, 0.25],
          [-1.51, 0.49, 0.28],
          [1.51, 0.49, 0.28],
          [1.85, 0.88, 0.25],
        ],
        0.03,
        brass,
      )
    }
    if (p.kind === 'wave') {
      box(b, 0, 0.85, 0.11, 4, 0.98, 0.1, black)
      const pts = Array.from({ length: 80 }, (_, i) => [
        -1.88 + i * 0.047,
        0.85 +
          Math.sin((i / 79) * pi * 2 * v[0] + (v[2] * pi) / 2) *
            0.105 *
            (1 + v[1]),
        0.2,
      ])
      wire(b, pts, 0.025, ice)
      glow(b, 0, 0.86, 0.27, 3, ice, 0.24)
    }
    if (p.kind === 'piston') {
      const stem = group(b, -1.52, 0.83, 0.33)
      box(stem, -0.68, 0, 0, 1.29, 0.17, 0.16, edge)
      box(stem, 0, 0, 0, 0.14, 0.56, 0.24, brass)
      ticks.push(
        (_, k) =>
          (stem.position.x =
            -1.52 + T.MathUtils.lerp(from?.values[0] ?? 0, v[0], k) * 0.51),
      )
    }
    if (p.kind === 'piston')
      for (let i = 0; i < 6; i++)
        box(
          b,
          (i - 2.5) * 0.51,
          0.85,
          0.11,
          0.44,
          0.47,
          0.12,
          i < v[0] ? (i === 5 ? red : ice) : steel,
          i < v[0],
        )
    if (p.kind === 'load') {
      const beam = group(b, 0, 0.81, 0.2)
      box(beam, 0, 0, 0, 4, 0.09, 0.11, brass)
      ticks.push((_, k) => (beam.rotation.z = (2 * v[0] - v[2]) * 0.078 * k))
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < v[i]; j++)
          box(
            beam,
            (i - 1) * 1.44,
            0.14 + j * 0.16,
            0,
            0.56,
            0.13,
            0.21,
            copper,
          )
    }
    if (p.kind === 'dish') {
      const dish = group(b, 0, 0.81, 0.5)
      cyl(dish, 0, 0, 0, 0.26, 0.45, edge, true, false, 2)
      rod(dish, [0, 0, 0], [0, 0, 0.63], 0.04, brass)
      ticks.push((_, k) => {
        dish.rotation.y = ((v[0] * pi) / 2) * k
        dish.rotation.x = -v[1] * 0.27 * k
      })
    }
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 1.78,
        y = ['pipes', 'gears', 'discs'].includes(p.kind) ? 0.04 : -0.36
      const control = group(b, x, y, 0.21, 'dial' + i)
      cyl(control, 0, 0, 0, 0.74, 0.19, black, true)
      ring(control, 0, 0, 0.1, 0.73, 0.041, brass)
      const rotor = group(control, 0, 0, 0.21)
      const prior = from?.values[i] ?? v[i]
      const final = prior === 3 && v[i] === 0 ? 4 : v[i]
      if (p.kind === 'gears') {
        gear(rotor, 0, 0, 0, 0.86, i === 1 ? edge : brass)
        plate(control, 0, 1.05, 0.44, 0.52, 0.33, ['—', '↻', '↺'][v[i]])
      } else if (p.kind === 'pipes') {
        const ends = [
          [0, 2],
          [1, 2, 3],
          [0, 1],
        ][i]
        for (const j of ends) {
          const elbow = group(rotor)
          elbow.rotation.z = (-j * pi) / 2
          cyl(elbow, 0, 0.41, 0, 0.15, 0.9, copper)
          cyl(elbow, 0, 0.77, 0, 0.19, 0.14, brass)
        }
        cyl(rotor, 0, 0, 0, 0.21, 0.33, brass, true)
      } else if (steps) {
        cyl(rotor, 0, 0, 0, 0.56, 0.24, [copper, steel, brass][i], true)
        plate(rotor, 0, 0, 0.13, 0.86, 0.4, p.labels[i])
      } else {
        cyl(rotor, 0, 0, 0, 0.54, 0.27, steel, true)
        ring(rotor, 0, 0, 0.16, 0.46, 0.033, edge)
        box(rotor, 0, 0.28, 0.18, 0.083, 0.46, 0.045, cream, true)
        for (let j = 0; j < 12; j++) {
          const r = group(control)
          r.rotation.z = (j * pi) / 6
          box(r, 0, 0.613, 0.13, 0.031, 0.083, 0.011, edge)
        }
      }
      ticks.push((t, k) => {
        rotor.rotation.z = steps
          ? 0
          : p.kind === 'gears'
            ? (v[i] === 2 ? 1 : -1) * t * (s.done && lit ? 1.8 : 0)
            : (-T.MathUtils.lerp(prior, final, k) * pi) / 2
        if (steps)
          rotor.position.z = 0.2 - (steps[v[0] - 1] === i ? 0.12 * k : 0)
      })
      plate(b, x * 0.94, -1.5, 0.15, 1.18, 0.42, p.labels[i])
    }
    const start = group(b, 2.74, -1.45, 0.2, 'finish')
    cyl(start, 0, 0, 0, 0.34, 0.17, brass, true)
    cyl(start, 0, 0, 0.14, 0.26, 0.16, s.done ? ice : red, true, true)
    glow(start, 0, 0, 0.25, 1.1, s.done ? ice : red)
    point(b, -2, 2, 3, amber, 10)
    point(b, 2, -1, 3, ice, 6)
  }
  function town() {
    const size = CHAPTERS[state.chapter].size,
      midpoint = (size - 1) / 2
    const shift = size === 7 ? 1.75 : 0
    const pos = (id: string) => {
      const n = state.nodes.find((n) => n.id === id)!
      return vec((n.x - midpoint) * 3.5, 0, (n.y - midpoint) * 3.5)
    }
    const sky = new T.Color(
      state.turn % 8 >= 2 && state.turn % 8 <= 5 ? 0x38536b : 0x243f55,
    )
    scene.background = sky
    scene.fog = new T.FogExp2(sky, 0.014)
    box(scene, 0, -0.52, 0, size * 3.5 + 2, 1, size * 3.5 + 2, steel)
    box(scene, 0, -1.25, 0, 110, 1.6, 110, 0x243b49)
    for (let i = 0; i < 4; i++) {
      const edgeRail = group(scene)
      edgeRail.rotation.y = (i * pi) / 2
      box(edgeRail, 0, 0, 11.44 + shift, 23 + shift * 2, 0.17, 0.13, brass)
      for (let j = -10; j <= 10; j += 2)
        box(edgeRail, j, 0.14, 11.43 + shift, 0.14, 0.12, 0.12, cream, true)
    }
    const buildings: Root[] = []
    function house(
      a: Root,
      x: number,
      z: number,
      w: number,
      h: number,
      d: number,
      power: boolean,
      minor = false,
    ) {
      const base = group(a, x, 0, z)
      buildings.push(base)
      box(base, 0, h / 2, 0, w, h, d, minor ? 0x41586b : 0x608093)
      box(base, 0, h, 0, w + 0.12, 0.14, d + 0.12, coal)
      box(base, 0, h + 0.075, 0, w * 0.91, 0.06, d * 0.92, steel)
      box(base, -w * 0.22, h + 0.23, 0, w * 0.36, 0.3, d * 0.41, coal)
      if (!minor || q > 0) {
        for (let side = 0; side < 2; side++) {
          const face = group(base)
          face.rotation.y = (side * pi) / 2
          const width = side ? d : w,
            depth = side ? w : d
          for (let j = 0; j < Math.floor(h / 0.49); j++)
            for (let i = 0; i < Math.floor(width / 0.36); i++) {
              const hot = rand() > 0.21 && power,
                shade = rand() > 0.45 ? amber : cream
              const win = box(
                face,
                -width / 2 + 0.24 + i * 0.36,
                0.3 + j * 0.49,
                depth / 2 + 0.01,
                0.19,
                0.23,
                0.04,
                hot ? shade : black,
                hot,
              )
              if (
                hot &&
                !minor &&
                !previous?.forecast.powered.includes(a.name)
              ) {
                const delay = j * 0.1 + i * 0.025
                ticks.push((_, k) => (win.visible = k >= delay))
              }
            }
        }
      }
      if (!minor) {
        for (const i of [-1, 1])
          box(base, i * w * 0.48, h / 2, d * 0.51, 0.08, h, 0.09, copper)
        box(base, 0, 0.31, d * 0.52, 0.38, 0.62, 0.08, steel)
        if (power) glow(base, 0, 0.68, d * 0.6, 2.4, amber)
      }
      return base
    }
    for (let i = -3; i <= size - 3; i++) {
      for (const j of [0, 1]) {
        const road = group(scene)
        road.rotation.y = (j * pi) / 2
        box(road, i * 3.5 - shift, 0, 0, 0.94, 0.06, 22.7 + 2 * shift, black)
        for (let k = -10; k <= 10; k++)
          box(road, i * 3.5 - shift, 0.04, k, 0.037, 0.01, 0.5, steel)
      }
    }
    for (let x = 0; x < size; x++)
      for (let z = 0; z < size; z++) {
        const a = group(scene, (x - midpoint) * 3.5, 0, (z - midpoint) * 3.5)
        box(a, 0, 0.032, 0, 2.86, 0.11, 2.86, 0x354c56)
        if (!state.nodes.some((n) => n.x === x && n.y === z)) {
          seed = 724 + x * 73 + z * 181
          const power = rand() > (live('housing') ? 0.42 : 0.91)
          for (let j = 0; j < 2; j++)
            house(
              a,
              j * 1.22 - 0.61,
              rand() - 0.5,
              0.94,
              0.42 + rand() * 1.23,
              1 + rand(),
              power,
              true,
            )
          if (q > 0)
            for (let j = 0; j < 3; j++) {
              cyl(
                a,
                -1.2,
                0.53,
                j * 0.43 - 0.6,
                0.25,
                0.96,
                0x203e43,
                false,
                false,
                0.035,
              )
            }
        }
      }
    for (const n of state.nodes) {
      seed = 88 + n.x * 12 + n.y
      const a = group(scene, 0, 0, 0, n.id)
      a.position.copy(pos(n.id))
      spots.set(n.id, a.position.clone().setY(1.35))
      const power =
        live(n.id) ||
        (n.kind === 'junction' &&
          state.lines.some(
            (l) => (l.a === n.id || l.b === n.id) && !!f.loads[l.id],
          ))
      if (n.id === site) {
        const mark = ring(a, 0, 0.16, 0, 1.66, 0.047, amber)
        mark.rotation.x = pi / 2
        mark.material = mat(amber, true)
      }
      switch (n.kind) {
        case 'hospital': {
          house(a, 0, -0.28, 2.45, 2.3, 1.48, power)
          house(a, -0.42, 0.78, 1.34, 1.26, 0.78, power)
          for (const j of [-1, 1])
            box(
              a,
              0.56,
              2.65,
              0.41,
              j === 1 ? 0.2 : 0.74,
              j === 1 ? 0.74 : 0.2,
              0.16,
              red,
              true,
            )
          glow(a, 0.56, 2.61, 0.53, 1.7, red)
          break
        }
        case 'radio': {
          house(a, -0.6, 0.6, 1.12, 0.84, 1.14, power)
          for (const j of [-1, 1])
            for (const k of [-1, 1]) {
              rod(a, [j * 0.68, 0, k * 0.68], [0, 4.7, 0], 0.052, edge)
              for (let i = 0; i < 6; i++)
                rod(
                  a,
                  [j * (6 - i) * 0.112, i * 0.78, k * (6 - i) * 0.112],
                  [-j * (5 - i) * 0.112, (i + 1) * 0.78, k * (5 - i) * 0.112],
                  0.023,
                  i % 2 ? edge : copper,
                )
            }
          cyl(a, 0, 4.45, 0, 0.038, 1.48, edge)
          const light = glow(a, 0, 5.21, 0, 1.44, red)
          ticks.push((t) => (light.visible = Math.sin(t * 4) > 0))
          if (power) {
            const wave = ring(a, 0, 3.8, 0, 1, 0.019, ice)
            wave.rotation.x = pi / 2
            wave.material = mat(ice, true)
            ticks.push((t) => wave.scale.setScalar(0.2 + (t % 2)))
          }
          break
        }
        case 'water':
          house(a, 0.61, 0.41, 1.12, 1.27, 1.52, power)
          for (const j of [-1, 1])
            for (const k of [-1, 1])
              rod(
                a,
                [-0.5 + j * 0.5, 0, -0.38 + k * 0.5],
                [-0.5 + j * 0.38, 2, -0.38 + k * 0.38],
                0.06,
                edge,
              )
          cyl(a, -0.5, 2, -0.38, 0.79, 1.27, copper)
          cyl(a, -0.5, 2.85, -0.38, 0.87, 0.49, steel, false, false, 0.1)
          for (let j = 0; j < 3; j++)
            cyl(
              a,
              -0.5,
              1.56 + j * 0.44,
              -0.38,
              0.81,
              0.068,
              power ? ice : edge,
              false,
              power,
            )
          break
        case 'generator':
        case 'reserve':
          house(a, 0, 0.36, 2.32, 1.26, 1.33, power)
          for (let i = 0; i < (n.kind === 'reserve' ? 1 : 2); i++) {
            const x = i - 0.56
            cyl(a, x, 1.63, -0.71, 0.31, 3.26, steel, false, false, 0.66)
            for (let j = 0; j < 3; j++)
              cyl(a, x, 2.13 + j * 0.42, -0.71, 0.25, 0.2, copper)
            if (power)
              for (let j = 0; j < 6; j++) {
                const smoke = glow(a, x, 3.4, -0.71, 1.44, 0x819bb3, 0.25)
                ticks.push((t) => {
                  const h = (t * 0.56 + j * 0.41) % 2.46
                  smoke.position.set(x + h * 0.47, 3.3 + h, -0.71)
                  smoke.material.opacity = (2.46 - h) * 0.16
                })
              }
          }
          break
        case 'junction':
          for (let j = -1; j <= 1; j++) {
            box(a, j * 0.78, 0.61, 0, 0.59, 1.08, 1.45, steel)
            for (let k = -2; k <= 2; k++)
              box(a, j * 0.78 + k * 0.1, 0.59, 0.79, 0.055, 0.86, 0.27, copper)
            cyl(a, j * 0.78, 1.42, 0, 0.094, 0.73, edge)
            for (let i = 0; i < 4; i++)
              cyl(a, j * 0.78, 1.17 + i * 0.12, 0, 0.16, 0.069, coal)
          }
          break
        case 'housing':
          for (const j of [-1, 1])
            house(a, j * 0.65, 0, 1.06, 2.76 + j * 0.4, 2.31, power)
          break
        default:
          house(a, 0, 0, 2.23, 1.13, 2.22, power)
          for (let i = 0; i < 4; i++)
            box(
              a,
              0,
              1.26,
              i * 0.51 - 0.76,
              2.17,
              0.23,
              0.49,
              steel,
            ).rotation.x = 0.33
      }
      if (state.pending.some((e) => e.repair === n.id)) {
        plate(a, 0, 2.1, 1.3, 1.4, 0.51, '+3 h')
      }
      const lamp = group(a, 1.21, 0, 1.25)
      cyl(lamp, 0, 0.65, 0, 0.034, 1.31, edge)
      box(lamp, 0, 1.3, 0, 0.38, 0.09, 0.19, power ? cream : steel, power)
      if (power) glow(lamp, 0, 1.28, 0, 1.57, amber)
    }
    for (const l of state.lines) {
      const A = pos(l.a),
        B = pos(l.b),
        mid = A.clone().lerp(B, 0.5),
        loaded = f.loads[l.id] > 0
      const line = group(scene, 0, 0, 0, l.id)
      spots.set(l.id, mid.clone())
      const col =
        l.damaged || f.tripped.includes(l.id)
          ? red
          : loaded
            ? amber
            : l.enabled
              ? edge
              : steel
      if (state.pending.some((e) => e.repair === l.id)) {
        const van = group(line, mid.x, 0.5, mid.z)
        box(van, 0, 0, 0, 1.27, 0.53, 0.69, brass)
        box(van, 0, 0.32, 0, 0.28, 0.13, 0.26, amber, true)
        plate(van, 0, 0.84, 0, 1.47, 0.5, '+3 h')
        const light = glow(van, 0, 0.44, 0, 1.2, amber)
        ticks.push((t) => (light.visible = Math.sin(t * 7) > 0))
      }
      const path = rod(
        line,
        A.clone().setY(0.19).toArray(),
        B.clone().setY(0.19).toArray(),
        0.049,
        col,
        true,
      )
      path.name = l.id
      for (const end of [A, B])
        cyl(line, end.x + 0.98, 0.98, end.z - 0.93, 0.046, 1.96, coal)
      wire(
        line,
        [
          [A.x + 0.98, 1.96, A.z - 0.93],
          [mid.x + 0.98, 1.34, mid.z - 0.93],
          [B.x + 0.98, 1.96, B.z - 0.93],
        ],
        0.024,
      )
      if (loaded) {
        const pulse = glow(line, 0, 0, 0, 1.18, cream)
        ticks.push((t) =>
          pulse.position.lerpVectors(A, B, (t * 0.39) % 1).setY(0.32),
        )
      }
    }
    const car = group(scene, 0, 0.23, 3.5 - shift)
    box(car, 0, 0, 0, 1.05, 0.39, 0.45, brass)
    box(car, 0.29, 0.26, 0, 0.4, 0.21, 0.45, steel)
    for (const j of [-1, 1]) {
      cyl(car, j * 0.31, -0.09, 0, 0.14, 0.5, black, true)
      glow(car, 0.59, 0, j * 0.16, 0.71, cream)
    }
    ticks.push((t) => (car.position.x = ((t * 1.32) % 22) - 11))
    seed = 718
    for (let i = 0; i < 62; i++) {
      const a = i * 0.483,
        r = 19 + shift + rand() * 5
      house(
        scene,
        r * Math.sin(a),
        r * Math.cos(a),
        1.9,
        1 + rand() * 4,
        2,
        rand() > 0.86,
        true,
      )
    }
    return buildings
  }
  const buildings = city ? town() : []
  if (!city) {
    if (item) {
      const a = piece(scene, 0, 0, 0, view === 'itemPin')
      if (s.built && view !== 'itemPin') piece(a, 0.3, 0, 0, true)
      point(scene, -1, 1, 1, amber, 5)
    } else if (desk) deskScene()
    else if (close) mechanism()
    else if (view === 'annex') annex()
    else room()
  }
  scene.updateMatrixWorld()
  const targets: T.Mesh[] = []
  scene.traverse((a) => {
    if (!(a instanceof T.Mesh)) return
    let parent: Root | null = a
    while (parent && !parent.name) parent = parent.parent
    if (parent) {
      targets.push(a)
      if (!spots.has(parent.name))
        spots.set(parent.name, parent.getWorldPosition(new T.Vector3()))
    }
  })
  // Batch rigid detail in local coordinates so switches and doors can still move.
  const batches = new Map<Root, Map<string, T.Mesh[]>>()
  scene.traverse((a) => {
    if (
      !(a instanceof T.Mesh) ||
      !a.parent ||
      a.name ||
      a.children.length ||
      a.material.map !== wear
    )
      return
    if (
      a.geometry.type !== 'BoxGeometry' &&
      a.geometry.type !== 'CylinderGeometry'
    )
      return
    const bucket = batches.get(a.parent) ?? new Map<string, T.Mesh[]>()
    batches.set(a.parent, bucket)
    const key = a.geometry.uuid + a.material.uuid
    const list = bucket.get(key) ?? []
    list.push(a)
    bucket.set(key, list)
  })
  const instances: T.InstancedMesh[] = []
  for (const [parent, bucket] of batches)
    for (const list of bucket.values()) {
      if (list.length < 5) continue
      const inst = new T.InstancedMesh(
        list[0].geometry,
        list[0].material,
        list.length,
      )
      list.forEach((a, i) => {
        inst.setMatrixAt(i, a.matrix)
        a.visible = false
      })
      parent.add(inst)
      instances.push(inst)
    }
  return {
    scene,
    targets,
    spots,
    ticks,
    buildings,
    dispose() {
      moon.shadow.dispose()
      scene.traverse((a) => {
        if (a instanceof T.Mesh || a instanceof T.Sprite)
          mats.set(a.material.uuid, a.material)
      })
      new Set(mats.values()).forEach((a) => a.dispose())
      shapes.forEach((a) => a.dispose())
      textures.forEach((a) => a.dispose())
      instances.forEach((a) => a.dispose())
    },
  }
}
