import { describe, it, expect } from 'vitest'
import { balanceStep } from '../src/balance'
import {
  commit,
  newGame,
  perform,
  predict,
  retryChapter,
  undo,
  type State,
  type Difficulty,
} from '../src/engine'
import { importGame, exportGame } from '../src/storage'
import {
  scenarioIds,
  SCENARIO_STORIES,
  type ScenarioId,
} from '../src/scenarios'
import { begin, interact, type Act } from '../src/night/state'
import { plans, ready } from '../src/night/puzzles'
import { strokes } from './night-path'
function start(scenario: ScenarioId, difficulty: Difficulty = 'normal'): State {
  return {
    ...newGame({ mode: 'campaign', seed: 72, scenario, difficulty }),
    night: begin(),
  }
}
function use(state: State, ...steps: Act[]) {
  return steps.reduce<State>((s, a) => interact(s, a), state)
}
const load = (state: State) => importGame(exportGame(state))!
const assemble: Act[] = ['read', 'pin', 'drawer', 'part', 'build', 'install']
function solve(s: State) {
  const id = s.scenario as ScenarioId
  const route = [...strokes[id][s.chapter]].map((i) => Number(i) - 1)
  const trial = use(s, ...assemble, 0, 'reset', route[0])
  const restored = load(trial)
  expect(restored).toEqual(trial)
  const end = use(restored, ...route.slice(1))
  expect(ready(plans[id][s.chapter], end.night!.stages[s.chapter].values)).toBe(
    true,
  )
  const unlocked = interact(end, 'finish')
  expect(interact(unlocked, 'finish')).toBe(unlocked)
  expect(interact(unlocked, 'reset')).toBe(unlocked)
  return unlocked
}
for (const id of scenarioIds)
  describe(id, () => {
    it.each(['easy', 'normal', 'hard'] as const)(
      'plays all four machines and 24 shifts on %s',
      (difficulty) => {
        let s = start(id, difficulty)
        for (let i = 0; i < 27; i++) {
          if (s.status === 'playing' && s.turn % 6 === 0) {
            const target = SCENARIO_STORIES[id][s.chapter].site
            expect(predict(s).powered).not.toContain(target)
            expect(commit(s)).toBe(s)
            expect(perform(s, { type: 'repair', id: 'hospital-feed' })).toBe(s)
            s = solve(difficulty === 'hard' ? interact(s, 'reply1') : s)
          }
          s = balanceStep(s, 'combined')
          expect(s.night!.history.length).toBe(s.turn)
        }
        expect(load(s).status).toBe('won')
        expect(s.night!.stages.every((x) => x.done)).toBe(true)
      },
    )
    it('keeps the pin, prevents duplicate spares and preserves messages on undo', () => {
      const s = start(id)
      expect(use(s, 'part', 'build', 'install', 'finish')).toBe(s)
      const kit = use(
        s,
        'pin',
        'pin',
        'lamp',
        5,
        3,
        4,
        'gift',
        'gift',
        'pinned',
        'reply1',
        'reply2',
      )
      expect(kit.parts).toBe(s.parts + 1)
      expect(load(kit).night!.stages[0]).toMatchObject({
        pin: true,
        reply: 1,
        pinned: true,
        gift: true,
      })
      const solved = solve(kit)
      expect(
        undo(perform(solved, { type: 'priority', id: 'water' })).night,
      ).toEqual(solved.night)
      expect(retryChapter(solved)).toEqual(s)
    })
  })
it('refuses malformed stage data', () => {
  const s = start('water')
  s.night!.stages[0].values = [1, 2]
  expect(load(s)).toBeNull()
})
it('makes the optional relay puzzle a second source for a pin', () => {
  const s = use(start('water'), 6, 8, 7)
  expect(s.night!.stages[0]).toMatchObject({ relay: 7, pin: true })
  expect(use(s, 6)).toBe(s)
  expect(use(s, 'drawer', 'part', 'build').night!.stages[0].built).toBe(true)
})
it('records missed shifts, a blackout loss and a clean retry', () => {
  let s = solve(start('hospital'))
  for (let i = 0; i < 3; i++) {
    const replied = [0, 1, 2]
      .map((index) => perform(s, { type: 'choice', index }))
      .find((x) => x !== s)
    s = commit(replied ?? s)
  }
  expect(load(s).status).toBe('lost')
  expect(s.night!.history.every((row) => !row.includes('hospital'))).toBe(true)
  expect(retryChapter(s)).toEqual(start('hospital'))
})
it('rewards earlier service without duplicating inventory on resume', () => {
  let s = solve(start('hospital'))
  for (let i = 0; i < 7; i++) s = balanceStep(s, 'combined')
  expect(s.chapter).toBe(1)
  const delivered = use(load(s), 'spare')
  expect(delivered.night!.stages[1].pin).toBe(true)
  expect(interact(delivered, 'spare')).toBe(delivered)
})
