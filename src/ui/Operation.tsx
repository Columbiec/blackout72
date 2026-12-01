import { useMemo, useState } from 'react'
import { CHAPTERS, CRISES, type Choice, type NodeKind } from '../content'
import { perform, type Forecast, type Line, type Node, type Op, type State } from '../engine'
import { GridMap, type MapLine, type MapNode, type Selection } from './GridMap'
import { Icon, Logo } from './Icons'
import { t, type Key, type Language } from './strings'

const symbols: Record<NodeKind, string> = {
  generator: 'source', reserve: 'source', junction: 'relay', hospital: 'hospital',
  housing: 'homes', water: 'water', radio: 'comms', warehouse: 'warehouse', fire: 'fire',
  shelter: 'shelter', battery: 'battery',
}

export function nodeName(nodes: Node[], id: string, lang: Language) {
  return nodes.find(node => node.id === id)?.name[lang] ?? id
}

function lineName(line: Line, nodes: Node[], lang: Language) {
  return `${nodeName(nodes, line.a, lang)} ↔ ${nodeName(nodes, line.b, lang)}`
}

function maps(state: State, forecast: Forecast, lang: Language) {
  const nodes: MapNode[] = state.nodes.map(node => {
    const powered = forecast.powered.includes(node.id)
    const threat = forecast.threats.includes(node.id)
    const display = Boolean(node.demand || node.output || node.capacity)
    const main = node.output != null ? (node.active ? t(lang, 'active') : t(lang, 'inactive'))
      : node.demand != null ? (powered ? t(lang, 'online') : t(lang, 'offline'))
      : node.capacity != null ? `${forecast.charge[node.id] ?? node.charge}/${node.capacity}` : ''
    return {
      id: node.id, label: node.name[lang], x: node.x, y: node.y, symbol: symbols[node.kind],
      state: threat || node.damaged ? 'threat' : powered || (Boolean(node.output) && node.active) ? 'powered'
        : display ? 'offline' : 'neutral',
      detail: node.damaged ? t(lang, 'damaged') : threat ? t(lang, 'threat') : main,
    }
  })
  const lines: MapLine[] = state.lines.map(line => ({
    id: line.id, a: line.a, b: line.b, capacity: line.capacity, heat: forecast.heat[line.id] ?? line.heat,
    load: forecast.loads[line.id] ?? 0,
    label: lineName(line, state.nodes, lang),
    state: line.damaged ? 'broken'
      : forecast.tripped.includes(line.id) || forecast.threats.includes(line.id) ? 'threat'
      : !line.enabled ? 'open'
      : forecast.loads[line.id] ? 'powered' : 'idle',
  }))
  return {nodes, lines}
}

interface OperationProps {
  state: State
  lang: Language
  forecast: Forecast
  selection?: Selection
  setSelection: (selection: Selection) => void
  onOp: (op: Op) => void
  onCommit: () => void
  onUndo: () => void
  onSave: () => void
  onMenu: () => void
  onSettings: () => void
  onManual: () => void
  onChoice: () => void
  tutorial: number
  onTutorial: (n: number) => void
  onDev: () => void
  devEnabled: boolean
}

const stepKeys: Key[] = ['tutorial1', 'tutorial2', 'tutorial3', 'tutorial4', 'tutorial5', 'tutorial6', 'tutorial7', 'tutorial8']
const percent = (n: number) => `${n}%`
const delta = (n: number) => n > 0 ? `+${n}` : String(n)
const pad = (n: number) => String(n).padStart(2, '0')

function OperationButton({state, op, label, icon, cost, onOp}: {
  state: State; op: Op; label: string; icon: string; cost: string; onOp: (op: Op) => void
}) {
  return <button type="button" className="equipment-action" data-testid={`action-${op.type}`}
    disabled={perform(state, op) === state} onClick={() => onOp(op)}>
    <Icon name={icon}/>
    <span>{label}</span>
    {cost && <small>{cost}</small>}
  </button>
}

function Inspect({state, forecast, selection, lang, onOp}: Pick<OperationProps, 'state'|'forecast'|'selection'|'lang'|'onOp'>) {
  const text = (key: Key) => t(lang, key)
  const node = selection?.type === 'node' ? state.nodes.find(n => n.id === selection.id) : undefined
  const line = selection?.type === 'line' ? state.lines.find(n => n.id === selection.id) : undefined
  const thing = node ?? line
  const info: [string, string | number][] = []
  const actions: {op: Exclude<Op['type'], 'choice'>; label: Key; icon: string; cost: string}[] = []
  const cost = (crew: number, parts = 0) => [
    crew ? `${crew} ${text('actions')}` : '',
    parts ? `${parts} ${text('parts')}` : '',
  ].filter(Boolean).join(' · ')
  if (node) {
    if (node.demand != null) {
      info.push([text('demand'), forecast.demandByNode[node.id] ?? node.demand])
      info.push([text('priority'), `${node.priority + 1} / 4`])
      actions.push({op:'priority', label:'priorityAction', icon:'signal', cost:''})
    }
    if (node.kind === 'generator' || node.kind === 'reserve') {
      info.push([text('output'), node.output ?? 0])
      actions.push({op:'start', label:node.active ? 'stopGenerator' : 'activateGenerator', icon:'source', cost:cost(1)})
    }
    if (node.kind === 'junction') {
      info.push([text('rotation'), `${node.rotation * 90}°`])
      actions.push({op:'rotate', label:'rotate', icon:'undo', cost:cost(1)})
    }
    if (node.kind === 'battery') {
      const expected = forecast.charge[node.id] ?? node.charge
      const amount = expected === node.charge ? String(node.charge) : `${node.charge} → ${expected}`
      info.push([text('stored'), `${amount} / ${node.capacity ?? 5}`], [text('batteryMode'), text(node.batteryMode)])
      actions.push({op:'battery', label:'battery', icon:'battery', cost:''})
    }
  }
  if (line) {
    const heat = forecast.heat[line.id] ?? line.heat
    info.push([text('load'), `${forecast.loads[line.id] ?? 0} / ${line.capacity}`],
      [text('heat'), `${line.heat} → ${heat} / 3`], [text('capacity'), line.capacity])
    if (!line.damaged) {
      actions.push({op:'toggle', label:line.enabled ? 'disconnect' : 'connect', icon:'link', cost:cost(1)})
      if (line.capacity < 8) actions.push({op:'upgrade', label:'upgrade', icon:'parts', cost:cost(2, 3)})
    }
  }
  if (thing?.damaged) {
    actions.push({op:'repair', label:'repair', icon:'parts', cost:cost(1, state.upgrades.includes('recovery') ? 1 : 2)})
    actions.push({op:'crew', label:'crew', icon:'move', cost:cost(1, 1)})
  }
  if (thing && !thing.damaged && !thing.protected) actions.push({op:'protect', label:'protect', icon:'shelter', cost:cost(1, 1)})
  let status: Key = 'nominal'
  if (thing?.protected) status = 'protected'
  if (node?.output) status = node.active ? 'active' : 'inactive'
  if (node?.demand) status = forecast.powered.includes(node.id) ? 'online' : 'offline'
  if (line) status = line.enabled ? 'lineClosed' : 'lineOpen'
  if (thing && forecast.threats.includes(thing.id)) status = 'threat'
  if (line && forecast.tripped.includes(line.id)) status = 'trip'
  if (thing?.damaged) status = 'damaged'
  const color = status === 'trip' || status === 'threat' || status === 'damaged' ? 'danger'
    : status === 'online' || status === 'active' ? 'warm' : 'quiet'

  return <aside className="equipment-panel">
    <h2 className="panel-title"><Icon name="parts"/>{text('inspect')}</h2>
    {!thing && <div className="equipment-empty"><Icon name="link"/><p>{text('selectThing')}</p></div>}
    {thing && <>
      <div className="equipment-heading">
        <span className="equipment-icon"><Icon name={node ? symbols[node.kind] : 'link'}/></span>
        <div><h3>{node ? node.name[lang] : lineName(line!, state.nodes, lang)}</h3>
          <div className={`equipment-state ${color}`}><i/>{text(status)}{thing.protected && status !== 'protected' ? ` · ${text('protected')}` : ''}</div>
        </div>
      </div>
      <dl className="equipment-readings">{info.map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="equipment-actions">
        {actions.map(action => <OperationButton key={action.op} state={state} op={{type:action.op, id:thing.id}}
          icon={action.icon} cost={action.cost} label={text(action.label)} onOp={onOp}/>)}
      </div>
    </>}
    <div className="forecast-panel" data-testid="forecast">
      <h3><Icon name="signal"/>{text('forecast')}</h3>
      <dl className="equipment-readings">
        <div><dt>{text('stability')}</dt><dd className={forecast.stability < state.stability ? 'danger' : 'quiet'}>{delta(forecast.stability - state.stability)}</dd></div>
        <div><dt>{text('trust')}</dt><dd className={forecast.trust < state.trust ? 'danger' : 'quiet'}>{delta(forecast.trust - state.trust)}</dd></div>
        <div><dt>{text('fuel')}</dt><dd>{delta(forecast.fuel - state.fuel)}</dd></div>
        <div><dt>{text('tripCount')}</dt><dd className={forecast.tripped.length ? 'danger' : 'quiet'}>{forecast.tripped.length}</dd></div>
      </dl>
      <ForecastWarnings state={state} forecast={forecast} lang={lang}/>
    </div>
  </aside>
}

function ForecastWarnings({state, forecast, lang}: {state: State; forecast: Forecast; lang: Language}) {
  const text = (key: Key) => t(lang, key)
  const dark = state.nodes.filter(node => node.demand && !forecast.powered.includes(node.id))
  const tripped = state.lines.filter(line => forecast.tripped.includes(line.id))
  const hot = state.lines.filter(line => (forecast.heat[line.id] ?? 0) >= 2 && !forecast.tripped.includes(line.id) && line.enabled && !line.damaged)
  if (!dark.length && !tripped.length && !hot.length) return <p className="forecast-clear"><Icon name="check"/>{text('forecastClear')}</p>
  return <div className="forecast-warnings">
    {tripped.map(line => <p className="danger" key={line.id}><Icon name="alert"/>{lineName(line, state.nodes, lang)} — {text('trip')}</p>)}
    {hot.map(line => <p key={line.id}><Icon name="alert"/>{lineName(line, state.nodes, lang)} — {text('heat')} {forecast.heat[line.id]}/3</p>)}
    {dark.length > 0 && <p><Icon name="power"/>{text('darkSites')}: {dark.map(node => node.name[lang]).join(', ')}</p>}
  </div>
}

interface SettingIconProps {
  label: string
  icon: string
  onClick: () => void
}
export function IconButton({label, icon, onClick}: SettingIconProps) {
  return <button type="button" className="icon-button" title={label} aria-label={label} onClick={onClick}><Icon name={icon}/></button>
}

export function ChoiceCosts({choice, lang}: {choice: Choice; lang: Language}) {
  const numeric = (['fuel', 'parts', 'stability', 'trust'] as const).flatMap(key => choice[key] ? [`${delta(choice[key])} ${t(lang, key)}`] : [])
  if (choice.actions) numeric.push(`−${choice.actions} ${t(lang, 'actions')}`)
  return <small className="choice-cost">{numeric.length ? numeric.join(' · ') : t(lang, 'free')}</small>
}

export function Operation(props: OperationProps) {
  const {state, lang, forecast, selection, setSelection, onChoice, onCommit, onUndo, onSave, onMenu, onSettings,
    onManual, onOp, tutorial, onTutorial, onDev, devEnabled} = props
  const text = (key: Key) => t(lang, key)
  const [tab, setTab] = useState<'map'|'nodes'|'lines'>('map')
  const [sidePanels, setSidePanels] = useState(true)
  const chapter = CHAPTERS[state.chapter]
  const crisis = CRISES[state.crisis]
  const threatLine = crisis.threat?.kind === 'line'
    ? state.lines.find(line => line.id === crisis.threat!.target)
    : undefined
  const threatTarget = crisis.threat
    ? threatLine ? lineName(threatLine, state.nodes, lang) : nodeName(state.nodes, crisis.threat.target, lang)
    : ''
  const {nodes, lines} = useMemo(() => maps(state, forecast, lang), [state, forecast, lang])
  const proposed = state.choice == null ? null : crisis.choices[state.choice]
  const weather = chapter.weather === 'storm' || chapter.weather === 'rain' ? 'rain' : chapter.weather === 'snow' ? 'snow' : undefined
  const selectedStyle = (item: Selection) => item.type === selection?.type && item.id === selection.id
  const panelLabel = text(sidePanels ? 'hidePanels' : 'showPanels')
  const stages = [0,1,2,3]

  const resources: {icon: string; key: Key; hint: Key; value: string | number; danger?: boolean}[] = [
    {icon:'source', key:'energy', hint:'energyHint', value: `${forecast.supplied} / ${forecast.demand}`},
    {icon:'fuel', key:'fuel', hint:'fuelHint', value:state.fuel, danger:state.fuel <= 2},
    {icon:'parts', key:'parts', hint:'partsHint', value:state.parts},
    {icon:'actions', key:'actions', hint:'actionsHint', value:state.actions},
    {icon:'stability', key:'stability', hint:'stabilityHint', value:percent(state.stability), danger:state.stability < 35},
    {icon:'trust', key:'trust', hint:'trustHint', value:percent(state.trust)},
  ]

  return <main className={`operation ${sidePanels ? '' : 'minimal'}`}>
    <header className="dispatch-header">
      <button className="dispatch-brand" onClick={onMenu} aria-label={text('menu')}><Logo/><span>BLACKOUT<b>72</b></span></button>
      <div className="dispatch-time">
        <div><small>{text('elapsed')}</small><strong>{pad(state.turn * 3)}<i>{text('hour')}</i></strong></div>
        <div><small>{text('untilRescue')}</small><strong>{pad(72 - state.turn * 3)}<i>{text('hour')}</i></strong></div>
      </div>
      <div className="dispatch-controls">
        {devEnabled && <IconButton label={text('dev')} icon="signal" onClick={onDev}/>}
        <IconButton label={panelLabel} icon="menu" onClick={() => setSidePanels(v => !v)}/>
        <IconButton label={text('help')} icon="book" onClick={onManual}/>
        <IconButton label={text('settings')} icon="settings" onClick={onSettings}/>
      </div>
    </header>
    <div className="resource-bar">
      {resources.map(entry => <div className={`resource ${entry.danger ? 'resource-alert' : ''}`} key={entry.key} title={text(entry.hint)}>
        <span className="resource-icon"><Icon name={entry.icon}/></span>
        <span className="resource-reading"><small>{text(entry.key)}</small><b data-testid={`resource-${entry.key}`}>{entry.value}</b></span>
      </div>)}
    </div>
    <div className="operation-workspace">
      <aside className="mission-panel">
        <div className="sector-heading">
          <div className="chapter-index"><span>{text('sector')} {pad(state.chapter + 1)}</span>
            <div className="chapter-dots" aria-hidden="true">{stages.map(i => <i key={i} className={i <= state.chapter ? 'filled' : ''}/>)}</div>
          </div>
          <h1>{chapter.title[lang]}</h1>
          <p>{chapter.brief[lang]}</p>
        </div>
        <section className="mission-objectives">
          <h2 className="panel-title">{text('objectives')}</h2>
          <ul>{chapter.objectives.map(objective => <li key={objective.en}>{objective[lang]}</li>)}</ul>
        </section>
        <section className="radio-card">
          <h2 className="panel-title"><Icon name="comms"/>{text('incident')}</h2>
          <h3>{crisis.title[lang]}</h3>
          <p>{proposed ? proposed.label[lang] : crisis.description[lang]}</p>
          {crisis.threat && <p className="radio-threat"><Icon name="alert"/>{text('threat')}: {threatTarget}</p>}
          <button type="button" className="radio-button" data-testid="review-transmission" onClick={onChoice}>
            {text(proposed ? 'changeChoice' : 'choice')}<Icon name="next"/>
          </button>
        </section>
        <section className="journal">
          <h2 className="panel-title">{text('journal')}</h2>
          {state.log.length === 0 ? <p>{text('noLog')}</p> : <ol>{state.log.slice(0, 4).map((entry,i) => <li key={`${i}-${entry.en}`}>{entry[lang]}</li>)}</ol>}
        </section>
      </aside>

      <section className="network-panel" aria-label={text('network')}>
        <div className="network-toolbar">
          <h2><Icon name="link"/>{text('network')}</h2>
          <div className="tab-buttons" aria-label={text('map')}>
            {(['map','nodes','lines'] as const).map(item =>
              <button type="button" key={item} data-testid={`tab-${item}`} aria-pressed={tab === item} onClick={() => setTab(item)}>
                {text(item === 'map' ? 'tabMap' : item === 'nodes' ? 'tabObjects' : 'tabLines')}
              </button>)}
          </div>
        </div>
        {tutorial >= 0 && tutorial < stepKeys.length && state.status === 'playing' &&
          <section className="tutorial" data-testid="tutorial">
            <div><strong>{text('tutorial')} <span>{tutorial + 1}/{stepKeys.length}</span></strong>
              <p>{text(stepKeys[tutorial])}</p></div>
            <div className="tutorial-buttons">
              <button type="button" className="text-button" onClick={() => onTutorial(-1)}>{text('skip')}</button>
              <button type="button" className="outline" onClick={() => onTutorial(tutorial + 1)}>{text(tutorial + 1 === stepKeys.length ? 'endTutorial' : 'next')}</button>
            </div>
          </section>}
        {tab === 'map' && <GridMap key={state.chapter} nodes={nodes} lines={lines} size={chapter.size} chapter={state.chapter}
          selection={selection} onSelect={setSelection} mapLabel={text('map')} zoomIn={text('zoomIn')}
          zoomOut={text('zoomOut')} zoomReset={text('zoomReset')} north={text('north')} weather={weather}/>}
        {tab === 'nodes' && <div className="network-list" data-testid="object-list">
          {nodes.map(node => <button type="button" key={node.id} aria-pressed={selectedStyle({type:'node',id:node.id})}
            onClick={() => setSelection({type:'node',id:node.id})}>
            <Icon name={node.symbol}/><strong>{node.label}</strong><span>{node.detail}</span>
          </button>)}
        </div>}
        {tab === 'lines' && <div className="network-list" data-testid="cable-list">
          {lines.map(line => <button type="button" key={line.id} data-testid={`cable-${line.id}`}
            aria-pressed={selectedStyle({type:'line',id:line.id})} onClick={() => setSelection({type:'line',id:line.id})}>
            <Icon name={line.state === 'broken' || line.state === 'threat' ? 'alert' : 'link'}/><strong>{line.label}</strong>
            <span>{line.state === 'broken' ? text('damaged') : line.state === 'open' ? text('lineOpen') : `${line.load}/${line.capacity} · ${text('heat')} ${line.heat}`}</span>
          </button>)}
        </div>}
        <div className="map-legend" aria-label={text('legend')}>
          <span><i className="energized"/>{text('online')}</span>
          <span><i className="idle"/>{text('offline')}</span>
          <span><i className="alert"/>{text('threat')}</span>
        </div>
      </section>

      <Inspect state={state} forecast={forecast} selection={selection} lang={lang} onOp={onOp}/>
    </div>
    <footer className="command-bar">
      <div className="turn-segment"><strong>{text('turn')} <span>{pad(Math.min(24,state.turn + 1))}</span>/24</strong>
        <div className="turn-ticks" aria-hidden="true">{Array.from({length:24}, (_,i) => <i key={i} className={i < state.turn ? 'done' : i === state.turn ? 'current' : ''}/>)}</div>
      </div>
      <div className="command-actions">
        <button type="button" className="outline save-button" data-testid="manual-save" onClick={onSave}>{text('save')}</button>
        <button type="button" className="outline" data-testid="undo" disabled={!state.undoStack.length || state.status !== 'playing'} onClick={onUndo}><Icon name="undo"/>{text('undo')}</button>
        <button type="button" className="primary" data-testid="commit" disabled={state.status !== 'playing'} title={text('confirmTurnHint')} onClick={onCommit}>
          {text('confirmTurn')}<Icon name="next"/>
        </button>
      </div>
    </footer>
  </main>
}
