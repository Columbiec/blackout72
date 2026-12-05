import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { Icon } from './Icons'

export interface MapNode {
  id: string
  x: number
  y: number
  label: string
  symbol: string
  detail: string
  state: 'powered' | 'offline' | 'neutral' | 'threat'
}
export interface MapLine {
  id: string
  a: string
  b: string
  load: number
  capacity: number
  heat: number
  state: 'powered' | 'idle' | 'open' | 'broken' | 'threat'
  label: string
}
export interface Selection {
  type: 'node' | 'line'
  id: string
}
interface MapProps {
  nodes: MapNode[]
  lines: MapLine[]
  size: number
  chapter: number
  selection?: Selection
  mapFocus?: Selection
  changedNodes?: ReadonlySet<string>
  changedLines?: ReadonlySet<string>
  onSelect?: (selection: Selection) => void
  mapLabel: string
  zoomIn: string
  zoomOut: string
  zoomReset: string
  north: string
  weather?: 'rain' | 'snow'
  miniature?: boolean
}

const width = 900
const height = 820
const base = 100

function blockNoise(x: number, y: number) {
  return Math.abs(Math.sin(x * 37.19 + y * 93.41) * 991.13) % 1
}

function Buildings({ chapter, miniature }: { chapter: number; miniature: boolean }) {
  const tiles = Array.from({length: 270}, (_, i) => {
    const row = Math.floor(i / 18)
    const col = i % 18
    const noise = blockNoise(col + chapter * 3, row)
    const x = col * 54 - 22
    const y = row * 59 - 4
    const river = chapter % 2 === 0 ? 111 + (y * 0.9) : 726 - y * .74
    if (Math.abs(x - river) < (chapter === 0 ? 71 : 93) || noise < .15) return null
    const f = blockNoise(col, row + chapter * 2)
    const w = 13 + noise * 26
    const h = 9 + f * 23
    const shadow = 3 + f * 5
    return <g key={i} transform={`translate(${x + 8 + f * 7} ${y + 6 + f * 7})`}>
      <path className="building-shadow" d={`M0 0h${w}l${shadow} ${shadow}v${h}H${shadow}L0 ${h}z`}/>
      <rect className={f > .72 ? 'building roof' : 'building'} width={w} height={h}/>
      {noise > .45 && <path className="building-mark" d={`M3 3h${w-6}m-${w-6} 4h${w-6}`}/>}
      {noise > .54 && <rect className="building" x={0} y={h + 4} width={w * .7} height={8 + f * 4}/>}
      {f > .66 && !miniature && <rect className="window-lights" x={w - 6} y={3} width={2} height={2}/>}
    </g>
  })
  return <>{tiles}</>
}

function Terrain({ chapter, miniature }: { chapter: number; miniature: boolean }) {
  const river = chapter % 2 === 0
    ? 'M65-70C100 24 102 115 205 151S294 220 306 288 388 412 480 477 596 560 727 730'
    : 'M826-60C746 22 816 113 689 172S552 186 552 307 415 427 370 463 314 562 175 672'
  return <g className="terrain" aria-hidden="true">
    <path className="river-bank" d={river}/>
    <path className="river-water" d={river}/>
    <path className="river-light" d={river}/>
    {Array.from({ length: 17 }, (_, i) =>
      <path className={i % 3 ? 'street' : 'street avenue'} key={`h${i}`} d={`M0 ${i * 50}H900`}/>
    )}
    {Array.from({ length: 19 }, (_, i) =>
      <path className={i % 4 ? 'street' : 'street avenue'} key={`v${i}`} d={`M${i * 51} 0V820`}/>
    )}
    <path className="arterial" d={chapter % 2 === 0
      ? 'M-12 357H105l94 44h238l121-107h342M722 0v194l-92 83v149l84 84v150'
      : 'M-12 206 130 206l107 86h349l143 98h171M236 0v106l117 98v221L253 539v121'}/>
    <Buildings chapter={chapter} miniature={miniature}/>
    <rect x={32} y={28} width={width - 64} height={height - 56} className="map-frame"/>
    <path className="map-corners" d="M32 46V28h18M850 28h18v18M868 774v18h-18M50 792H32v-18"/>
  </g>
}

export function GridMap({nodes, lines, size, chapter, selection, mapFocus, changedNodes, changedLines, onSelect, mapLabel, zoomIn, zoomOut, zoomReset, north, weather, miniature = false}: MapProps) {
  const [zoom, setZoom] = useState(1)
  const svgId = useId()
  const viewport = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!mapFocus || !viewport.current) return
    const map = viewport.current
    const target = Array.from(map.querySelectorAll('[data-testid]')).find(el =>
      el.getAttribute('data-testid') === `${mapFocus.type}-${mapFocus.id}`)
    if (!target) return
    const box = target.getBoundingClientRect()
    const frame = map.getBoundingClientRect()
    map.scrollBy(box.left + box.width / 2 - frame.left - frame.width / 2,
      box.top + box.height / 2 - frame.top - frame.height / 2)
  }, [mapFocus])
  const byId = new Map(nodes.map(node => [node.id, node]))
  const coordinate = (node: MapNode) => {
    const x = base + (width - base * 2) * node.x / Math.max(1, size - 1)
    const y = 70 + (height - 205) * node.y / Math.max(1, size - 1)
    return {x, y}
  }

  return <div className={`map-screen chapter-${chapter} ${miniature ? 'miniature' : ''}`}>
    <div className="map-viewport" ref={viewport}>
      <div className="map-content" style={{'--map-zoom': zoom, '--map-steps':size - 1} as CSSProperties}>
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="map-graphics" role="img" aria-label={mapLabel}>
          <defs>
            <pattern id={`${svgId}-grid`} patternUnits="userSpaceOnUse" width="21" height="21">
              <path className="map-grid" d="M0 21V0h21"/>
            </pattern>
          </defs>
          <rect className="map-paper" width={width} height={height}/>
          <rect width={width} height={height} fill={`url(#${svgId}-grid)`}/>
          <Terrain chapter={chapter} miniature={miniature}/>
          {lines.map(line => {
            const origin = byId.get(line.a)
            const destination = byId.get(line.b)
            if (!origin || !destination) return null
            const a = coordinate(origin)
            const b = coordinate(destination)
            const selected = selection?.type === 'line' && selection.id === line.id
            const bend = Math.abs(b.x - a.x) < 1 || Math.abs(b.y - a.y) < 1 ? a.y : (a.y + b.y) / 2
            const path = bend === a.y ? `M${a.x} ${a.y}L${b.x} ${b.y}`
              : `M${a.x} ${a.y}V${bend}H${b.x}V${b.y}`
            return <g key={line.id} className={`map-line state-${line.state} ${selected ? 'selected' : ''} ${changedLines?.has(line.id) ? 'map-change' : changedLines ? 'map-unchanged' : ''}`}>
              <path className="wire-base" d={path}/>
              <path className="wire-core" d={path}/>
              {line.state === 'powered' && <path className="wire-current" d={path}/>}
              {(line.state === 'threat' || line.state === 'broken') && <g className="wire-alert" transform={`translate(${(a.x + b.x)/2} ${(a.y + b.y)/2})`}>
                <circle r="8"/><path d="M0-4v5m0 3h.01"/>
              </g>}
              {onSelect && <path className="wire-hit" data-testid={`line-${line.id}`} d={path} onClick={() => onSelect({type: 'line', id: line.id})}/>}
            </g>
          })}
        </svg>
        <div className="map-nodes">
          {nodes.map(node => {
            const {x, y} = coordinate(node)
            const selected = selection?.type === 'node' && selection.id === node.id
            const className = `map-node state-${node.state} ${selected ? 'selected' : ''} ${changedNodes?.has(node.id) ? 'map-change' : changedNodes ? 'map-unchanged' : ''}`
            const style = {left: `${x * 100 / width}%`, top: `${y * 100 / height}%`}
            const label = <><span className="node-symbol"><Icon name={node.symbol}/></span>
              <span className="node-label">{node.label}</span>
              {!miniature && node.detail && <span className="node-detail">{node.detail}</span>}</>
            return onSelect ? <button className={className} style={style} key={node.id} type="button" data-testid={`node-${node.id}`} aria-pressed={selected}
              aria-label={`${node.label} ${node.detail}`} onClick={() => onSelect({type:'node', id:node.id})}>{label}</button>
              : <div className={className} style={style} key={node.id}>{label}</div>
          })}
        </div>
      </div>
    </div>
    {!miniature && <div className="map-compass" aria-hidden="true"><span>{north}</span><svg viewBox="0 0 20 24"><path d="m10 1 8 21-8-5-8 5z"/><path d="M10 1v16"/></svg></div>}
    {!miniature && <div className="map-zoom" role="group">
      <button type="button" aria-label={zoomOut} title={zoomOut} disabled={zoom === 1} onClick={() => setZoom(value => Math.max(1, value - .25))}>−</button>
      <button type="button" aria-label={zoomReset} title={zoomReset} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
      <button type="button" aria-label={zoomIn} title={zoomIn} disabled={zoom === 2} onClick={() => setZoom(value => Math.min(2, value + .25))}>+</button>
    </div>}
    {weather && <div className={`map-weather ${weather}`} aria-hidden="true"/>}
  </div>
}
