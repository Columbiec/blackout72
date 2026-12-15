import {validNight,type Night} from './night/state'
import { isScenario } from './scenarios'
import { CHAPTERS, ACHIEVEMENTS, CRISES, UPGRADES } from './content'
import { rating, type State } from './engine'

const SAVE = 'blackout72.save'
const PROFILE = 'blackout72.profile'
const ANALYTICS = 'blackout72.analytics'
const VERSION = 1

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
function parse(text: string | null): unknown {
  try {
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const int = (value: unknown, min = 0, max = 10_000): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max
const text = (value: unknown): boolean =>
  object(value) && typeof value.ru === 'string' && typeof value.en === 'string'
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((id) => typeof id === 'string')
const all = (value: unknown, keys: string[]) =>
  object(value) && keys.every((key) => int(value[key]))
const ids = (value: unknown, list: { id: string }[]) =>
  strings(value) && value.every((id) => list.some((entry) => entry.id === id))

function validRun(run: unknown): boolean {
  if (
    !object(run) ||
    !int(run.chapter, 0, 3) ||
    !int(run.turn, 0, 24) ||
    !int(run.seed, 0, 0xffffffff) ||
    (run.mode !== 'campaign' && run.mode !== 'crisis') ||
    (run.scenario !== undefined && !isScenario(run.scenario)) ||
    (run.scenarioMilestones !== undefined && !int(run.scenarioMilestones, 0, 15)) ||
    (run.radioMemory !== undefined && (!Array.isArray(run.radioMemory) ||
      !run.radioMemory.every(value => value === 'pump-kit' || value === 'relay-team'))) ||
    !['easy', 'normal', 'hard'].includes(String(run.difficulty)) ||
    !['playing', 'upgrade', 'won', 'lost'].includes(String(run.status)) ||
    !int(run.fuel) ||
    !int(run.parts) ||
    !int(run.actions, 0, 5) ||
    !int(run.stability, 0, 100) ||
    !int(run.trust, 0, 100) ||
    !int(run.hospitalOut, 0, 3) ||
    typeof run.crisis !== 'string' ||
    !Object.hasOwn(CRISES, run.crisis) ||
    (run.choice !== null &&
      !int(run.choice, 0, CRISES[run.crisis].choices.length - 1)) ||
    !ids(run.upgrades, UPGRADES) ||
    !ids(run.achievements, ACHIEVEMENTS) ||
    !strings(run.lastPowered) ||
    !strings(run.servedIds) ||
    !Array.isArray(run.log) ||
    !run.log.every(text) ||
    !Array.isArray(run.decisions) ||
    !run.decisions.every(text) ||
    (run.reason !== null && !text(run.reason)) ||
    !all(run.stats, [
      'served',
      'energy',
      'fuel',
      'accidents',
      'repairs',
      'reinforced',
    ]) ||
    !all(run.sectorStats, [
      'accidents',
      'hospital',
      'water',
      'radio',
      'perfect',
      'fuel',
      'shields',
      'radar',
    ])
  )
    return false

  if (
    !Array.isArray(run.nodes) ||
    !run.nodes.length ||
    run.nodes.length > 49 ||
    !run.nodes.every(
      (node) =>
        object(node) &&
        typeof node.id === 'string' &&
        text(node.name) &&
        int(node.x, 0, 7) &&
        int(node.y, 0, 7) &&
        [
          'generator',
          'reserve',
          'junction',
          'hospital',
          'water',
          'housing',
          'radio',
          'warehouse',
          'fire',
          'shelter',
          'battery',
        ].includes(String(node.kind)) &&
        ['auto', 'hold', 'discharge'].includes(String(node.batteryMode)) &&
        int(node.charge, 0, 20) &&
        int(node.rotation, 0, 3) &&
        int(node.priority, 0, 3) &&
        [node.demand, node.output, node.capacity].every(
          (value) => value === undefined || int(value, 0, 20),
        ) &&
        [node.active, node.damaged, node.protected].every(
          (value) => typeof value === 'boolean',
        ),
    )
  )
    return false
  const nodeIds = new Set(run.nodes.map((node) => node.id))
  const chapter = CHAPTERS[run.chapter]
  if (nodeIds.size !== chapter.nodes.length || run.nodes.length !== nodeIds.size ||
      chapter.nodes.some(node => !nodeIds.has(node.id))) return false
  const shifts = run.turn - run.chapter * 6
  if (shifts < 0 || shifts > 6 || (run.status === 'playing' && shifts === 6) ||
      (run.status === 'upgrade' && (shifts !== 6 || run.chapter === 3)) ||
      (run.status === 'won' && run.turn !== 24)) return false
  if (
    !Array.isArray(run.lines) ||
    !run.lines.length ||
    run.lines.length > 120 ||
    !run.lines.every(
      (line) =>
        object(line) &&
        typeof line.id === 'string' &&
        line.a !== line.b &&
        nodeIds.has(line.a) &&
        nodeIds.has(line.b) &&
        int(line.capacity, 1, 15) &&
        int(line.heat, 0, 4) &&
        [line.aPort, line.bPort].every(
          (port) => port === undefined || int(port, 0, 3),
        ) &&
        [line.enabled, line.damaged, line.protected].every(
          (value) => typeof value === 'boolean',
        ),
    )
  )
    return false
  if (new Set(run.lines.map((line) => line.id)).size !== run.lines.length)
    return false
  return (
    Array.isArray(run.pending) &&
    run.pending.length < 50 &&
    run.pending.every(
      (effect) =>
        object(effect) &&
        int(effect.turn, 0, 48) &&
        (effect.repair === undefined || typeof effect.repair === 'string') &&
        [effect.fuel, effect.parts, effect.trust, effect.stability].every(
          (value) => value === undefined || int(value, -100, 100),
        ),
    )
  )
}

export function exportGame(state: State): string {
  return JSON.stringify({ version: VERSION, state })
}

export function importGame(raw: string): State | null {
  if (raw.length > 1_500_000) return null
  const envelope = parse(raw)
  if (
    !object(envelope) ||
    envelope.version !== VERSION ||
    !object(envelope.state)
  )
    return null
  const state = envelope.state
  if (
    !validRun(state) ||
    (state.night!==undefined && (!isScenario(state.scenario)||!validNight(state.night as Night,Number(state.turn),state.scenario))) ||
    !validRun(state.chapterStart) ||
    (state.tutorialDismissed !== undefined && typeof state.tutorialDismissed !== 'boolean') ||
    !Array.isArray(state.undoStack) ||
    state.undoStack.length > 40 ||
    !state.undoStack.every(validRun)
  )
    return null
  return state as unknown as State
}

export function loadGame(): State | null {
  const raw = read(SAVE)
  return raw ? importGame(raw) : null
}

export function readProfile() {
  const parsed = parse(read(PROFILE))
  const best = { easy: 0, normal: 0, hard: 0 }
  if (!object(parsed)) return { achievements: [], best }
  const storedBest = parsed.best
  for (const difficulty of Object.keys(best) as (keyof typeof best)[]) {
    if (object(storedBest) && int(storedBest[difficulty]))
      best[difficulty] = storedBest[difficulty]
  }
  return {
    achievements: strings(parsed.achievements) ? parsed.achievements : [],
    best,
    // Older profiles lack the difficulty associated with their single record.
    ...(int(parsed.best) ? { legacyBest: parsed.best }
      : int(parsed.legacyBest) ? { legacyBest: parsed.legacyBest } : {}),
  }
}

export function saveGame(state: State) {
  const profile = readProfile()
  if (state.status === 'won') {
    const { difficulty } = state
    profile.best[difficulty] = Math.max(profile.best[difficulty], rating(state))
  }
  write(
    PROFILE,
    JSON.stringify({
      ...profile,
      achievements: [
        ...new Set([...profile.achievements, ...state.achievements]),
      ],
    }),
  )
  return write(SAVE, exportGame(state))
}

export function exportAnalytics(): string {
  return read(ANALYTICS) ?? '[]'
}

export function clearGame() {
  try {
    localStorage.removeItem(SAVE)
  } catch {
    /* Storage can be disabled. */
  }
}

export function recordEvent(
  name: string,
  data?: Record<string, string | number | boolean>,
) {
  const parsed = parse(read(ANALYTICS))
  const events = Array.isArray(parsed) ? parsed.slice(-499) : []
  write(
    ANALYTICS,
    JSON.stringify([...events, { name, data, time: Date.now() }]),
  )
}
