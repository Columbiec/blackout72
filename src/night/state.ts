import type { State } from '../engine'
import { isScenario, SCENARIO_STORIES } from '../scenarios'
import { advance, plans, ready } from './puzzles'

export const blank = () => ({
  values: [0, 0, 0],
  hint: 0,
  drawer: false,
  part: false,
  pin: false,
  built: false,
  installed: false,
  done: false,
  read: false,
  note: false,
  lamp: false,
  pinned: false,
  reply: 0,
  secret: 0,
  gift: false,
  relay: 0,
})
export type Stage = ReturnType<typeof blank>
export type Night = { stages: Stage[]; history: string[][]; seen: number }
export const begin = (): Night => ({
  stages: Array.from({ length: 4 }, blank),
  history: [],
  seen: 0,
})
export function validNight(n: Night, turn: number, id: keyof typeof plans) {
  return (
    n &&
    Number.isInteger(n.seen) &&
    n.seen >= 0 &&
    n.seen <= turn &&
    Array.isArray(n.history) &&
    n.history.length === turn &&
    n.history.every(
      (row) => Array.isArray(row) && row.every((x) => typeof x === 'string'),
    ) &&
    Array.isArray(n.stages) &&
    n.stages.length === 4 &&
    n.stages.every(
      (s, i) =>
        s &&
        Object.entries(blank()).every(
          ([k, x]) => typeof s[k as keyof Stage] === typeof x,
        ) &&
        Array.isArray(s.values) &&
        s.values.length === 3 &&
        s.values.every((x) => Number.isInteger(x) && x >= 0 && x <= 6) &&
        (!s.built || (s.part && s.pin)) &&
        (!s.installed || s.built) &&
        (!s.done || (s.installed && ready(plans[id][i], s.values))) &&
        (turn <= i * 6 || s.done) &&
        (!s.gift || s.secret === 3) &&
        [s.hint, s.reply, s.secret, s.relay].every(
          (x, i) => Number.isInteger(x) && x >= 0 && x <= [4, 2, 3, 7][i],
        ),
    )
  )
}
export const hasSpare = (s: State, site: string) =>
  !!s.night &&
  s.night.history.slice(0, s.chapter * 6).filter((row) => row.includes(site))
    .length >= 5
export type Act =
  | 'spare'
  | 'read'
  | 'drawer'
  | 'part'
  | 'pin'
  | 'build'
  | 'install'
  | 'lamp'
  | 'note'
  | 'hint'
  | 'reset'
  | 'pinned'
  | 'gift'
  | 'seen'
  | 'reply1'
  | 'reply2'
  | 'finish'
  | number
export function interact(state: State, act: Act): State {
  const { night, chapter, scenario } = state
  if (!night || !isScenario(scenario) || state.status !== 'playing')
    return state
  const p = plans[scenario][chapter],
    s = { ...night.stages[chapter] }
  let seen = night.seen
  if (typeof act === 'number') {
    if (act < 0 || act > 8 || !Number.isInteger(act)) return state
    if (act >= 6) {
      if (s.relay === 7) return state
      s.relay ^= [3, 6, 2][act - 6]
      if (s.relay === 7) s.pin = true
    } else if (act >= 3) {
      if (s.secret === 3 || !s.lamp) return state
      s.secret = act === [5, 3, 4][s.secret] ? s.secret + 1 : 0
    } else {
      if (!s.installed || s.done) return state
      s.values = advance(p, s.values, act)
    }
  } else
    switch (act) {
      case 'seen':
        seen = state.turn
        break
      case 'read':
        s.read = true
        break
      case 'drawer':
      case 'lamp':
        s[act] = !s[act]
        break
      case 'spare':
        if (!hasSpare(state, SCENARIO_STORIES[scenario][chapter].site) || s.pin)
          return state
        s.pin = true
        break
      case 'part':
        if (!s.drawer) return state
        s.part = true
        break
      case 'pin':
      case 'note':
      case 'pinned':
        s[act] = true
        break
      case 'hint':
        s.hint = Math.min(4, s.hint + 1)
        break
      case 'reply1':
      case 'reply2':
        if (s.reply || s.done) return state
        s.reply = act === 'reply1' ? 1 : 2
        break
      case 'build':
        if (!s.pin || !s.part || s.built) return state
        s.built = true
        break
      case 'install':
        if (!s.built || s.installed) return state
        s.installed = true
        break
      case 'reset':
        if (s.done) return state
        s.values = [0, 0, 0]
        break
      case 'finish':
        if (!s.installed || s.done || !ready(p, s.values)) return state
        s.done = true
        break
      case 'gift':
        if (s.secret !== 3 || s.gift || state.undoStack.length) return state
        s.gift = true
        break
    }
  const next = {
    ...state,
    night: {
      ...night,
      seen,
      stages: night.stages.map((old, i) => (i === chapter ? s : old)),
    },
  }
  if (act === 'gift') next.parts++
  if (act === 'finish' && s.reply === 1)
    next.nodes = state.nodes.map((n) =>
      n.id === SCENARIO_STORIES[scenario][chapter].site
        ? { ...n, priority: 3 }
        : n,
    )
  if (act === 'finish' && s.reply === 2)
    next.nodes = state.nodes.map((n) =>
      n.kind === 'housing' ? { ...n, priority: 3 } : n,
    )
  return next
}
