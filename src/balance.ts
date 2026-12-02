import { CHAPTERS, CRISES } from './content'
import {
  commit,
  options,
  perform,
  predict,
  selectUpgrade,
  type Op,
  type State,
} from './engine'

export const STRATEGIES = [
  'random',
  'critical',
  'frugal',
  'safe',
  'combined',
] as const
export type Strategy = (typeof STRATEGIES)[number]

function candidates(state: State): Op[] {
  return [
    ...CRISES[state.crisis].choices.map((_, index): Op => ({
      type: 'choice',
      index,
    })),
    ...state.nodes.flatMap((node): Op[] => {
      if (node.damaged)
        return [
          { type: 'repair', id: node.id },
          { type: 'crew', id: node.id },
        ]
      if (node.kind === 'junction') return [{ type: 'rotate', id: node.id }]
      if (node.kind === 'battery') return [{ type: 'battery', id: node.id }]
      if (node.kind === 'generator' || node.kind === 'reserve')
        return [{ type: 'start', id: node.id }]
      return node.demand ? [{ type: 'priority', id: node.id }] : []
    }),
    ...state.lines.flatMap((line): Op[] =>
      line.damaged
        ? [
            { type: 'repair', id: line.id },
            { type: 'crew', id: line.id },
          ]
        : [
            { type: 'toggle', id: line.id },
            { type: 'upgrade', id: line.id },
          ],
    ),
    ...((): Op[] => {
      const threat = CRISES[state.crisis].threat
      return threat ? [{ type: 'protect', id: threat.target }] : []
    })(),
  ]
}

function score(state: State, strategy: Strategy) {
  const f = predict(state)
  const got = (id: string) => Number(f.powered.includes(id))
  const weights = {
    random: [1, 1, 1],
    critical: [2, 1, 1],
    frugal: [1, 4, 1],
    safe: [1, 1, 3],
    combined: [1.5, 2, 2],
  }[strategy]
  const last = state.turn === 23
  const essentials =
    got('hospital') * (state.hospitalOut === 2 ? 80 : 24) +
    got('water') * (last ? 120 : 8) +
    got('radio') * (last ? 120 : 2)
  const goals = (CHAPTERS[state.chapter].goals ?? []).reduce(
    (sum, id) => sum + got(id) * 2,
    0,
  )
  const quality = (essentials + goals + f.powered.length * 1.4) * weights[0]
  const economy =
    (f.fuel - state.fuel) * 1.9 +
    f.fuel * 0.4 +
    state.parts * 1.1 +
    state.actions * 0.27
  const risk =
    f.tripped.length * 9 +
    Object.values(f.heat).reduce((sum, heat) => sum + Math.max(0, heat - 1), 0)
  const choices = state.choice === null ? -3 : 0
  return (
    quality +
    economy * weights[1] -
    risk * weights[2] +
    f.stability * 0.42 +
    f.trust * 0.22 +
    choices
  )
}

// The dispatch desk requires a reply whenever at least one is affordable.
function finishPlan(run: State, plan: Op[], strategy: Strategy): Op[] {
  if (run.choice !== null) return plan
  const replies = CRISES[run.crisis].choices.flatMap((_, index) => {
    const op: Op = {type:'choice', index}
    const next = perform(run, op)
    return next === run ? [] : [{op, score:score(next, strategy)}]
  })
  if (!replies.length) return plan
  const reply = strategy === 'random' ? replies[(run.seed + run.turn) % replies.length]
    : replies.reduce((best, item) => item.score > best.score ? item : best)
  return [...plan, reply.op]
}

export function planTurn(state: State, strategy: Strategy): Op[] {
  if (state.status !== 'playing') return []
  if (strategy === 'random') {
    let run = state
    const plan: Op[] = []
    let seed = (state.seed + state.turn + 1717) >>> 0
    for (let i = 0; i < 6; i++) {
      const ops = candidates(run)
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const op = ops[seed % ops.length]
      const after = perform(run, op)
      if (after !== run) {
        run = after
        plan.push(op)
      }
    }
    return finishPlan(run, plan, strategy)
  }
  let best = { run: state, score: score(state, strategy), plan: [] as Op[] }
  let queue = [best]
  for (let depth = 0; depth < 5; depth++) {
    const next: typeof queue = []
    for (const step of queue) {
      for (const op of candidates(step.run)) {
        const run = perform(step.run, op)
        if (run === step.run) continue
        next.push({
          run: { ...run, undoStack: [] },
          score: score(run, strategy) - (depth + 1) * 0.035,
          plan: [...step.plan, op],
        })
      }
    }
    next.sort((a, b) => b.score - a.score)
    if (!next.length) break
    if (next[0].score > best.score) best = next[0]
    const seen = new Set<string>()
    queue = next
      .filter((step) => {
        const run = step.run
        const key = JSON.stringify([
          run.actions,
          run.parts,
          run.choice,
          run.pending,
          run.lines.map((line) => [
            line.enabled,
            line.damaged,
            line.capacity,
            line.protected,
          ]),
          run.nodes.map((node) => [
            node.active,
            node.rotation,
            node.priority,
            node.damaged,
            node.protected,
            node.batteryMode,
          ]),
        ])
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .slice(0, 3)
  }
  return finishPlan(best.run, best.plan, strategy)
}

export function balanceStep(state: State, strategy: Strategy): State {
  if (state.status === 'upgrade') {
    const upgrades = options(state)
    const preference: Record<Strategy, string[]> = {
      random: [],
      critical: ['reinforcement', 'substation', 'radio'],
      frugal: ['efficiency', 'warehouse', 'fuel'],
      safe: ['fuse', 'radar', 'cooling', 'cables'],
      combined: ['efficiency', 'warehouse', 'radio', 'fuse'],
    }
    const selected =
      preference[strategy].find((id) => upgrades.includes(id)) ??
      upgrades[state.seed % upgrades.length]
    return selected ? selectUpgrade(state, selected) : state
  }
  return commit(planTurn(state, strategy).reduce(perform, state))
}
