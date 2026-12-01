import { describe, expect, it } from 'vitest'
import {
  ACHIEVEMENTS,
  CHAPTERS,
  CRISES,
  UPGRADES,
  makeChapter,
} from '../src/content'
import { balanceStep } from '../src/balance'
import {
  commit,
  jumpToChapter,
  newGame,
  options,
  perform,
  predict,
  retryChapter,
  selectUpgrade,
  undo,
  type Line,
  type Node,
  type State,
} from '../src/engine'
import { simulateNetwork } from '../src/simulation'
import { exportGame, importGame } from '../src/storage'

const game = () => newGame({ mode: 'campaign', seed: 72, difficulty: 'normal' })
const site = (
  id: string,
  kind: Node['kind'],
  more: Partial<Node> = {},
): Node => ({
  id,
  kind,
  name: { ru: id, en: id },
  x: 0,
  y: 0,
  active: true,
  damaged: false,
  protected: false,
  rotation: 3,
  priority: 1,
  charge: 0,
  batteryMode: 'auto',
  ...more,
})
const link = (
  id: string,
  a: string,
  b: string,
  more: Partial<Line> = {},
): Line => ({
  id,
  a,
  b,
  capacity: 4,
  enabled: true,
  damaged: false,
  heat: 0,
  protected: false,
  ...more,
})

describe('Energy network', () => {
  const gen = site('source', 'generator', { output: 8 })
  const hospital = site('hospital', 'hospital', { demand: 3, priority: 3 })
  const water = site('water', 'water', { demand: 2, priority: 2 })
  const hub = site('hub', 'junction')
  const reserve = site('reserve', 'reserve', { output: 4 })
  const battery = site('battery', 'battery', { capacity: 5, charge: 3 })
  it('burns fuel per five units actually delivered, not per active source', () => {
    const lines = [link('feed', 'source', 'hospital', { capacity: 8 })]
    const burn = (demand: number, fuel = 10, output = 8) =>
      simulateNetwork(
        { ...game(), fuel },
        [{ ...gen, output }, { ...hospital, demand }],
        lines,
      ).fuelSpent
    expect(burn(0)).toBe(0)
    expect(burn(3)).toBe(1)
    expect(burn(5)).toBe(1)
    expect(burn(6)).toBe(2)
    expect(burn(8)).toBe(2)
    expect(burn(6, 1)).toBe(0)
    expect(
      simulateNetwork(
        { ...game(), fuel: 1 },
        [{ ...gen, output: 8 }, { ...hospital, demand: 6 }],
        lines,
      ).powered,
    ).toEqual([])
  })
  it('respects the shared line limit, then reallocates after a priority change', () => {
    const lines = [
      link('shared', 'source', 'hub'),
      link('clinic', 'hub', 'hospital'),
      link('pumps', 'hub', 'water'),
    ]
    const f = simulateNetwork(game(), [gen, hub, hospital, water], lines)
    expect(f.powered).toEqual(['hospital'])
    expect(f.loads).toEqual({ shared: 3, clinic: 3, pumps: 0 })
    expect(f.fuelSpent).toBe(1)
    expect(
      simulateNetwork(
        game(),
        [gen, hub, { ...hospital, priority: 1 }, water],
        lines,
      ).powered,
    ).toEqual(['water'])
  })
  it('allocates only reachable full loads and accounts for fuel and source limits', () => {
    const lines = [
      link('clinic', 'source', 'hospital'),
      link('pumps', 'reserve', 'water'),
    ]
    const state = { ...game(), fuel: 1 }
    expect(
      simulateNetwork(state, [gen, reserve, hospital, water], lines).powered,
    ).toEqual(['hospital'])
    expect(
      simulateNetwork(
        state,
        [{ ...gen, output: 2 }, reserve, hospital, water],
        lines,
      ).powered,
    ).toEqual(['water'])
    expect(
      simulateNetwork(state, [{ ...gen, active: false }, hospital], lines)
        .powered,
    ).toEqual([])
    expect(simulateNetwork(state, [gen, water], []).powered).toEqual([])
    expect(
      simulateNetwork({ ...state, fuel: 0 }, [gen, hospital], lines).fuelSpent,
    ).toBe(0)
  })
  it('uses the battery once and never charges and discharges it in the same shift', () => {
    const lines = [
      link('from-bank', 'battery', 'hospital'),
      link('pump-host', 'hospital', 'water'),
      link('source-host', 'source', 'hospital'),
    ]
    const f = simulateNetwork(
      game(),
      [gen, { ...battery, batteryMode: 'discharge' }, hospital, water],
      lines,
    )
    expect(f.powered).toEqual(['hospital', 'water'])
    expect(f.batteryServed).toEqual(['hospital'])
    expect(f.charge.battery).toBe(0)
    expect(f.generated).toBe(2)
    const charged = simulateNetwork(
      game(),
      [gen, { ...battery, charge: 0 }, hospital],
      lines,
    )
    expect(charged.charge.battery).toBe(1)
    expect(charged.generated).toBe(charged.supplied + charged.charge.battery)
    expect(charged.loads['source-host']).toBe(4)
  })
  it('cascades through already hot alternate lines without duplicating load or fuel', () => {
    const load = { ...hospital, demand: 4 }
    const lines = [
      link('main', 'source', 'hospital', { heat: 2 }),
      link('backup', 'source', 'hospital', { heat: 2 }),
    ]
    const f = simulateNetwork(game(), [gen, load], lines)
    expect(f.tripped).toEqual(['main', 'backup'])
    expect(f.powered).toEqual([])
    expect(f.generated).toBe(0)
    expect(f.fuelSpent).toBe(0)
    const protectedGrid = simulateNetwork(
      game(),
      [gen, load],
      [{ ...lines[0], protected: true }, lines[1]],
    )
    expect(protectedGrid.tripped).toEqual([])
    expect(protectedGrid.heat.main).toBe(2)
  })
  it('closes the configured junction port and keeps a stable tie-breaking order', () => {
    const lines = [
      link('first', 'source', 'hub', { bPort: 3 }),
      link('second', 'source', 'hub'),
      link('clinic', 'hub', 'hospital'),
    ]
    const before = simulateNetwork(game(), [gen, hub, hospital], lines)
    expect(before.loads.first).toBe(0)
    expect(before.loads.second).toBe(3)
    const after = simulateNetwork(
      game(),
      [gen, { ...hub, rotation: 0 }, hospital],
      lines,
    )
    expect(after.loads.first).toBe(3)
    expect(after.loads.second).toBe(0)
  })
})

describe('Campaign and persistence', () => {
  it('starts the generator, restores the line, undoes a plan, then commits the exact forecast', () => {
    const initial = game()
    let state = perform(initial, { type: 'start', id: 'generator' })
    state = perform(state, { type: 'toggle', id: 'gen-west' })
    const before = state
    state = perform(state, { type: 'repair', id: 'west-housing' })
    expect(state.parts).toBe(initial.parts - 2)
    expect(state.actions).toBe(0)
    expect(undo(state)).toEqual(before)
    expect(initial.nodes.find((n) => n.id === 'generator')?.active).toBe(false)
    const forecast = predict(state)
    expect(predict(state)).toEqual(forecast)
    const result = commit(state)
    expect(result.lastPowered).toEqual(forecast.powered)
    expect(result.fuel).toBe(forecast.fuel)
    expect(result.undoStack).toEqual([])
  })
  it('applies delayed crisis effects and protects against clear storm threats', () => {
    let state = jumpToChapter(game(), 2)
    const hazard = CRISES[state.crisis].threat!
    state = perform(state, { type: 'protect', id: hazard.target })
    expect(state.parts).toBe(state.chapterStart.parts - 1)
    const protectedResult = commit(state)
    const equipment = [...protectedResult.nodes, ...protectedResult.lines].find(
      (entry) => entry.id === hazard.target,
    )
    expect(equipment?.damaged).toBe(false)
    let delayed: State = { ...game(), crisis: 'oxygen' }
    delayed = perform(delayed, { type: 'start', id: 'generator' })
    delayed = { ...delayed, stability: 70 }
    delayed = perform(delayed, { type: 'choice', index: 0 })
    expect(predict(delayed).powered).toContain('hospital')
    const after = commit(delayed)
    expect(after.stability).toBe(predict(delayed).stability + 3)
    expect(after.decisions[0].en).toContain(CRISES.oxygen.title.en)
  })
  it('loses after three unpowered hospital shifts and retries the original chapter snapshot', () => {
    const initial = game()
    const result = commit(commit(commit(initial)))
    expect(result.status).toBe('lost')
    expect(result.reason?.en).toContain('nine hours')
    expect(retryChapter(result)).toEqual(initial)
  })
  it('completes 24 turns including three upgrades and reaches rescue', () => {
    let state = game()
    let upgrades = 0
    while (state.status === 'playing' || state.status === 'upgrade') {
      if (state.status === 'upgrade') {
        expect(options(state)).toHaveLength(3)
        expect(selectUpgrade(state, 'unknown')).toBe(state)
        upgrades++
      }
      state = balanceStep(state, 'combined')
    }
    expect(upgrades).toBe(3)
    expect(state.turn).toBe(24)
    expect(state.status).toBe('won')
    expect(state.lastPowered).toEqual(
      expect.arrayContaining(['hospital', 'water', 'radio']),
    )
    expect(state.achievements).toContain('survivor')
  }, 20_000)
  it('keeps event demand changes between shifts while output losses expire', () => {
    let state = jumpToChapter(game(), 1)
    const water = state.nodes.find((node) => node.id === 'water')!
    state = perform(state, { type: 'choice', index: 1 })
    expect(predict(state).demandByNode.water).toBe((water.demand ?? 0) - 1)
    const after = commit(state)
    expect(after.nodes.find((node) => node.id === 'water')?.demand).toBe(
      (water.demand ?? 0) - 1,
    )
    expect(
      commit(after).nodes.find((node) => node.id === 'water')?.demand,
    ).toBe((water.demand ?? 0) - 1)

    const finalState = { ...jumpToChapter(game(), 3), crisis: 'final-contact' }
    const output = finalState.nodes.find(
      (node) => node.id === 'generator',
    )!.output
    expect(
      commit(finalState).nodes.find((node) => node.id === 'generator')?.output,
    ).toBe(output)
  })
  it('round-trips planned operations and rejects damaged or incompatible saves', () => {
    const state = perform(game(), { type: 'start', id: 'generator' })
    expect(importGame(exportGame(state))).toEqual(state)
    expect(importGame('damaged')).toBeNull()
    expect(importGame(JSON.stringify({ version: 0, state }))).toBeNull()
    expect(importGame(exportGame({ ...state, lines: [] }))).toBeNull()
  })
  it('uses valid content references and creates reproducible, distinct seeded maps', () => {
    expect(CHAPTERS).toHaveLength(4)
    expect(Object.keys(CRISES).length).toBeGreaterThanOrEqual(40)
    expect(UPGRADES).toHaveLength(16)
    expect(ACHIEVEMENTS).toHaveLength(15)
    for (const [index, chapter] of CHAPTERS.entries()) {
      expect(chapter.schedule).toHaveLength(6)
      const nodes = new Set(chapter.nodes.map((node) => node.id))
      const lines = new Set(chapter.lines.map((line) => line.id))
      for (const line of chapter.lines)
        expect(nodes.has(line.a) && nodes.has(line.b)).toBe(true)
      for (const id of chapter.schedule.flat()) {
        expect(CRISES[id]).toBeDefined()
        const threat = CRISES[id].threat
        if (threat)
          expect(nodes.has(threat.target) || lines.has(threat.target)).toBe(
            true,
          )
      }
      expect(makeChapter(index, 72, 'crisis')).toEqual(
        makeChapter(index, 72, 'crisis'),
      )
      expect(
        new Set(
          [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
            JSON.stringify(makeChapter(index, seed, 'crisis')),
          ),
        ).size,
      ).toBeGreaterThan(1)
    }
  })
})
