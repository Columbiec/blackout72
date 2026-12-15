import {blank} from './night/state'
import {
  ACHIEVEMENTS,
  CHAPTERS,
  CRISES,
  DIFFICULTIES,
  UPGRADE_OFFERS,
  makeChapter,
  type Chapter,
  type LineSpec,
  type NodeSpec,
  type RadioMemory,
  type Text,
} from './content'
import { configureOpening, isScenario, scenarioQuota, scenarioReward, SCENARIO_STORIES, type ScenarioId } from './scenarios'
import { simulateNetwork, type Forecast, type StabilityChange } from './simulation'

export type { Forecast } from './simulation'
export type Mode = 'campaign' | 'crisis'
export type Difficulty = 'easy' | 'normal' | 'hard'
export type Node = NodeSpec & {
  active: boolean
  rotation: number
  priority: number
  charge: number
  batteryMode: 'auto' | 'hold' | 'discharge'
  damaged: boolean
  protected: boolean
}
export type Line = LineSpec & {
  damaged: boolean
  heat: number
  protected: boolean
}
export type Op =
  | {
      type:
        | 'toggle'
        | 'rotate'
        | 'repair'
        | 'priority'
        | 'start'
        | 'battery'
        | 'upgrade'
        | 'protect'
        | 'crew'
      id: string
    }
  | { type: 'choice'; index: number }

export interface GameSettings {
  mode: Mode
  seed: number
  difficulty: Difficulty
  scenario?: ScenarioId | 'demo'
}
interface Resources {
  fuel?: number
  parts?: number
  stability?: number
  trust?: number
}
interface Pending extends Resources {
  turn: number
  repair?: string
}
interface Run extends GameSettings {
  chapter: number
  turn: number
  status: 'playing' | 'upgrade' | 'won' | 'lost'
  fuel: number
  parts: number
  actions: number
  stability: number
  trust: number
  nodes: Node[]
  lines: Line[]
  crisis: string
  choice: number | null
  upgrades: string[]
  achievements: string[]
  log: Text[]
  decisions: Text[]
  reason: Text | null
  hospitalOut: number
  pending: Pending[]
  radioMemory?: RadioMemory[]
  scenarioMilestones?: number
  lastPowered: string[]
  servedIds: string[]
  stats: {
    served: number
    energy: number
    fuel: number
    accidents: number
    repairs: number
    reinforced: number
  }
  sectorStats: {
    accidents: number
    hospital: number
    water: number
    radio: number
    perfect: number
    fuel: number
    shields: number
    radar: number
  }
}
export interface State extends Run {
  night?: import("./night/state").Night
  chapterStart: Run
  undoStack: Run[]
  tutorialDismissed?: boolean
}

const tr = (ru: string, en: string): Text => ({ ru, en })
const clamp = (n: number) => Math.max(0, Math.min(100, n))
const cap = (current: number, minimum: number) =>
  Math.max(minimum, Math.min(current, minimum + 4))
const zero = () => ({
  accidents: 0,
  hospital: 0,
  water: 0,
  radio: 0,
  perfect: 0,
  fuel: 0,
  shields: 0,
  radar: 0,
})
const phaseActions = (run: Run, turn: number) =>
  3 + Number(run.difficulty === 'easy') + Number(run.upgrades.includes('mobile') && turn % 2 === 0)
const maxBattery = (node: NodeSpec, upgrades: string[]) =>
  (node.capacity ?? 5) + (upgrades.includes('battery') ? 3 : 0)

function snapshot(state: Run | State): Run {
  const { chapterStart, undoStack, tutorialDismissed, night, ...run } = state as State
  void night
  void chapterStart
  void undoStack
  void tutorialDismissed
  return {
    ...run,
    nodes: run.nodes.map((node) => ({ ...node })),
    lines: run.lines.map((line) => ({ ...line })),
    upgrades: [...run.upgrades],
    log: [...run.log],
    decisions: [...run.decisions],
    pending: [...run.pending],
    stats: { ...run.stats },
    sectorStats: { ...run.sectorStats },
  }
}

function mix(input: number) {
  let n = input >>> 0
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}

function sectorSpec(run: Run, chapter: number) {
  const spec = makeChapter(chapter, run.seed, run.mode)
  if (chapter === 0 && run.scenario) configureOpening(spec, run.scenario)
  return spec
}

function chooseCrisis(spec: Chapter, run: Run) {
  if (run.mode === 'campaign' && !run.scenario && run.radioMemory) {
    switch (run.turn) {
      case 4: return 'pump-kit'
      case 7: return run.radioMemory.includes('pump-kit') ? 'pump-ready' : 'pump-wait'
      case 14: return 'relay-team'
      case 21: return run.radioMemory.includes('relay-team') ? 'relay-ready' : 'relay-alone'
    }
  }
  return spec.schedule[run.turn % 6][0]
}

export const shiftLimit = (settings: GameSettings) => settings.scenario === 'demo' ? 3 : 24

function prepareSector(previous: Run, chapter: number, turn: number): State {
  const spec = sectorSpec(previous, chapter)
  const difficulty = DIFFICULTIES[previous.difficulty]
  const reward = isScenario(previous.scenario)
    ? scenarioReward(previous.scenario, previous.scenarioMilestones ?? 0, chapter)
    : undefined
  const has = (id: string) => previous.upgrades.includes(id)
  const nodes: Node[] = spec.nodes.map((node) => ({
    ...node,
    ...(node.kind === 'battery'
      ? { capacity: maxBattery(node, previous.upgrades) }
      : {}),
    ...(node.kind === 'reserve' && has('reserve')
      ? { output: (node.output ?? 5) + 2 }
      : {}),
    ...(node.kind === 'housing' && has('lighting')
      ? { demand: Math.max(1, (node.demand ?? 2) - 1) }
      : {}),
    active: node.active ?? node.kind !== 'reserve',
    rotation: node.rotation ?? 0,
    priority: node.priority ?? 1,
    charge:
      node.kind === 'battery'
        ? Math.min(maxBattery(node, previous.upgrades), chapter > 0 ? 2 : 1)
        : 0,
    batteryMode: 'auto',
    damaged: false,
    protected: false,
  }))
  const lines: Line[] = spec.lines.map((line) => ({
    ...line,
    capacity:
      line.capacity +
      Number(has('reinforcement') && line.id === 'hospital-feed') * 2,
    damaged: line.damaged ?? false,
    heat: line.heat ?? 0,
    protected: false,
  }))
  const state: Run = {
    ...previous,
    chapter,
    turn,
    status: 'playing',
    nodes,
    lines,
    fuel:
      cap(previous.fuel, Math.max(1, spec.fuel + difficulty.fuel)) +
      (has('fuel') ? 3 : 0) + (reward === 'fuel' ? 2 : 0),
    parts:
      cap(previous.parts, Math.max(1, spec.parts + difficulty.parts)) +
      (has('warehouse') ? 2 : 0) + (reward === 'parts' ? 1 : 0),
    actions: phaseActions(previous, turn),
    choice: null,
    crisis: chooseCrisis(spec, {...previous, turn}),
    pending: previous.pending.filter((event) => !event.repair),
    lastPowered: [],
    sectorStats: zero(),
    reason: null,
  }
  applyPending(state)
  if (state.stability === 0) {
    state.status = 'lost'
    state.reason = tr(
      'Отложенные последствия кризиса обрушили стабильность.',
      'The delayed effects of a crisis collapsed stability.',
    )
  }
  return { ...state, chapterStart: snapshot(state), undoStack: [] }
}

export function newGame(settings: GameSettings): State {
  return prepareSector(
    {
      ...settings,
      seed: settings.seed >>> 0,
      chapter: 0,
      turn: 0,
      status: 'playing',
      fuel: 0,
      parts: 0,
      actions: 3,
      stability: clamp(
        100 +
          DIFFICULTIES[settings.difficulty].stability +
          (settings.mode === 'crisis' ? (mix(settings.seed) % 7) - 3 : 0),
      ),
      trust: 62,
      hospitalOut: 0,
      nodes: [],
      lines: [],
      crisis: '',
      choice: null,
      upgrades: [],
      achievements: [],
      log: [],
      decisions: [],
      radioMemory: [],
      ...(isScenario(settings.scenario) ? { scenarioMilestones: 0 } : {}),
      reason: null,
      pending: [],
      lastPowered: [],
      servedIds: [],
      stats: {
        served: 0,
        energy: 0,
        fuel: 0,
        accidents: 0,
        repairs: 0,
        reinforced: 0,
      },
      sectorStats: zero(),
    },
    0,
    0,
  )
}

function economy(state: Run, effect: Resources) {
  state.fuel = Math.max(0, state.fuel + (effect.fuel ?? 0))
  state.parts = Math.max(0, state.parts + (effect.parts ?? 0))
  state.stability = clamp(state.stability + (effect.stability ?? 0))
  state.trust = clamp(state.trust + (effect.trust ?? 0))
}

function repair(state: Run, id: string) {
  const line = state.lines.find((entry) => entry.id === id)
  const node = state.nodes.find((entry) => entry.id === id)
  if (line) {
    line.damaged = false
    line.enabled = true
    line.heat = 0
  }
  if (node) node.damaged = false
  state.stats.repairs++
}

function describeDelivery(effect: Resources): Text {
  const values = [
    [effect.fuel, 'топливо', 'fuel'], [effect.parts, 'запчасти', 'parts'],
    [effect.stability, 'стабильность', 'stability'], [effect.trust, 'доверие', 'trust'],
  ] as const
  const format = (lang: 1 | 2) => values.filter(([n]) => n).map(row =>
    `${row[lang]} ${row[0]! > 0 ? '+' : ''}${row[0]}`).join(', ')
  return tr(format(1), format(2))
}

function applyPending(state: Run, atTurn = state.turn, onStability?: (amount: number) => void) {
  for (const effect of state.pending.filter(
    (effect) => effect.turn <= atTurn,
  )) {
    if (effect.repair) {
      repair(state, effect.repair)
      state.log.unshift(
        tr('Бригада вернула участок в строй.', 'Crew restored the equipment.'),
      )
    } else {
      const before = state.stability
      economy(state, effect)
      onStability?.(state.stability - before)
      const changes = describeDelivery(effect)
      state.log.unshift(
        tr(
          'По прошлой заявке · ' + changes.ru,
          'Earlier request · ' + changes.en,
        ),
      )
    }
  }
  state.pending = state.pending.filter((effect) => effect.turn > atTurn)
}

function affordable(
  state: State,
  fuel: number,
  parts: number,
  actions: number,
) {
  const available = availableSupplies(state)
  return available.fuel >= fuel && available.parts >= parts && available.actions >= actions
}

export function hasSwitchablePort(state: State, id: string) {
  return state.lines.some(line => (line.a === id && line.aPort !== undefined) ||
    (line.b === id && line.bPort !== undefined))
}

export function availableSupplies(state: State) {
  const choice = state.choice === null ? undefined : CRISES[state.crisis].choices[state.choice]
  return {
    actions: state.actions + Math.min(0, choice?.actions ?? 0),
    parts: state.parts + Math.min(0, choice?.parts ?? 0),
    fuel: state.fuel + Math.min(0, choice?.fuel ?? 0),
  }
}

function canChoose(state: State, index: number) {
  const choice = CRISES[state.crisis].choices[index]
  return Boolean(choice && state.fuel >= -(choice.fuel ?? 0) &&
    state.parts >= -(choice.parts ?? 0) && state.actions >= -(choice.actions ?? 0))
}

export function requiresChoice(state: State) {
  return state.status === 'playing' && state.choice === null &&
    CRISES[state.crisis].choices.some((_, index) => canChoose(state, index))
}

export const locked = (state:State) => !!state.night && !state.night.stages[state.chapter].done
export function perform(state: State, op: Op): State {
  if (locked(state)) return state
  if (state.status !== 'playing') return state
  const run = snapshot(state)
  const result = () => ({ ...state, ...run, undoStack: [...state.undoStack.slice(-39), snapshot(state)] })
  if (op.type === 'choice') {
    if (state.choice === op.index) return state
    if (!canChoose(state, op.index)) return state
    run.choice = op.index
    return result()
  }
  const node = run.nodes.find((entry) => entry.id === op.id)
  const line = run.lines.find((entry) => entry.id === op.id)
  const equipment = node ?? line
  const has = (id: string) => state.upgrades.includes(id)
  let actions = 1
  let parts = 0
  switch (op.type) {
    case 'toggle':
      if (!line || line.damaged) return state
      line.enabled = !line.enabled
      break
    case 'rotate':
      if (node?.kind !== 'junction' || node.damaged || !hasSwitchablePort(state, node.id)) return state
      node.rotation = (node.rotation + 1) % 4
      break
    case 'repair':
      if (!equipment?.damaged || run.pending.some(effect => effect.repair === op.id)) return state
      parts = has('recovery') ? 1 : 2
      repair(run, op.id)
      break
    case 'crew':
      if (
        !equipment?.damaged ||
        run.pending.some((effect) => effect.repair === op.id) ||
        state.turn % 6 === 5
      )
        return state
      parts = 1
      run.pending.push({ turn: run.turn + 1, repair: op.id })
      break
    case 'priority':
      if (!node?.demand) return state
      actions = 0
      node.priority = (node.priority + 1) % 4
      break
    case 'start':
      if (
        (node?.kind !== 'generator' && node?.kind !== 'reserve') ||
        node.damaged
      )
        return state
      node.active = !node.active
      break
    case 'battery':
      if (node?.kind !== 'battery' || node.damaged) return state
      actions = 0
      node.batteryMode =
        node.batteryMode === 'auto'
          ? 'hold'
          : node.batteryMode === 'hold'
            ? 'discharge'
            : 'auto'
      break
    case 'upgrade':
      if (!line || line.damaged || line.capacity >= 8) return state
      actions = 2
      parts = 3
      line.capacity = Math.min(8, line.capacity + 2)
      line.heat = 0
      run.stats.reinforced++
      break
    case 'protect':
      if (!equipment || equipment.protected || equipment.damaged) return state
      parts = 1
      equipment.protected = true
      break
  }
  if (!affordable(state, 0, parts, actions)) return state
  run.actions -= actions
  run.parts -= parts
  return result()
}

export const undo = (state: State): State => {
  const previous = state.undoStack.at(-1)
  if (!previous || state.status !== 'playing') return state
  return {
    ...state,
    ...snapshot(previous),
    chapterStart: state.chapterStart,
    undoStack: state.undoStack.slice(0, -1),
  }
}

export function retryChapter(state: State): State {
  const start = snapshot(state.chapterStart)
  const next: State = { ...state, ...start, undoStack: [] }
  if(state.night) next.night = {history:state.night.history.slice(0,start.turn),seen:start.turn,stages:state.night.stages.map((s,i)=>i===start.chapter?blank():s)}
  return next
}

export function demandAfterChoice(node: Node, delta: number, upgrades: string[]) {
  const extra = node.kind === 'radio' && upgrades.includes('radio') ? Math.min(0, delta) : delta
  return Math.max(1, (node.demand ?? 0) + extra)
}

function resolve(state: State) {
  const run = snapshot(state)
  const event = CRISES[state.crisis]
  const selected = run.choice === null ? undefined : event.choices[run.choice]
  const has = (id: string) => state.upgrades.includes(id)
  const threats: string[] = []
  const shielded: string[] = []
  const stabilityChanges: StabilityChange[] = []
  const explain = (label: Text, amount: number) => {
    if (amount) stabilityChanges.push({ label, amount })
  }
  const threat = event.threat
  if (threat) {
    const target =
      run.lines.find((line) => line.id === threat.target) ??
      run.nodes.find((node) => node.id === threat.target)
    if (target && !target.damaged) {
      const radar = has('radar') && run.sectorStats.radar === 0
      if (
        selected?.cancelThreat ||
        target.protected ||
        (has('radio') && target.id === 'radio') ||
        selected?.shield === target.id ||
        (has('substation') && 'kind' in target && target.kind === 'junction')
      ) {
        shielded.push(target.id)
        if (selected?.shield === target.id) target.protected = true
      } else if (radar) {
        run.sectorStats.radar = 1
        shielded.push(target.id)
      } else if (threat.kind === 'power') {
        threats.push(target.id)
        const node = run.nodes.find((entry) => entry.id === target.id)
        if (node)
          node.output = Math.max(0, (node.output ?? 0) - (threat.amount ?? 3))
      } else {
        threats.push(target.id)
        target.damaged = true
        if ('enabled' in target) target.enabled = false
      }
    }
  }
  if (selected) {
    run.fuel += selected.requirePowered
      ? Math.min(0, selected.fuel ?? 0)
      : (selected.fuel ?? 0)
    run.parts += selected.requirePowered
      ? Math.min(0, selected.parts ?? 0)
      : (selected.parts ?? 0)
    for (const [effect, key] of [
      [selected.demand, 'demand'],
      [selected.output, 'output'],
    ] as const) {
      const node = run.nodes.find((entry) => entry.id === effect?.target)
      if (node && effect)
        node[key] = key === 'demand'
          ? demandAfterChoice(node, effect.delta, state.upgrades)
          : Math.max(0, (node.output ?? 0) + effect.delta)
    }
  }
  if (has('fuse')) {
    const hot = run.lines.find(
      (line) => line.heat >= 2 && !line.damaged && line.enabled,
    )
    if (hot && state.turn % 2 === 0) hot.protected = true
  }

  if(locked(state)&&isScenario(state.scenario)){
    const target=SCENARIO_STORIES[state.scenario][state.chapter].site
    const site=run.nodes.find(n=>n.id===target)
    if(site)site.damaged=true
  }
  const network = simulateNetwork(
    { ...state, fuel: run.fuel },
    run.nodes,
    run.lines,
    selected?.suspend,
  )
  run.fuel -= network.fuelSpent
  const awake = (id: string) => network.powered.includes(id)
  if (selected) {
    if (!selected.requirePowered || awake(selected.requirePowered)) {
      const before = run.stability
      economy(run, {
        ...selected,
        fuel: selected.requirePowered ? Math.max(0, selected.fuel ?? 0) : 0,
        parts: selected.requirePowered ? Math.max(0, selected.parts ?? 0) : 0,
      })
      explain(event.title, run.stability - before)
      if (selected.remember) run.radioMemory = [...new Set([...(run.radioMemory ?? []), selected.remember])]
      if (selected.delayed)
        run.pending.push({
          ...selected.delayed,
          turn: run.turn + selected.delayed.in,
        })
    } else {
      const node = run.nodes.find(entry => entry.id === selected.demand?.target)
      if (node) node.demand = state.nodes.find(entry => entry.id === node.id)!.demand
      const before = run.stability
      economy(run, { stability: -3, trust: -2 })
      explain(tr('Заявка сорвалась без питания', 'Request failed without power'), run.stability - before)
    }
  } else {
    economy(run, { trust: -2 })
  }

  const critical =
    awake('hospital') && awake('water') && (run.chapter < 3 || awake('radio'))
  const missed = (id: string) =>
    !awake(id) && run.nodes.some((node) => node.id === id)
  const failurePenalty =
    state.difficulty === 'hard' ? 3 : state.difficulty === 'easy' ? 1 : 2
  const coverage = network.demand
    ? network.supplied / network.demand
    : 1
  const beforeNetwork = run.stability
  const firstNetworkChange = stabilityChanges.length
  const outage = (id: string, penalty: number) => {
    const node = run.nodes.find(entry => entry.id === id)
    if (node && missed(id)) explain(tr(
      `${node.name.ru} без питания`, `${node.name.en} without power`,
    ), -penalty)
  }
  outage('hospital', 5 + state.hospitalOut * 2)
  outage('water', 4)
  outage('housing', 2)
  if (run.chapter > 0) {
    outage('radio', 2)
    outage('shelter', 1)
  }
  const warehouseFuel = !awake('warehouse')
    ? 0
    : has('warehouse')
      ? Number(run.turn % 2 === 0)
      : Number(run.turn % 3 === 1)
  const allServed = network.demand > 0 && network.supplied >= network.demand
  const attrition =
    state.difficulty === 'hard' ? 5 : state.difficulty === 'easy' ? 1 : 2
  const promise=state.night?.stages[state.chapter].reply
  if(promise && isScenario(state.scenario)) {
    const promised=promise===1?SCENARIO_STORIES[state.scenario][state.chapter].site:'housing'
    if(awake(promised))explain(tr('Диспетчер сдержал обещание','Dispatch kept its promise'),1)
  }
  explain(tr('Давление смены', 'Shift pressure'), -attrition)
  explain(tr('Критические службы работают', 'Critical services powered'), critical ? 2 : 0)
  explain(tr('Весь спрос покрыт', 'All demand met'), allServed ? 1 : 0)
  explain(tr('Спрос покрыт частично', 'Unmet demand'), coverage < 1 ? -2 : 0)
  explain(tr('Отключения от перегрева', 'Thermal trips'), -network.tripped.length * failurePenalty)
  explain(tr('Неприкрытая угроза', 'Unprotected threat'), -threats.length * 2)
  const stability = stabilityChanges.slice(firstNetworkChange).reduce((sum, change) => sum + change.amount, 0)
  economy(run, {
    stability,
    trust:
      (awake('housing') ? 1 : -2) +
      (awake('radio') ? 1 : 0) -
      Number(missed('hospital')) -
      (coverage < 0.7 ? 1 : 0),
    fuel: warehouseFuel,
    parts:
      awake('warehouse') &&
      (run.turn % 2 === 1 || run.trust >= 85)
        ? 1
        : 0,
  })
  explain(tr('Предел шкалы 0–100%', '0–100% limit'), run.stability - beforeNetwork - stability)
  if (run.turn % 6 === 4 && run.trust >= 78) economy(run, { fuel: 1, parts: 1 })
  const faults = [...network.tripped, ...threats.filter(id =>
    run.lines.some(line => line.id === id && line.damaged) ||
    run.nodes.some(node => node.id === id && node.damaged))]
  for (const line of run.lines) {
    line.protected = false
    line.heat = network.heat[line.id]
    if (network.tripped.includes(line.id)) {
      line.damaged = true
      line.enabled = false
    }
  }
  for (const node of run.nodes) {
    const original = state.nodes.find((entry) => entry.id === node.id)!
    node.protected = false
    node.output = original.output
    node.charge = network.charge[node.id] ?? node.charge
  }
  // At a sector handover, deliveries arrive after the next crew restocks.
  if ((state.turn + 1) % 6 !== 0 || state.turn === 23) {
    applyPending(run, state.turn + 1, amount => explain(tr('Отложенные последствия', 'Delayed effects'), amount))
  }
  const forecast: Forecast = {
    ...network,
    fuel: run.fuel,
    stability: run.stability,
    stabilityChanges,
    trust: run.trust,
    threats, faults, parts: run.parts,
  }
  return { run, forecast, shielded, selected }
}

export const predict = (state: State): Forecast => resolve(state).forecast

function achievements(run: Run, forecast: Forecast, chapterEnd: boolean) {
  const stats = run.sectorStats
  const results: Record<string, boolean> = {
    'first-light': run.stats.served > 0,
    survivor: run.status === 'won',
    confidence: run.trust > 80,
    'no-sparks': chapterEnd && stats.accidents === 0,
    'last-reserve': forecast.batteryServed.some((id) =>
      ['hospital', 'water', 'radio'].includes(id),
    ),
    engineer: run.stats.reinforced >= 2,
    'continuous-radio': chapterEnd && stats.radio === 6,
    'perfect-shift': chapterEnd && stats.perfect === 6,
    medic: chapterEnd && stats.hospital === 6,
    waterworks: chapterEnd && stats.water >= 5,
    salvage: run.stats.repairs >= 4,
    stormproof: stats.shields >= 2,
    'full-grid': forecast.demand > 0 && forecast.demand === forecast.supplied,
    comeback:
      run.stability >= 60 &&
      run.log.some((text) => text.en === 'City stability fell below 35.'),
    frugal: chapterEnd && stats.fuel <= 6,
  }
  run.achievements = [
    ...new Set([
      ...run.achievements,
      ...ACHIEVEMENTS.filter((item) => results[item.id]).map((item) => item.id),
    ]),
  ]
}

export function lossReason(state: State, forecast: Forecast): Text | null {
  if (forecast.stability === 0)
    return tr('Стабильность города — 0%.', 'City stability is at zero.')
  if (state.hospitalOut >= 2 && !forecast.powered.includes('hospital'))
    return tr('Больница без света девять часов подряд.', 'The hospital is without power for nine hours in a row.')
  if (state.turn === 23) {
    const missing = state.nodes.filter(node =>
      ['hospital', 'water', 'radio'].includes(node.id) && !forecast.powered.includes(node.id))
    if (missing.length) return tr(
      `Без питания к прибытию спасателей: ${missing.map(node => node.name.ru).join(', ')}.`,
      `Without power at rescue: ${missing.map(node => node.name.en).join(', ')}.`,
    )
  }
  return null
}

export function trainingStartupPending(state: State, forecast: Forecast) {
  return state.scenario === 'demo' && state.turn === 0 &&
    (!forecast.powered.includes('hospital') || !forecast.powered.includes('water'))
}

export function commit(state: State): State {
  if (locked(state) || state.status !== 'playing' || requiresChoice(state)) return state
  const { run, forecast, shielded, selected } = resolve(state)
  if (trainingStartupPending(state, forecast)) return state
  const awake = (id: string) => forecast.powered.includes(id)
  const failures = forecast.faults.length
  run.stats.served += forecast.powered.length
  run.stats.energy += forecast.supplied
  run.stats.fuel += forecast.fuelSpent
  run.stats.accidents += failures
  run.lastPowered = forecast.powered
  run.servedIds = [...new Set([...run.servedIds, ...forecast.powered])]
  run.sectorStats.accidents += failures
  run.sectorStats.fuel += forecast.fuelSpent
  run.sectorStats.shields += shielded.length
  run.sectorStats.hospital += Number(awake('hospital'))
  run.sectorStats.water += Number(awake('water'))
  run.sectorStats.radio += Number(awake('radio'))
  run.sectorStats.perfect += Number(
    awake('hospital') && awake('water') && awake('radio'),
  )
  run.hospitalOut =
    awake('hospital') || !run.nodes.some((node) => node.kind === 'hospital')
      ? 0
      : run.hospitalOut + 1
  run.turn++
  run.log.unshift(
    tr(
      `${run.turn * 3} ч · С питанием ${forecast.powered.length} из ${run.nodes.filter(node => node.demand).length}. Новых аварий — ${failures}.`,
      `Hour ${run.turn * 3}. Sites powered: ${forecast.powered.length}. Faults: ${failures}.`,
    ),
  )
  if (run.stability < 35 && state.stability >= 35)
    run.log.unshift(
      tr('Стабильность города упала ниже 35.', 'City stability fell below 35.'),
    )
  if (selected?.requirePowered && !awake(selected.requirePowered)) {
    const site = run.nodes.find(node => node.id === selected.requirePowered)
    if (site) run.log.unshift(tr(
      `${site.name.ru} без питания. Заявку выполнить не удалось: стабильность −3, доверие −2.`,
      `${site.name.en} had no power. Request unfulfilled: stability −3, trust −2.`,
    ))
  }
  if (selected) {
    const title = CRISES[state.crisis].title
    run.decisions.unshift(
      tr(
        `${run.turn * 3} ч · ${title.ru} — ${selected.label.ru}`,
        `H${run.turn * 3} · ${title.en} — ${selected.label.en}`,
      ),
    )
  }
  run.reason = lossReason(state, forecast)
  if (run.reason) run.status = 'lost'
  else if (run.turn === shiftLimit(run)) run.status = 'won'
  else if (run.turn % 6 === 0) run.status = 'upgrade'
  if (isScenario(run.scenario) && (run.status === 'upgrade' || run.status === 'won')) {
    const objective = SCENARIO_STORIES[run.scenario][run.chapter]
    if (run.sectorStats[objective.site] >= scenarioQuota) {
      run.scenarioMilestones = (run.scenarioMilestones ?? 0) | (1 << run.chapter)
      run.log.unshift(tr(`Задача выполнена · ${objective.title.ru}.`, `Objective met · ${objective.title.en}.`))
    } else {
      run.log.unshift(tr(`Задача сорвалась · ${objective.title.ru}.`, `Objective missed · ${objective.title.en}.`))
    }
  }
  if (run.scenario !== 'demo') achievements(run, forecast, run.status === 'upgrade' || run.status === 'won')

  if (run.status === 'playing') {
    const spec = sectorSpec(run, run.chapter)
    run.crisis = chooseCrisis(spec, run)
    run.choice = null
    run.actions = phaseActions(run, run.turn)
  }
  const next:State = { ...state, ...run, undoStack: [] }
  if(state.night)next.night={...state.night,history:[...state.night.history,forecast.powered]}
  return next
}

export function options(state: State): string[] {
  if (state.status !== 'upgrade') return []
  const pool = UPGRADE_OFFERS[state.chapter].filter(
    (id) => !state.upgrades.includes(id),
  )
  const offset =
    state.mode === 'campaign'
      ? 0
      : mix(state.seed + state.chapter) % pool.length
  return [...pool.slice(offset), ...pool.slice(0, offset)].slice(0, 3)
}

export function selectUpgrade(state: State, id: string): State {
  if (!options(state).includes(id) || state.chapter + 1 >= CHAPTERS.length)
    return state
  const run = snapshot(state)
  run.upgrades.push(id)
  run.stability = clamp(run.stability + 3)
  return { ...state, ...prepareSector(run, state.chapter + 1, state.turn) }
}

export const rating = (state: State) =>
  Math.max(
    0,
    state.turn * 15 +
      state.stability * 3 +
      state.trust * 2 +
      state.stats.served -
      state.stats.accidents * 5,
  )

export function jumpToChapter(state: State, chapter: number): State {
  if (!Number.isInteger(chapter) || chapter < 0 || chapter >= CHAPTERS.length)
    return state
  return prepareSector(snapshot(state), chapter, chapter * 6)
}
