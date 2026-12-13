import { sample, type Ending, type MissionId } from '../missions/core'
import type { Campaign } from './data'
import { campaigns } from './data'

export const difficulties = ['easy', 'normal', 'hard'] as const
export type Difficulty = (typeof difficulties)[number]
type Phase = 'briefing' | 'field' | 'operation'
type Decision = 'share' | 'retain' | 'install'

export interface Expedition {
  version: 1
  seed: number
  difficulty: Difficulty
  phase: Phase
  place: number
  visited: number[]
  known: number[]
  finds: string[]
  hour: number
  exposure: number
  radio: boolean
  rest: boolean
  decision?: Decision
}

export const windowHours = { easy: 17, normal: 15, hard: 12 }
const closure = (s: Expedition) => 4 + sample(s.seed, 11, 3)
export const severe = (s: Expedition) => s.hour >= closure(s)
export const localHour = (s: Expedition) =>
  18 - windowHours[s.difficulty] + s.hour
export const night = (s: Expedition) => localHour(s) < 6
export const closed = (s: Expedition, risk: number) => severe(s) && risk === 2
export const atRisk = (s: Expedition) => s.exposure >= 5
export const findKey = (place: number, zone: number) => `${place}:${zone}`
export const discoveries = (data: Campaign, s: Expedition) =>
  data.places.flatMap((place, i) =>
    place.zones.filter((_, j) => s.finds.includes(findKey(i, j))),
  )

export function preparation(id: MissionId, s: Expedition) {
  const finds = discoveries(campaigns[id], s)
  return {
    stock:
      finds.some((find) => find.reward === 'supply') &&
      s.decision !== 'share' &&
      s.decision !== 'install',
    stockBonus: sample(s.seed, 47, 2),
    ally: finds.some((find) => find.reward === 'contact'),
    shared: s.decision === 'share',
    installed: s.decision === 'install',
    documents: finds.filter((find) => find.reward === 'evidence').length,
    strain: atRisk(s),
    difficulty: s.difficulty,
  }
}
export type Preparation = ReturnType<typeof preparation>

export function freshExpedition(
  seed = crypto.getRandomValues(new Uint32Array(1))[0],
): Expedition {
  return {
    version: 1,
    seed,
    difficulty: 'normal',
    phase: 'briefing',
    place: 0,
    visited: [0],
    known: [0, 1, 2],
    finds: [],
    hour: 0,
    exposure: 0,
    radio: false,
    rest: false,
  }
}

export function travelOptions(
  data: Campaign,
  s: Expedition,
  destination: number,
) {
  return data.roads.flatMap(([a, b, distance, risk]) => {
    if (
      (a !== s.place || b !== destination) &&
      (b !== s.place || a !== destination)
    )
      return []
    const hours = (distance >= 250 ? 2 : 1) + Number(atRisk(s))
    return [{ distance, risk, hours, blocked: closed(s, risk) }]
  })
}

type Action =
  | { type: 'deploy'; difficulty: Difficulty }
  | { type: 'travel'; to: number }
  | { type: 'search'; zone: number }
  | { type: 'radio' | 'rest' | 'handoff' }
  | { type: 'decide'; decision: Decision }

export function expeditionStep(
  data: Campaign,
  s: Expedition,
  action: Action,
): Expedition {
  if (s.phase === 'briefing' && action.type === 'deploy') {
    return { ...s, phase: 'field', difficulty: action.difficulty }
  }
  if (s.phase !== 'field') return s
  const limit = windowHours[s.difficulty]
  if (action.type === 'handoff') return { ...s, phase: 'operation' }
  const finds = discoveries(data, s)
  const has = (reward: (typeof finds)[number]['reward']) =>
    finds.some((d) => d.reward === reward)
  switch (action.type) {
    case 'travel': {
      if (!s.known.includes(action.to)) return s
      const road = travelOptions(data, s, action.to)[0]
      if (!road || road.blocked || s.hour + road.hours > limit) return s
      return {
        ...s,
        hour: s.hour + road.hours,
        place: action.to,
        visited: [...new Set([...s.visited, action.to])],
        exposure:
          s.exposure +
          road.risk +
          Number(night(s) && road.risk > 0) +
          Number(s.difficulty === 'hard' && road.risk > 0),
      }
    }
    case 'search': {
      const place = data.places[s.place]
      const zone = place.zones[action.zone]
      const key = findKey(s.place, action.zone)
      if (!zone || s.finds.includes(key)) return s
      if (zone.reward === 'contact' && severe(s)) return s
      if (zone.reward === 'supply' && !has('tool')) return s
      const hours = zone.hours ?? 1
      if (s.hour + hours > limit) return s
      const known =
        zone.reward === 'evidence' ? [...new Set([...s.known, 3])] : s.known
      return { ...s, known, hour: s.hour + hours, finds: [...s.finds, key] }
    }
    case 'radio':
      return s.radio || s.hour >= limit
        ? s
        : {
            ...s,
            radio: true,
            known: [...new Set([...s.known, 3])],
            hour: s.hour + 1,
          }
    case 'rest':
      return s.rest || s.place !== 0 || !s.exposure || s.hour + 2 > limit
        ? s
        : {
            ...s,
            rest: true,
            exposure: Math.max(0, s.exposure - 4),
            hour: s.hour + 2,
          }
    case 'decide':
      if (!has('supply') || s.decision) return s
      if (action.decision === 'install') {
        return s.place === 0 && s.hour + 1 <= limit
          ? { ...s, hour: s.hour + 1, decision: action.decision }
          : s
      }
      return has('contact') ? { ...s, decision: action.decision } : s
    default:
      return s
  }
}

export function outcome(id: MissionId, s: Expedition, ending: Ending) {
  const prep = preparation(id, s)
  if (ending.success && prep.shared && prep.documents >= 2) {
    return {
      ...ending,
      title: {
        christmas: ['Список из тёплого подъезда', 'The warm stairwell roster'],
        power: [
          'Резерв передан по ведомости',
          'Reserve logged and handed over',
        ],
        whiteout: ['Поиск продолжится', 'The search goes on'],
        signal: ['Передано следующей смене', 'Passed to the next shift'],
        shelter: ['Список у Нины', 'Nina kept the roster'],
      }[id] as [string, string],
    }
  }
  return ending
}
