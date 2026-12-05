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
  availableSupplies,
  commit,
  lossReason,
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
const reply = (state: State, index = 0) => perform(state, { type: 'choice', index })
const resolveShift = (state: State, index = 0) => commit(reply(state, index))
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
    expect(f.outageCause.water).toBe('narrowRoute')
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
  it('stops charging before the generator needs fuel it does not have', () => {
    const lines = [link('to-hospital','source','hospital'),link('to-bank','source','battery')]
    const result = simulateNetwork({...game(),fuel:1},[gen,hospital,{...battery,charge:0}],lines)
    expect(result.powered).toEqual(['hospital'])
    expect(result.charge.battery).toBe(2)
    expect(result.fuelSpent).toBe(1)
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
    state = reply(state)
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
    const protectedResult = resolveShift(state)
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
    expect(after.stability).toBe(predict(delayed).stability)
    expect(after.log.some(entry => entry.en.includes('stability +3'))).toBe(true)
    expect(after.decisions[0].en).toContain(CRISES.oxygen.title.en)
  })
  it('loses after three unpowered hospital shifts and retries the original chapter snapshot', () => {
    const initial = game()
    const result = resolveShift(resolveShift(resolveShift(initial)))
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
      resolveShift(finalState).nodes.find((node) => node.id === 'generator')?.output,
    ).toBe(output)
  })
  it('round-trips planned operations and rejects damaged or incompatible saves', () => {
    const state = perform(game(), { type: 'start', id: 'generator' })
    expect(importGame(exportGame(state))).toEqual(state)
    expect(importGame('damaged')).toBeNull()
    expect(importGame(JSON.stringify({ version: 0, state }))).toBeNull()
    expect(importGame(exportGame({ ...state, lines: [] }))).toBeNull()
  })
  it('delivers the stated reward and releases a reservation when the radio reply changes', () => {
    const running = perform(game(), {type:'start', id:'generator'})
    const transfer = perform(running,{type:'choice',index:1})
    expect(availableSupplies(transfer).fuel).toBe(running.fuel - 1)
    const triage = perform(transfer,{type:'choice',index:0})
    expect(availableSupplies(triage).fuel).toBe(running.fuel)
    expect(commit(triage).trust - commit(transfer).trust).toBe(5 - 2)

    const intake = {...jumpToChapter(game(),1), crisis:'intake', actions:1}
    const planned = perform(intake,{type:'choice',index:0})
    expect(availableSupplies(planned).actions).toBe(0)
    expect(perform(planned,{type:'rotate',id:'west'})).toBe(planned)
    const paid = perform(planned,{type:'choice',index:1})
    expect(availableSupplies(paid)).toMatchObject({actions:1,parts:intake.parts-2})
    expect(undo(paid)).toEqual(planned)
  })
  it('keeps outage time across sectors and lets a supplied hospital recover', () => {
    const end = resolveShift({...game(),turn:5,hospitalOut:1})
    expect(end.status).toBe('upgrade')
    const next = selectUpgrade(end,options(end)[0])
    expect(next.hospitalOut).toBe(2)
    expect(resolveShift(next).hospitalOut).toBe(0)
    const offline = perform(next,{type:'start',id:'generator'})
    expect(lossReason(offline,predict(offline))?.en).toContain('nine hours')
    expect(resolveShift(offline).status).toBe('lost')
    expect(retryChapter(resolveShift(offline))).toEqual(next)
  })
  it('delivers promised supplies after restocking at the sector boundary', () => {
    const state = perform({...game(),turn:5,fuel:0,crisis:'leak-inspection'}, {type:'choice',index:0})
    const handover = commit(state)
    expect(handover.status).toBe('upgrade')
    expect(handover.fuel).toBe(predict(state).fuel)
    const next = selectUpgrade(handover,options(handover)[0])
    expect(next.fuel).toBe(CHAPTERS[1].fuel + 3)
    expect(next.pending).toEqual([])
    expect(retryChapter(next)).toEqual(next)
  })
  it('predicts a missed final service and zero stability before committing', () => {
    const final = {...jumpToChapter(game(),3), turn:23}
    const noHospital = reply(perform(final,{type:'toggle',id:'hospital-feed'}))
    for (const plan of [noHospital, reply({...game(),stability:1})]) {
      const expected = lossReason(plan,predict(plan))
      expect(expected).not.toBeNull()
      expect(commit(plan)).toMatchObject({status:'lost',reason:expected})
    }
    expect(commit(noHospital).reason?.ru).toContain('Больница')
  })
  it('keeps forecast, faults and resources consistent for all 99 scripted replies', () => {
    let replies = 0
    CHAPTERS.forEach((chapter, i) => {
      chapter.schedule.forEach((events, shift) => {
        for (const id of events) {
          const base = {...jumpToChapter(game(),i),crisis:id,turn:i*6+shift,stability:65,trust:60}
          for (const [index, choice] of CRISES[id].choices.entries()) {
            const state = perform(base,{type:'choice',index})
            expect(state.choice).toBe(index)
            const f = predict(state)
            const next = commit(state)
            const supplied = (equipment: string) => f.powered.includes(equipment)
            const fulfilled = !choice.requirePowered || supplied(choice.requirePowered)
            const effect = (resource: 'fuel' | 'parts') =>
              fulfilled ? choice[resource] ?? 0 : Math.min(choice[resource] ?? 0, 0)
            const due = choice.delayed && fulfilled ? base.turn + choice.delayed.in : null
            const delivered = due !== null && due <= next.turn && (next.turn % 6 !== 0 || next.turn === 24)
            expect(next.fuel).toBe(base.fuel + effect('fuel') - f.fuelSpent +
              Number(supplied('warehouse') && base.turn % 3 === 1) +
              (delivered ? choice.delayed!.fuel ?? 0 : 0))
            expect(next.parts).toBe(base.parts + effect('parts') +
              Number(supplied('warehouse') && base.turn % 2 === 1) +
              (delivered ? choice.delayed!.parts ?? 0 : 0))
            if (due !== null && !delivered) expect(next.pending).toContainEqual({ ...choice.delayed, turn: due })
            if (due === null || delivered) expect(next.pending).toEqual([])
            if (choice.demand) {
              const { target, delta } = choice.demand
              const original = base.nodes.find(node => node.id === target)!.demand!
              const trial = Math.max(1, original + delta)
              expect(f.demandByNode[target]).toBe(trial)
              expect(next.nodes.find(node => node.id === target)!.demand).toBe(fulfilled ? trial : original)
            }
            if (choice.suspend) expect(supplied(choice.suspend)).toBe(false)
            const threat = CRISES[id].threat
            if (threat) {
              expect(f.threats.includes(threat.target)).toBe(!choice.cancelThreat)
              if (!choice.cancelThreat && threat.kind !== 'power')
                expect([...next.nodes, ...next.lines].find(item => item.id === threat.target)?.damaged).toBe(true)
            }
            expect(next).toMatchObject({fuel:f.fuel,parts:f.parts,trust:f.trust,stability:f.stability,lastPowered:f.powered})
            expect(next.stats.accidents-base.stats.accidents).toBe(f.faults.length)
            expect(next.reason).toEqual(lossReason(state,f))
            expect(importGame(exportGame(next))).toEqual(next)
            replies++
          }
        }
      })
    })
    expect(replies).toBe(99)
  })
  it('prevents counting a crew repair twice and a fixed substation wasting an action', () => {
    const initial = game()
    expect(perform(initial,{type:'rotate',id:'west'})).toBe(initial)
    const dispatched = perform(initial,{type:'crew',id:'west-housing'})
    expect(perform(dispatched,{type:'repair',id:'west-housing'})).toBe(dispatched)
    expect(resolveShift(dispatched).stats.repairs).toBe(1)
  })
  it('credits averted radio threats and keeps the backup frequency at its advertised load', () => {
    const storm = {...jumpToChapter(game(),2),upgrades:['radar']}
    const cancelled = perform(storm,{type:'choice',index:0})
    expect(predict(cancelled).threats).toEqual([])
    expect(commit(cancelled).sectorStats).toMatchObject({shields:1,radar:0})
    expect(resolveShift(storm, 1).sectorStats).toMatchObject({shields:1,radar:1})
    const radio = {...jumpToChapter(game(),3), upgrades:['radio']}
    expect(predict(perform(radio,{type:'choice',index:0})).demandByNode.radio).toBe(1)
  })
  it('gives the relief crew its extra action including shifts with the mobile upgrade', () => {
    const easy = newGame({mode:'campaign',seed:72,difficulty:'easy'})
    expect(easy.actions).toBe(4)
    const mobile = jumpToChapter({...easy,upgrades:['mobile']},3)
    expect(mobile.actions).toBe(5)
    expect(importGame(exportGame(mobile))).toEqual(mobile)
    expect(resolveShift(mobile).actions).toBe(4)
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
