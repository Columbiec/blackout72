import { useEffect, useMemo, useState } from 'react'
import { CHAPTERS, CRISES, type Choice, type NodeKind } from '../content'
import { DEMO, isScenario, scenarioQuota, SCENARIO_STORIES } from '../scenarios'
import { availableSupplies, demandAfterChoice, hasSwitchablePort, lossReason, perform, predict, shiftLimit, trainingStartupPending, type Forecast, type Line, type Node, type Op, type State } from '../engine'
import { tripThreshold } from '../simulation'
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

export function lineName(line: Line, nodes: Node[], lang: Language) {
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

interface Trial {
  op: Op
  label: string
  state: State
  forecast: Forecast
}

export interface OperationProps {
  state: State
  lang: Language
  forecast: Forecast
  selection?: Selection
  setSelection: (selection: Selection) => void
  onOp: (op: Op) => void
  trial?: Trial
  onPreview: (op: Op, label: string) => void
  onCancelPreview: () => void
  onCommit: () => void
  onUndo: () => void
  onSave: () => void
  onMenu: () => void
  onSettings: () => void
  onManual: () => void
  onChoice: () => void
  tutorial: boolean
  onTutorial: () => void
  onDev: () => void
  devEnabled: boolean
}

function firstShiftTip(state: State): {key: Key; target?: Selection} {
  if (state.turn > 0) return {key:'tutorial8'}
  const supplies = availableSupplies(state)
  if (supplies.actions && !state.nodes.find(node => node.id === 'generator')?.active)
    return {key:'tutorial1', target:{type:'node',id:'generator'}}
  if (supplies.actions && !state.lines.find(line => line.id === 'gen-west')?.enabled)
    return {key:'tutorial2', target:{type:'line',id:'gen-west'}}
  if (perform(state, {type:'repair',id:'west-housing'}) !== state)
    return {key:'tutorial3', target:{type:'line',id:'west-housing'}}
  return {key:state.choice === null ? 'tutorial4' : 'tutorial5'}
}
const percent = (n: number) => `${n}%`
const delta = (n: number) => n > 0 ? `+${n}` : String(n)
const pad = (n: number) => String(n).padStart(2, '0')

function OperationButton({state, op, label, icon, cost, onOp, onPreview, previewLabel}: {
  state: State; op: Op; label: string; icon: string; cost: string
  onOp: OperationProps['onOp']; onPreview: OperationProps['onPreview']; previewLabel: string
}) {
  const disabled = perform(state, op) === state
  return <div className="order-row"><button type="button" className="equipment-action" data-testid={`action-${op.type}`}
    disabled={disabled} onClick={() => onOp(op)}>
    <Icon name={icon}/>
    <span>{label}</span>
    {cost && <small>{cost}</small>}
  </button><button type="button" className="outline order-preview" disabled={disabled}
    data-testid={`preview-${op.type}`} title={`${previewLabel} · ${label}`} aria-label={`${previewLabel} · ${label}`}
    onClick={() => onPreview(op,label)}><Icon name="signal"/></button></div>
}

export function Inspect({state, forecast, selection, lang, onOp, onPreview, trial, locate}: Pick<OperationProps, 'state'|'forecast'|'selection'|'lang'|'onOp'|'onPreview'|'trial'> & {
  locate: (item: Selection) => void
}) {
  const text = (key: Key) => t(lang, key)
  const node = selection?.type === 'node' ? state.nodes.find(n => n.id === selection.id) : undefined
  const line = selection?.type === 'line' ? state.lines.find(n => n.id === selection.id) : undefined
  const thing = node ?? line
  const info: [string, string | number][] = []
  const actions: {op: Exclude<Op['type'], 'choice'>; label: Key; icon: string; cost: string}[] = []
  const cost = (crew: number, parts = 0) => [
    crew ? (lang === 'ru' ? `${crew} ${crew === 1 ? 'действие' : 'действия'}` : `${crew} ${crew === 1 ? 'action' : 'actions'}`) : '',
    parts ? (lang === 'ru' ? `${parts} ${parts === 1 ? 'запчасть' : 'запчасти'}` : `${parts} ${parts === 1 ? 'part' : 'parts'}`) : '',
  ].filter(Boolean).join(' · ')
  const repairPending = state.pending.some(effect => effect.repair && effect.repair === thing?.id)
  if (node) {
    if (node.demand != null) {
      info.push([text('demand'), forecast.demandByNode[node.id] ?? node.demand])
      info.push([text('priority'), `${node.priority + 1} / 4`])
      actions.push({op:'priority', label:'priorityAction', icon:'signal', cost:''})
    }
    if (node.kind === 'generator' || node.kind === 'reserve') {
      info.push([text('output'), `${forecast.outputByNode[node.id] ?? 0} / ${node.output ?? 0}`])
      actions.push({op:'start', label:node.active ? 'stopGenerator' : 'activateGenerator', icon:'source', cost:cost(1)})
    }
    if (node.kind === 'junction' && hasSwitchablePort(state, node.id)) {
      const closed = state.lines.find(line => (line.a === node.id && line.aPort === node.rotation) ||
        (line.b === node.id && line.bPort === node.rotation))
      const other = closed && (closed.a === node.id ? closed.b : closed.a)
      info.push([text('rotation'), other ? nodeName(state.nodes, other, lang) : text('closedNone')])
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
    info.push([text('load'), `${lineLoad(forecast,line.id)} / ${line.capacity}`],
      [text('heat'), `${line.heat} → ${heat} / ${tripThreshold(state.upgrades)}`], [text('capacity'), line.capacity])
    if (!line.damaged) {
      actions.push({op:'toggle', label:line.enabled ? 'disconnect' : 'connect', icon:'link', cost:cost(1)})
      if (line.capacity < 8) actions.push({op:'upgrade', label:'upgrade', icon:'parts', cost:cost(2, 3)})
    }
  }
  if (thing?.damaged && !repairPending) {
    actions.push({op:'repair', label:'repair', icon:'parts', cost:cost(1, state.upgrades.includes('recovery') ? 1 : 2)})
    if (state.turn % 6 !== 5) actions.push({op:'crew', label:'crew', icon:'move', cost:cost(1, 1)})
  }
  if (thing && (line || CRISES[state.crisis].threat?.target === thing.id) && !thing.damaged && !thing.protected) actions.push({op:'protect', label:'protect', icon:'shelter', cost:cost(1, 1)})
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

  return <aside className="equipment-panel" id="equipment">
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
      {node && forecast.outageCause[node.id] && <p className="equipment-note">{outageText(state, forecast, node.id, lang)}</p>}
      {availableSupplies(state).actions === 0 && <p className="equipment-note">{text('noActions')}</p>}
      {repairPending && <p className="equipment-note">{text('crewBusy')}</p>}
      <div className="equipment-actions">
        {actions.map(action => <OperationButton key={action.op} state={state} op={{type:action.op, id:thing.id}}
          icon={action.icon} cost={action.cost || text('freeAction')} label={text(action.label)} onOp={onOp}
          previewLabel={text('previewOrder')} onPreview={onPreview}/>)}
      </div>
    </>}
    <div className="forecast-panel" data-testid="forecast">
      <h3><Icon name="signal"/>{text(trial ? 'currentPlanForecast' : 'forecast')}</h3>
      <dl className="equipment-readings">
        <div><dt>{text('stability')}</dt><dd className={forecast.stability < state.stability ? 'danger' : 'quiet'}>{delta(forecast.stability - state.stability)}</dd></div>
        <div><dt>{text('trust')}</dt><dd className={forecast.trust < state.trust ? 'danger' : 'quiet'}>{delta(forecast.trust - state.trust)}</dd></div>
        <div><dt>{text('fuel')}</dt><dd>{delta(forecast.fuel - availableSupplies(state).fuel)}</dd></div>
        <div><dt>{text('fuelRemaining')}</dt><dd data-testid="fuel-remaining">{forecast.fuel}</dd></div>
        <div><dt>{text('parts')}</dt><dd>{delta(forecast.parts - availableSupplies(state).parts)}</dd></div>
        <div><dt>{text('tripCount')}</dt><dd className={forecast.faults.length ? 'danger' : 'quiet'}>{forecast.faults.length}</dd></div>
      </dl>
      {forecast.stabilityChanges.length > 0 && <details className="forecast-warnings" data-testid="stability-breakdown">
        <summary>{text('stabilityBreakdown')}</summary>
        <dl className="equipment-readings">
          {forecast.stabilityChanges.map(({label, amount}, index) =>
            <div key={index}><dt>{label[lang]}</dt><dd className={amount < 0 ? 'danger' : 'quiet'}>{delta(amount)}</dd></div>)}
          <div><dt>{text('stabilityAfterShift')}</dt><dd>{percent(state.stability)} → {percent(forecast.stability)}</dd></div>
        </dl>
      </details>}
      <ForecastWarnings state={state} forecast={forecast} lang={lang} locate={locate}/>
    </div>
  </aside>
}

const lineLoad = (forecast: Forecast, id: string) => forecast.tripLoads[id] ?? forecast.loads[id] ?? 0

function outageText(state: State, forecast: Forecast, id: string, lang: Language) {
  const block = forecast.outageTarget[id]
  const reason = forecast.outageCause[id]
  const cause = block && forecast.tripped.includes(block) ? t(lang,'thermalCause')
    : t(lang,reason === 'voluntaryShutdown' && id !== 'radio' ? 'siteShutdown' : reason)
  if (!block) return cause
  const line = state.lines.find(entry => entry.id === block)
  return `${cause} · ${line ? lineName(line,state.nodes,lang) : nodeName(state.nodes,block,lang)}`
}

function outageSelection(state: State, forecast: Forecast, id: string): Selection {
  const block = forecast.outageTarget[id] ?? id
  return {type:state.lines.some(line => line.id === block) ? 'line' : 'node', id:block}
}

function ForecastWarnings({state, forecast, lang, locate}: {
  state: State; forecast: Forecast; lang: Language; locate: (item: Selection) => void
}) {
  const text = (key: Key) => t(lang, key)
  const dark = state.nodes.filter(node => node.demand && !forecast.powered.includes(node.id))
  const faults = [...state.lines, ...state.nodes].filter(item => forecast.faults.includes(item.id))
  const limit = tripThreshold(state.upgrades)
  const hot = state.lines.filter(line => (forecast.heat[line.id] ?? 0) >= limit - 1 && !forecast.tripped.includes(line.id) && line.enabled && !line.damaged)
  if (!dark.length && !faults.length && !hot.length) return <p className="forecast-clear"><Icon name="check"/>{text('forecastClear')}</p>
  return <div className="forecast-warnings">
    {dark.some(node => node.id === 'hospital') && <p className="danger"><Icon name="hospital"/>
      {lang === 'ru' ? `Больница без света к концу смены: ${(state.hospitalOut + 1) * 3} ч из 9.`
        : `Hospital outage at shift end: ${(state.hospitalOut + 1) * 3} of 9 hours.`}</p>}
    {faults.map(item => <p className="danger" key={item.id}><Icon name="alert"/>
      <button className="text-button map-jump" onClick={() => locate({type:'kind' in item ? 'node' : 'line',id:item.id})}>
        {'kind' in item ? item.name[lang] : lineName(item, state.nodes, lang)} · {text(forecast.tripped.includes(item.id) ? 'trip' : 'needsRepair')}
      </button></p>)}
    {hot.map(line => <p key={line.id}><Icon name="alert"/>
      <button className="text-button map-jump" onClick={() => locate({type:'line',id:line.id})}>
        {lineName(line,state.nodes,lang)} · {text('heat')} {forecast.heat[line.id]}/{limit}
      </button></p>)}
    {dark.map(node => <p key={node.id}><Icon name="power"/>
      <button className="text-button map-jump" onClick={() => locate(outageSelection(state,forecast,node.id))}>
        <strong>{node.name[lang]}</strong><br/>{outageText(state,forecast,node.id,lang)}
      </button></p>)}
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

export function ChoiceEffects({choice, state, planned, lang}: {choice: Choice; state: State; planned: State | null; lang: Language}) {
  const ru = lang === 'ru'
  const f = planned && predict(planned)
  const rows: string[] = []
  const name = (id: string) => nodeName(state.nodes, id, lang)
  const effect = (key: 'fuel'|'parts'|'actions'|'trust'|'stability', n: number) => `${t(lang,key)} ${delta(n)}`
  const costs: string[] = []
  const gains: string[] = []
  for (const key of ['actions','parts','fuel','stability','trust'] as const) {
    const n = choice[key]
    if (n) (n < 0 ? costs : gains).push(effect(key,n))
  }
  if (costs.length) rows.push(costs.join(' · '))
  const target = state.nodes.find(node => node.id === choice.demand?.target)
  if (choice.demand && target?.demand) {
    const demand = target.demand
    const next = f?.demandByNode[target.id] ?? demandAfterChoice(target, choice.demand.delta, state.upgrades)
    rows.push(ru ? `${target.name.ru} · нагрузка: ${demand} → ${next}`
      : `${target.name.en} · load: ${demand} → ${next}`)
    if (next !== demand) rows.push(choice.requirePowered
      ? ru ? 'Новая нагрузка сохранится до конца сектора при выполнении заявки.' : 'The new load lasts until sector end if the request succeeds.'
      : ru ? 'Новая нагрузка сохранится до конца сектора.' : 'The new load lasts until sector end.')
  }
  if (choice.suspend) rows.push(ru
    ? `${name(choice.suspend)} отключается на эту смену по вашему приказу.`
    : `${name(choice.suspend)} goes offline for this shift on your orders.`)
  const threat = CRISES[state.crisis].threat
  if (threat) {
    if (choice.cancelThreat || (f && !f.threats.includes(threat.target))) {
      rows.push(ru ? 'Угроза по сводке не повредит сети.' : 'The reported threat will cause no further damage.')
    } else if (threat.kind === 'power') {
      rows.push(`${name(threat.target)} · ${ru ? 'доступная мощность на эту смену' : 'available capacity this shift'} −${threat.amount ?? 3}`)
    } else {
      rows.push(ru ? 'Участок из сводки выйдет из строя до ремонта.' : 'The equipment in the call will be out until repaired.')
    }
  }
  if (choice.delayed) {
    const due = choice.delayed
    const changes = (['parts','fuel','stability','trust'] as const).flatMap(key => due[key] ? [effect(key,due[key])] : [])
    const turn = state.turn + due.in
    const when = turn % 6 === 0 && turn < 24
      ? (ru ? 'при переходе в новый сектор' : 'on entering the next sector')
      : `${ru ? 'к' : 'at'} ${turn * 3} ${t(lang,'hour')}`
    gains.push(`${when} · ${changes.join(' · ')}`)
  }
  if (choice.requirePowered) {
    const site = name(choice.requirePowered)
    const powered = f?.powered.includes(choice.requirePowered)
    if (gains.length) rows.push(`${site} · ${ru ? 'при питании' : 'if powered'}: ${gains.join(' · ')}`)
    if (powered) rows.push(ru ? 'По вашему плану питание есть.' : 'Your plan supplies the site.')
    else rows.push(ru
      ? 'Без света заявка сорвётся. Стабильность −3, доверие −2.'
      : 'Without power the request fails. Stability −3, trust −2.')
    if (powered === false) rows.push(ru ? 'Сейчас в прогнозе света нет.' : 'Your plan leaves the site without power.')
  } else if (gains.length) rows.push(gains.join(' · '))
  if (!planned) rows.push(t(lang,'choiceUnavailable'))
  return <>{rows.map(row => <small key={row}>{row}</small>)}</>
}

export function compareForecast(state: State, forecast: Forecast, trial?: Trial) {
  if (!trial) return { nodes: [], lines: [] }
  const next = trial.forecast
  return {
    nodes: state.nodes.filter(node =>
      forecast.powered.includes(node.id) !== next.powered.includes(node.id) ||
      forecast.outputByNode[node.id] !== next.outputByNode[node.id] ||
      forecast.demandByNode[node.id] !== next.demandByNode[node.id] ||
      forecast.charge[node.id] !== next.charge[node.id] ||
      forecast.faults.includes(node.id) !== next.faults.includes(node.id)),
    lines: state.lines.filter(line => {
      const proposed = trial.state.lines.find(item => item.id === line.id)!
      return lineLoad(forecast,line.id) !== lineLoad(next,line.id) ||
        forecast.heat[line.id] !== next.heat[line.id] ||
        forecast.faults.includes(line.id) !== next.faults.includes(line.id) ||
        line.enabled !== proposed.enabled || line.capacity !== proposed.capacity ||
        line.protected !== proposed.protected || line.damaged !== proposed.damaged
    }),
  }
}

export function ForecastComparison({state, forecast, trial, lang, changes, locate, apply, close}: {
  state: State; forecast: Forecast; trial: Trial; lang: Language
  changes: ReturnType<typeof compareForecast>; locate: (item: Selection) => void
  apply: () => void; close: () => void
}) {
  const text = (key: Key) => t(lang,key)
  const next = trial.forecast
  const limit = tripThreshold(state.upgrades)
  return <section className="forecast-comparison" data-testid="forecast-comparison" aria-label={text('previewOrder')}>
    <div className="comparison-heading">
      <strong>{trial.label}</strong>
      <button type="button" className="outline" onClick={apply}>{text('applyOrder')}</button>
      <IconButton label={text('closePreview')} icon="close" onClick={close}/>
    </div>
    <p>{text('fuelRemaining')} <b data-testid="preview-fuel">{forecast.fuel} → {next.fuel}</b>
      <span> · {text('partsRemaining')} <b>{forecast.parts} → {next.parts}</b></span></p>
    {!changes.nodes.length && !changes.lines.length && <p>{text('noGridChanges')}</p>}
    <ul className="comparison-changes">
      {changes.nodes.map(node => {
        const before = forecast.powered.includes(node.id)
        const after = next.powered.includes(node.id)
        return <li key={node.id}><button className="text-button map-jump" onClick={() => locate(
          next.outageCause[node.id] ? outageSelection(state,next,node.id) : {type:'node',id:node.id}
        )}>
          <strong>{node.name[lang]}</strong>
          {node.demand && before !== after ? ` · ${text(before ? 'online' : 'offline')} → ${text(after ? 'online' : 'offline')}` : ''}
          {forecast.demandByNode[node.id] !== next.demandByNode[node.id] &&
            <small>{text('demand')} {forecast.demandByNode[node.id] ?? 0} → {next.demandByNode[node.id] ?? 0}</small>}
          {forecast.outputByNode[node.id] !== next.outputByNode[node.id] &&
            <small>{text('output')} {forecast.outputByNode[node.id] ?? 0} → {next.outputByNode[node.id] ?? 0}</small>}
          {forecast.charge[node.id] !== next.charge[node.id] &&
            <small>{text('stored')} {forecast.charge[node.id] ?? 0} → {next.charge[node.id] ?? 0}</small>}
          {next.outageCause[node.id] && <small>{outageText(state,next,node.id,lang)}</small>}
        </button></li>
      })}
      {changes.lines.map(line => {
        const heat = next.heat[line.id]
        const fault = next.faults.includes(line.id)
        return <li key={line.id}><button className="text-button map-jump" onClick={() => locate({type:'line',id:line.id})}>
          <strong>{lineName(line,state.nodes,lang)}</strong>
          <small className={fault || heat >= limit - 1 ? 'danger' : undefined}>
            {text('load')} {lineLoad(forecast,line.id)} → {lineLoad(next,line.id)}
            {' · '}{text('heat')} {forecast.heat[line.id]} → {heat}/{limit}
            {fault && ` · ${text(next.tripped.includes(line.id) ? 'trip' : 'needsRepair')}`}
          </small>
        </button></li>
      })}
    </ul>
  </section>
}

export function Operation(props: OperationProps) {
  const {state, lang, forecast, selection, setSelection, onChoice, onCommit, onUndo, onSave, onMenu, onSettings,
    onManual, onOp, trial, onPreview, onCancelPreview, tutorial, onTutorial, onDev, devEnabled} = props
  const text = (key: Key) => t(lang, key)
  const [tab, setTab] = useState<'map'|'nodes'|'lines'>('map')
  const [sidePanels, setSidePanels] = useState(true)
  const [mapFocus, setMapFocus] = useState<Selection>()
  useEffect(() => {
    if (trial) document.getElementById('grid-network')?.scrollIntoView({block:'start'})
  }, [trial])
  const objective = isScenario(state.scenario) ? SCENARIO_STORIES[state.scenario][state.chapter] : null
  const opening = state.scenario === 'demo' ? DEMO : objective
  const limit = shiftLimit(state)
  const chapter = CHAPTERS[state.chapter]
  const crisis = CRISES[state.crisis]
  const threatLine = crisis.threat?.kind === 'line'
    ? state.lines.find(line => line.id === crisis.threat!.target)
    : undefined
  const threatTarget = crisis.threat
    ? threatLine ? lineName(threatLine, state.nodes, lang) : nodeName(state.nodes, crisis.threat.target, lang)
    : ''
  const viewState = trial?.state ?? state
  const viewForecast = trial?.forecast ?? forecast
  const {nodes, lines} = useMemo(() => maps(viewState, viewForecast, lang), [viewState, viewForecast, lang])
  const changes = useMemo(() => compareForecast(state,forecast,trial), [state,forecast,trial])
  const changedNodes = new Set(changes.nodes.map(node => node.id))
  const changedLines = new Set(changes.lines.map(line => line.id))
  const proposed = state.choice == null ? null : crisis.choices[state.choice]
  const weather = chapter.weather === 'storm' || chapter.weather === 'rain' ? 'rain' : chapter.weather === 'snow' ? 'snow' : undefined
  const selectedStyle = (item: Selection) => item.type === selection?.type && item.id === selection.id
  const panelLabel = text(sidePanels ? 'hidePanels' : 'showPanels')
  const stages = [0,1,2,3]

  const tip = tutorial ? firstShiftTip(state) : undefined
  const available = availableSupplies(state)
  const startupPending = state.status === 'playing' && trainingStartupPending(state,forecast)
  const fatal = state.status === 'playing' && lossReason(state, forecast)
  function inspect(item: Selection) {
    setSelection(item)
    if (window.matchMedia('(max-width: 580px)').matches) document.getElementById('equipment')?.scrollIntoView({block:'start'})
  }
  function locate(item: Selection) {
    setTab('map')
    setMapFocus({...item})
    setSelection(item)
    document.getElementById('grid-network')?.scrollIntoView({block:'start'})
  }
  const resources: {icon: string; key: Key; hint: Key; value: string | number; danger?: boolean}[] = [
    {icon:'source', key:'energy', hint:'energyHint', value: trial && (forecast.supplied !== viewForecast.supplied || forecast.demand !== viewForecast.demand)
      ? `${forecast.supplied}/${forecast.demand} → ${viewForecast.supplied}/${viewForecast.demand}` : `${forecast.supplied} / ${forecast.demand}`},
    {icon:'fuel', key:'fuel', hint:'fuelHint', value:available.fuel, danger:available.fuel <= 2},
    {icon:'parts', key:'parts', hint:'partsHint', value:available.parts},
    {icon:'actions', key:'actions', hint:'actionsHint', value:available.actions},
    {icon:'stability', key:'stability', hint:'stabilityHint', value:percent(state.stability), danger:state.stability < 35},
    {icon:'trust', key:'trust', hint:'trustHint', value:percent(state.trust)},
  ]

  return <main className={`operation ${sidePanels ? '' : 'minimal'}`}>
    <header className="dispatch-header">
      <button className="dispatch-brand" onClick={onMenu} aria-label={text('menu')}><Logo/><span>BLACKOUT<b>72</b></span></button>
      <div className="dispatch-time">
        <div><small>{text('elapsed')}</small><strong>{pad(state.turn * 3)}<i>{text('hour')}</i></strong></div>
        <div><small>{state.scenario === 'demo' ? DEMO.title[lang] : text('untilRescue')}</small><strong>{pad((limit - state.turn) * 3)}<i>{text('hour')}</i></strong></div>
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
          <h1>{(opening ?? chapter).title[lang]}</h1>
          <p>{(opening ?? chapter).brief[lang]}</p>
        </div>
        {state.scenario !== 'demo' && <section className="mission-objectives">
          <h2 className="panel-title">{text('objectives')}</h2>
          <ul>
            {chapter.objectives.map(goal => <li key={goal.en}>{goal[lang]}</li>)}
            {objective && <li data-testid="scenario-objective">
              {nodeName(state.nodes, objective.site, lang)} · {state.sectorStats[objective.site]}/{scenarioQuota}
              {lang === 'ru' ? ' смен с питанием' : ' shifts powered'}
              {state.chapter < 3 && (lang === 'ru' ? objective.reward === 'fuel' ? ' · +2 топлива в новом секторе'
                : ' · +1 запчасть в новом секторе' : objective.reward === 'fuel' ? ' · +2 fuel next sector' : ' · +1 spare part next sector')}
            </li>}
          </ul>
        </section>}
        <section className="radio-card">
          <h2 className="panel-title"><Icon name="comms"/>{text('incident')}</h2>
          <h3>{crisis.title[lang]}</h3>
          <p>{proposed ? proposed.label[lang] : crisis.description[lang]}</p>
          {crisis.threat && <p className="radio-threat"><Icon name={forecast.threats.length ? 'alert' : 'check'}/>{forecast.threats.length ? text('threat') : (lang === 'ru' ? 'Угроза снята' : 'Threat contained')} · {threatTarget}</p>}
          <button type="button" className="radio-button" data-testid="review-transmission" onClick={onChoice}>
            {text(proposed ? 'changeChoice' : 'choice')}<Icon name="next"/>
          </button>
        </section>
        <section className="journal">
          <h2 className="panel-title">{text('journal')}</h2>
          {state.log.length === 0 ? <p>{text('noLog')}</p> : <ol>{state.log.slice(0, 4).map((entry,i) => <li key={`${i}-${entry.en}`}>{entry[lang]}</li>)}</ol>}
        </section>
      </aside>

      <section className="network-panel" id="grid-network" aria-label={text('network')}>
        <div className="network-toolbar">
          <h2><Icon name="link"/>{text('network')}</h2>
          <div className="tab-buttons" aria-label={text('map')}>
            {(['map','nodes','lines'] as const).map(item =>
              <button type="button" key={item} data-testid={`tab-${item}`} aria-pressed={(trial ? 'map' : tab) === item} disabled={Boolean(trial)} onClick={() => setTab(item)}>
                {text(item === 'map' ? 'tabMap' : item === 'nodes' ? 'tabObjects' : 'tabLines')}
              </button>)}
          </div>
        </div>
        {tip && state.status === 'playing' &&
          <section className="tutorial" data-testid="tutorial">
            <div><strong>{text('tutorial')}</strong><p>{text(tip.key)}</p></div>
            <div className="tutorial-buttons">
              {tip.target && <button className="outline" onClick={() => tip.target && inspect(tip.target)}>{text('showEquipment')}</button>}
              {tip.key === 'tutorial4' && <button className="outline" onClick={onChoice}>{text('choice')}</button>}
              <button type="button" className="text-button" onClick={onTutorial}>{text(state.turn > 0 ? 'endTutorial' : 'skip')}</button>
            </div>
          </section>}
        {trial && <ForecastComparison state={state} forecast={forecast} trial={trial} lang={lang}
          changes={changes} locate={locate} apply={() => onOp(trial.op)} close={onCancelPreview}/>}
        {(trial || tab === 'map') && <GridMap key={state.chapter} mapFocus={mapFocus}
          changedNodes={trial ? changedNodes : undefined} changedLines={trial ? changedLines : undefined} nodes={nodes} lines={lines} size={chapter.size} chapter={state.chapter}
          selection={selection} onSelect={inspect} mapLabel={text('map')} zoomIn={text('zoomIn')}
          zoomOut={text('zoomOut')} zoomReset={text('zoomReset')} north={text('north')} weather={weather}/>}
        {!trial && tab === 'nodes' && <div className="network-list" data-testid="object-list">
          {nodes.map(node => <button type="button" key={node.id} aria-pressed={selectedStyle({type:'node',id:node.id})}
            onClick={() => inspect({type:'node',id:node.id})}>
            <Icon name={node.symbol}/><strong>{node.label}</strong><span>{node.detail}</span>
          </button>)}
        </div>}
        {!trial && tab === 'lines' && <div className="network-list" data-testid="cable-list">
          {lines.map(line => <button type="button" key={line.id} data-testid={`cable-${line.id}`}
            aria-pressed={selectedStyle({type:'line',id:line.id})} onClick={() => inspect({type:'line',id:line.id})}>
            <Icon name={line.state === 'broken' || line.state === 'threat' ? 'alert' : 'link'}/><strong>{line.label}</strong>
            <span>{line.state === 'broken' ? text('damaged') : line.state === 'open' ? text('lineOpen') : `${line.load}/${line.capacity} · ${text('heat')} ${line.heat}`}</span>
          </button>)}
        </div>}
        {(trial || tab === 'map') && <div className="map-legend" aria-label={text('legend')}>
          <span><i className="energized"/>{text('online')}</span>
          <span><i className="idle"/>{text('offline')}</span>
          <span><i className="alert"/>{text('threat')}</span>
        </div>}
      </section>

      <Inspect state={state} forecast={forecast} selection={selection} lang={lang} onOp={onOp} onPreview={onPreview} trial={trial} locate={locate}/>
    </div>
    {startupPending && <p className="fatal-forecast" data-testid="demo-startup">
      <Icon name="source"/>{text('demoStartupPending')}
    </p>}
    {fatal && <p className="fatal-forecast" role="status"><Icon name="alert"/>
      {lang === 'ru' ? 'При таком плане операция закончится. ' : 'This plan ends the operation. '}{fatal[lang]}</p>}
    <footer className="command-bar">
      <div className="turn-segment"><strong>{text('turn')} <span>{pad(Math.min(limit,state.turn + 1))}</span>/{limit}</strong>
        <div className="turn-ticks" aria-hidden="true">{Array.from({length:limit}, (_,i) => <i key={i} className={i < state.turn ? 'done' : i === state.turn ? 'current' : ''}/>)}</div>
      </div>
      <div className="command-actions">
        {state.scenario !== 'demo' && <button type="button" className="outline save-button" data-testid="manual-save" onClick={onSave}>{text('save')}</button>}
        <button type="button" className="outline" data-testid="undo" disabled={!state.undoStack.length || state.status !== 'playing'} onClick={onUndo}><Icon name="undo"/>{text('undo')}</button>
        <button type="button" className="primary" data-testid="commit" disabled={startupPending || Boolean(trial) || state.status !== 'playing'} title={text(startupPending ? 'demoStartupPending' : 'confirmTurnHint')} onClick={onCommit}>
          {text('confirmTurn')}<Icon name="next"/>
        </button>
      </div>
    </footer>
  </main>
}
