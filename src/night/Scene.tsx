import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { workshop, type Model } from './world'

interface Props extends Model {
  focus?: string
  labels: Record<string, string>
  choose: (id: string) => void
  motion: boolean
}
function mount(host: HTMLDivElement, initial: Props) {
  let m = initial
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false })
  if (!gl) return
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true })
  renderer.shadowMap.type = T.PCFSoftShadowMap
  host.prepend(canvas)
  const camera = new T.PerspectiveCamera(38, 1, 0.05, 110),
    ray = new T.Raycaster(),
    ndc = new T.Vector2(),
    target = new T.Vector3(),
    aim = target.clone(),
    tmp = target.clone()
  let world = workshop(m),
    w = 0,
    h = 0,
    yaw = 0,
    pitch = 0,
    radius = 0,
    zoom = 1,
    frame = 0,
    last = 0,
    elapsed = 0,
    start = 0,
    frames = 0,
    windowStart = 0,
    scale = 1
  const cap = (n: number, min: number, max: number) =>
    Math.max(min, Math.min(max, n))
  const city = () => m.view === 'city',
    item = () => m.view.startsWith('item')
  function home() {
    const desk = ['desk', 'calls'].includes(m.view),
      panel = m.view === 'panel',
      focus = m.focus && world.spots.get(m.focus)
    aim.set(
      0,
      city() ? 0.65 : item() || panel ? 0 : desk ? 1.63 : 1.93,
      desk ? 0 : city() || panel || item() ? 0 : -0.6,
    )
    yaw = city() ? 0.53 : panel || item() ? 0 : 0.13
    pitch = city() ? 0.75 : item() ? 0 : panel ? 0.06 : desk ? 0.26 : 0.17
    zoom = 1
    if (focus) {
      aim.copy(focus)
      if (city()) {
        aim.y = 1.1
        pitch = 0.89
        zoom = 2.65
      } else zoom = 1.85
    }
  }
  function resize() {
    dirty = true
    w = Math.max(host.clientWidth, 1)
    h = Math.max(host.clientHeight, 1)
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, [0.8, 1.25, 2][m.quality]) * scale,
    )
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.shadowMap.enabled = m.quality > 0 && !city()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  const pointers = new Map<number, T.Vector2>()
  let moved = 0,
    hover = '',
    dirty = true
  resize()
  home()
  target.copy(aim)
  function pick(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    ndc.set(
      ((e.clientX - r.left) / w) * 2 - 1,
      1 - ((e.clientY - r.top) / h) * 2,
    )
    ray.setFromCamera(ndc, camera)
    for (const hit of ray.intersectObjects(world.targets, false)) {
      let a: T.Object3D | null = hit.object
      while (a) {
        if (a.name && Object.hasOwn(m.labels, a.name)) return a.name
        a = a.parent
      }
    }
    return ''
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
    moved = pointers.size > 1 ? 10 : 0
  }
  canvas.onpointermove = (e) => {
    const a = pointers.get(e.pointerId)
    if (!a) {
      hover = pick(e)
      canvas.style.cursor = hover ? 'pointer' : 'grab'
      canvas.title = m.labels[hover] ?? ''
      return
    }
    dirty = true
    const dx = e.clientX - a.x,
      dy = e.clientY - a.y
    moved += Math.abs(dx) + Math.abs(dy)
    const other = [...pointers.values()].find((x) => x !== a)
    if (other) {
      const d = a.distanceTo(other)
      a.set(e.clientX, e.clientY)
      zoom = cap((zoom * a.distanceTo(other)) / Math.max(1, d), 0.62, 4)
    } else if ((city() && !e.shiftKey && e.buttons !== 2) || e.altKey) {
      const u = (radius / h) * 0.7
      aim.x -= u * (dx * Math.cos(yaw) + dy * Math.sin(yaw))
      aim.z -= u * (dy * Math.cos(yaw) - dx * Math.sin(yaw))
      aim.clampScalar(-12, 12)
    } else {
      yaw = cap(
        yaw - dx * 0.009,
        item() ? -20 : city() ? -1.35 : -0.88,
        item() ? 20 : city() ? 1.35 : 0.88,
      )
      pitch = cap(
        pitch + dy * 0.007,
        item() ? -1.54 : city() ? 0.38 : -0.25,
        item() ? 1.54 : city() ? 1.35 : 0.89,
      )
    }
    a.set(e.clientX, e.clientY)
  }
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (moved < 7) {
      const id = pick(e)
      if (id) m.choose(id)
    }
  }
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onwheel = (e) => {
    dirty = true
    e.preventDefault()
    zoom = cap(zoom * Math.exp(-e.deltaY * 0.0011), 0.62, 4)
  }
  function control(id: string) {
    dirty = true
    if (id === 'home') home()
    else if (id === 'left' || id === 'right')
      yaw = cap(
        yaw + (id === 'left' ? -0.32 : 0.32),
        item() ? -20 : -1.3,
        item() ? 20 : 1.3,
      )
    else zoom = cap(zoom * (id === '+' ? 1.3 : 1 / 1.3), 0.62, 4)
  }
  function render(now: number) {
    frame = requestAnimationFrame(render)
    if (
      document.hidden ||
      (m.motion && !dirty && !world.scene.userData.refresh)
    )
      return
    dirty = false
    world.scene.userData.refresh = false
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (!m.motion) elapsed += dt
    const fade = m.motion ? 1 : 1 - Math.pow(0.002, dt)
    const [height, width] = city()
      ? m.state.chapter === 3
        ? [35, 42]
        : [30, 36]
      : item()
        ? [1.95, 2]
        : m.view === 'panel'
          ? [5.2, 7.8]
          : [6.1, 10.6]
    const dist = (Math.max(height, width / camera.aspect) * 1.44) / zoom
    radius = radius ? T.MathUtils.lerp(radius, dist, fade) : dist
    target.lerp(aim, fade)
    camera.position
      .set(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      )
      .multiplyScalar(radius)
      .add(target)
    camera.lookAt(target)
    for (const b of world.buildings) {
      b.visible = true
      if (b.parent === world.scene && (m.quality === 0 || zoom > 1.8)) {
        b.visible = false
        continue
      }
      if (m.focus) {
        tmp.setFromMatrixPosition(b.matrixWorld).sub(target)
        const depth = tmp.x * Math.sin(yaw) + tmp.z * Math.cos(yaw)
        if (
          depth > 1.3 &&
          depth < 5 &&
          Math.abs(tmp.x * Math.cos(yaw) - tmp.z * Math.sin(yaw)) < 1.6
        )
          b.visible = false
      }
    }
    const k = m.motion ? 1 : Math.min(1, (now - start) / 510)
    for (const tick of world.ticks) tick(elapsed, k)
    renderer.render(world.scene, camera)
    for (const tag of host.querySelectorAll<HTMLElement>('[data-spot]')) {
      const id = tag.dataset.spot!,
        point = world.spots.get(id)
      if (!point) {
        tag.style.visibility = 'hidden'
        continue
      }
      tmp.copy(point).project(camera)
      tag.style.transform =
        'translate(' +
        Math.round(((1 + tmp.x) * w) / 2) +
        'px,' +
        Math.round(((1 - tmp.y) * h) / 2) +
        'px) translate(-50%,-100%)'
      tag.style.visibility = tmp.z > 1 ? 'hidden' : 'visible'
    }
    frames++
    if (now - windowStart > 1500) {
      const fps = (frames * 1000) / (now - windowStart)
      host.dataset.fps = fps.toFixed(1)
      if (windowStart && fps < 28 && scale > 0.65) {
        scale *= 0.8
        resize()
      }
      frames = 0
      windowStart = now
    }
  }
  frame = requestAnimationFrame(render)
  return {
    control,
    update(next: Props) {
      const previous = m
      const change = m.view !== next.view || m.focus !== next.focus
      const rebuild =
        m.view !== next.view ||
        m.site !== next.site ||
        m.state.nodes !== next.state.nodes ||
        m.state.lines !== next.state.lines ||
        m.state.choice !== next.state.choice ||
        m.quality !== next.quality ||
        m.lang !== next.lang ||
        (
          [
            'values',
            'drawer',
            'lamp',
            'note',
            'pinned',
            'pin',
            'part',
            'built',
            'installed',
            'done',
            'relay',
            'secret',
          ] as const
        ).some((key) => m.stage[key] !== next.stage[key])
      m = next
      dirty = true
      if (rebuild) {
        world.dispose()
        world = workshop(m, previous)
        start = performance.now()
        resize()
      }
      if (change) {
        home()
        if (previous.view !== m.view) {
          target.copy(aim)
          radius = 0
        }
        canvas.animate([{ opacity: 0.42 }, { opacity: 1 }], {
          duration: m.motion ? 0 : 330,
        })
      }
    },
    dispose() {
      observer.disconnect()
      cancelAnimationFrame(frame)
      world.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
export function Scene(props: Props) {
  const host = useRef<HTMLDivElement>(null),
    instance = useRef<ReturnType<typeof mount>>(undefined)
  const [show, set] = useState(false),
    [fallback, fail] = useState(false),
    ru = props.lang === 'ru'
  useEffect(() => {
    instance.current = mount(host.current!, props)
    fail(!instance.current)
    return () => instance.current?.dispose()
  }, [])
  useEffect(() => {
    instance.current?.update(props)
  })
  useEffect(() => {
    if (show) {
      const timer = setTimeout(() => set(false), 4500)
      return () => clearTimeout(timer)
    }
  }, [show])
  return (
    <div ref={host} className="n-scene">
      {fallback ? (
        <p>
          {ru
            ? 'WebGL 2 недоступен. Используйте список объектов.'
            : 'WebGL 2 unavailable. Use the object list.'}
        </p>
      ) : (
        <>
          <div className="n-camera">
            {['left', '−', 'home', '+', 'right', '?'].map((id, i) => (
              <button
                type="button"
                key={id}
                title={
                  (ru
                    ? [
                        'Влево',
                        'Отдалить',
                        'Общий вид',
                        'Приблизить',
                        'Вправо',
                        'Показать объекты',
                      ]
                    : [
                        'Left',
                        'Zoom out',
                        'Overview',
                        'Zoom in',
                        'Right',
                        'Show objects',
                      ])[i]
                }
                onClick={() =>
                  id === '?' ? set(!show) : instance.current?.control(id)
                }
              >
                {['↶', '−', '⌂', '+', '↷', '◎'][i]}
              </button>
            ))}
          </div>
          {Object.entries(props.labels).map(
            ([id, label]) =>
              ((show &&
                !(
                  props.view === 'city' &&
                  props.state.lines.some((l) => l.id === id)
                )) ||
                (props.view === 'city' &&
                  (props.site === id || props.focus === id))) && (
                <button
                  type="button"
                  className="n-tag"
                  key={id}
                  data-spot={id}
                  onClick={() => props.choose(id)}
                >
                  {label}
                </button>
              ),
          )}
        </>
      )}
    </div>
  )
}
