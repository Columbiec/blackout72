import { afterEach, describe, expect, it, vi } from 'vitest'
import { ACHIEVEMENTS, CHAPTERS, CRISES, UPGRADE_OFFERS, UPGRADES, STORY_CRISIS_IDS, makeChapter } from '../src/content'
import {
  commit, jumpToChapter, lossReason, newGame, options, perform, predict, rating, requiresChoice,
  selectUpgrade, undo, type Difficulty, type State,
} from '../src/engine'
import { saveGame, loadGame, readProfile } from '../src/storage'
import { simulateNetwork, tripThreshold } from '../src/simulation'

const difficulties: Difficulty[] = ['easy', 'normal', 'hard']
const campaign = (difficulty: Difficulty = 'normal') => newGame({ mode: 'campaign', seed: 72, difficulty })
const choose = (state: State, index: number) => perform(state, { type: 'choice', index })
const installForTest = (id: string, chapter: number) => jumpToChapter({ ...campaign(), upgrades: [id] }, chapter)

it('requires an affordable crisis response in the engine, but permits a silent shift if all replies are unaffordable', () => {
  const opening = campaign()
  expect(requiresChoice(opening)).toBe(true)
  expect(commit(opening)).toBe(opening)
  expect(commit(choose(opening, 0)).turn).toBe(1)
  const noSupplies = { ...jumpToChapter(opening, 2), crisis: 'relay-fire', actions: 0, parts: 0, fuel: 0 }
  expect(requiresChoice(noSupplies)).toBe(true) // Withdrawal is always affordable.
  const bothCost = Object.values(CRISES).find(event =>
    event.choices.every(choice => (choice.actions ?? 0) < 0 || (choice.parts ?? 0) < 0 || (choice.fuel ?? 0) < 0))
  expect(bothCost).toBeDefined()
  const blocked = { ...noSupplies, crisis: bothCost!.id }
  expect(requiresChoice(blocked)).toBe(false)
  expect(commit(blocked).turn).toBe(blocked.turn + 1)
})

it('treats each final service as independently mandatory on hour 72', () => {
  const state = { ...jumpToChapter(campaign(), 3), turn: 23, stability: 80, crisis: 'final-contact' }
  const supplied = ['hospital', 'water', 'radio']
  const forecast = { ...predict(state), stability: 70, powered: supplied }
  expect(lossReason(state, forecast)).toBeNull()
  for (const id of supplied) {
    const power = supplied.filter(site => site !== id)
    const site = state.nodes.find(node => node.id === id)!
    expect(lossReason(state, { ...forecast, powered: power })?.en).toContain(site.name.en)
    expect(lossReason({ ...state, turn: 22 }, { ...forecast, powered: power })).toBeNull()
  }
})

it('awards the fifteen achievements when their conditions are satisfied', () => {
  const sector = jumpToChapter(campaign('easy'), 3)
  const equipment = (id: string) => sector.nodes.find(node => node.id === id)!
  const hospital = { ...equipment('hospital'), priority: 3 }
  const nodes = [
    hospital, equipment('water'), equipment('radio'), equipment('generator'),
    { ...equipment('battery'), batteryMode: 'discharge' as const, charge: hospital.demand! },
  ]
  const lines = [
    { id: 'to-hospital', a: 'battery', b: 'hospital' },
    { id: 'to-water', a: 'generator', b: 'water' },
    { id: 'to-radio', a: 'generator', b: 'radio' },
  ].map(line => ({ ...line, capacity: 6, heat: 0, enabled: true, damaged: false, protected: false }))
  const ready: State = {
    ...sector, turn: 23, crisis: 'final-contact', stability: 80, trust: 82, nodes, lines,
    stats: { ...sector.stats, repairs: 4, reinforced: 2 },
    sectorStats: { ...sector.sectorStats, hospital: 5, water: 4, radio: 5, perfect: 5, fuel: 4, shields: 1 },
    log: [{ ru: 'Стабильность города упала ниже 35.', en: 'City stability fell below 35.' }],
  }
  const after = commit(choose(ready, 2))
  expect(after.status).toBe('won')
  expect(new Set(after.achievements)).toEqual(new Set(ACHIEVEMENTS.map(item => item.id)))

  const earlier = commit(choose({ ...ready, turn: 22, trust: 80 }, 2))
  expect(earlier.status).toBe('playing')
  expect(earlier.achievements).not.toContain('survivor')
  expect(earlier.achievements).not.toContain('perfect-shift')
})

it('forces radio silence with Backup Frequency without damaging the protected transmitter', () => {
  const base = { ...installForTest('radio', 3), turn: 20, crisis: 'frequency' }
  const powered = perform(base, { type: 'rotate', id: 'east' })
  const state = predict(choose(base, 0)).powered.includes('radio') ? base : powered
  const filter = choose(state, 0)
  expect(predict(filter).powered).toContain('radio')
  const silent = choose(filter, 2)
  const forecast = predict(silent)
  expect(forecast.powered).not.toContain('radio')
  expect(forecast.outageCause.radio).toBe('voluntaryShutdown')
  expect(forecast.threats).not.toContain('radio')
  expect(forecast.faults).not.toContain('radio')
  expect(undo(silent)).toEqual(filter)
  const after = commit(silent)
  expect(after.lastPowered).not.toContain('radio')
  expect(after.nodes.find(node => node.id === 'radio')?.damaged).toBe(false)
  expect(predict(after).powered).toContain('radio')
})

it('uses trial demand in the forecast and restores the original demand when a request fails', () => {
  const base = { ...campaign(), crisis: 'oxygen', stability: 80 }
  const state = choose(base, 0)
  const trial = predict(state)
  const hospital = base.nodes.find(node => node.id === 'hospital')!
  expect(trial.demandByNode.hospital).toBe(hospital.demand! + 1)
  expect(trial.powered).not.toContain('hospital')
  expect(trial.stabilityChanges).toContainEqual({
    label: { en: 'Request failed without power', ru: 'Заявка сорвалась без питания' }, amount: -3,
  })
  const next = commit(state)
  expect(next.nodes.find(node => node.id === 'hospital')?.demand).toBe(hospital.demand)
  expect(next.pending).toEqual([])
})

it('explains the exact stability delta, including arrival of an earlier request and the scale limit', () => {
  const base = { ...campaign('hard'), stability: 1, pending: [{ turn: 1, stability: 7 }] }
  const forecast = predict(choose(base, 0))
  expect(forecast.stability).toBe(7)
  expect(forecast.stabilityChanges.reduce((sum, item) => sum + item.amount, 0)).toBe(6)
  expect(forecast.stabilityChanges.map(item => item.label.en)).toEqual(expect.arrayContaining([
    'Hospital without power', 'Shift pressure', '0–100% limit', 'Delayed effects',
  ]))
})

describe('Persistent profile and turn', () => {
  afterEach(() => vi.unstubAllGlobals())

  function memoryStorage() {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    })
  }

  it('migrates the legacy record without assigning it to an arbitrary difficulty and updates winning records independently', () => {
    memoryStorage()
    localStorage.setItem('blackout72.profile', JSON.stringify({ achievements: ['first-light'], best: 601 }))
    expect(readProfile()).toEqual({ achievements: ['first-light'], best: { easy: 0, normal: 0, hard: 0 }, legacyBest: 601 })
    const easy: State = { ...jumpToChapter(campaign('easy'), 3), turn: 24, status: 'won', stability: 87 }
    const hard: State = { ...easy, difficulty: 'hard', stability: 34 }
    saveGame(easy)
    saveGame(hard)
    saveGame({ ...hard, stability: 10 })
    saveGame({ ...easy, difficulty: 'normal', status: 'lost' })
    expect(readProfile()).toMatchObject({ best: { easy: rating(easy), normal: 0, hard: rating(hard) }, legacyBest: 601 })
  })

  it('round-trips an unfinished shift with equipment, crisis selection and undo history', () => {
    memoryStorage()
    const base = campaign()
    const equipment = perform(base, { type: 'start', id: 'generator' })
    const draft = choose(equipment, 0)
    expect(saveGame(draft)).toBe(true)
    expect(loadGame()).toEqual(draft)
    saveGame(undo(loadGame()!))
    expect(loadGame()).toEqual(equipment)
    expect(undo(loadGame()!)).toEqual(base)
  })
})

it.each(difficulties)('generates legal, reproducible crises for 100 distinct seeds on %s', difficulty => {
  const seen = new Set<string>()
  for (let i = 1; i <= 100; i++) {
    const seed = i * 4093 + 17
    const base = newGame({ mode: 'crisis', seed, difficulty })
    for (const [index, template] of CHAPTERS.entries()) {
      const generated = makeChapter(index, seed, 'crisis')
      expect(generated).toEqual(makeChapter(index, seed, 'crisis'))
      for (const [shift, [crisis]] of generated.schedule.entries()) {
        seen.add(crisis)
        expect(template.schedule[shift]).toContain(crisis)
      }
      let state = jumpToChapter(base, index)
      for (let shift = 0; shift < 6; shift++) {
        const [crisis] = generated.schedule[shift]
        if (state.status !== 'playing') break
        expect(state.crisis).toBe(crisis)
        const planned = CRISES[crisis].choices.map((_, option) => choose(state, option))
          .find(next => next !== state) ?? state
        const forecast = predict(planned)
        expect(forecast.stabilityChanges.reduce((sum, item) => sum + item.amount, 0))
          .toBe(forecast.stability - state.stability)
        state = commit(planned)
        expect(state).toMatchObject({ turn: index * 6 + shift + 1, fuel: forecast.fuel, parts: forecast.parts, stability: forecast.stability })
      }
    }
  }
  expect(seen).toEqual(new Set(Object.keys(CRISES).filter(id => !STORY_CRISIS_IDS.includes(id))))
})

it('offers and installs all sixteen upgrades across the seeded handovers', () => {
  const installed = new Set<string>()
  for (let chapter = 0; chapter < UPGRADE_OFFERS.length; chapter++) {
    for (let seed = 0; seed < 100; seed++) {
      const base = newGame({ mode: 'crisis', seed, difficulty: 'normal' })
      const state: State = { ...jumpToChapter(base, chapter), turn: (chapter + 1) * 6, status: 'upgrade' }
      for (const id of options(state)) {
        const next = selectUpgrade(state, id)
        expect(next.upgrades).toContain(id)
        expect(next.chapterStart.upgrades).toContain(id)
        expect(next.chapter).toBe(chapter + 1)
        installed.add(id)
      }
    }
  }
  expect(installed).toEqual(new Set(UPGRADES.map(item => item.id)))
})

it('accounts for alternative supplies, reinforcement, recovery and load upgrades', () => {
  const current = jumpToChapter(campaign(), 2)
  const find = (state: State, id: string) => state.nodes.find(node => node.id === id)!
  for (const [id, key, equipment, delta] of [
    ['reserve', 'output', 'reserve', 2], ['battery', 'capacity', 'battery', 3],
    ['lighting', 'demand', 'housing', -1],
  ] as const) {
    expect(find(installForTest(id, 2), equipment)[key]).toBe(find(current, equipment)[key]! + delta)
  }
  expect(installForTest('fuel', 2).fuel).toBe(current.fuel + 3)
  expect(installForTest('warehouse', 2).parts).toBe(current.parts + 2)
  const clinicCapacity = (state: State) => state.lines.find(line => line.id === 'hospital-feed')!.capacity
  expect(clinicCapacity(installForTest('reinforcement', 2))).toBe(clinicCapacity(current) + 2)
  const repair = (state: State) => perform(state, { type: 'repair', id: 'west-housing' })
  for (const [state, cost] of [[campaign(), 2], [installForTest('recovery', 0), 1]] as const) {
    expect(repair(state).parts).toBe(state.parts - cost)
    expect(repair(state).lines.find(line => line.id === 'west-housing')).toMatchObject({ damaged: false, enabled: true, heat: 0 })
  }
  expect(tripThreshold(['cables'])).toBe(4)
})

it('uses efficiency, dispatch, cooling, fuse and substation upgrades as described', () => {
  const base = jumpToChapter(campaign(), 1)
  const fuel = (state: State) => predict(state).fuelSpent
  expect(fuel(base)).toBeGreaterThan(0)
  expect(fuel({ ...base, upgrades: ['efficiency'] })).toBe(0)
  expect(fuel({ ...base, upgrades: ['efficiency'], turn: 7 })).toBe(fuel(base))

  const source = { ...base.nodes.find(node => node.id === 'generator')!, output: 3 }
  const hospital = { ...base.nodes.find(node => node.id === 'hospital')!, demand: 2, priority: 1 }
  const water = { ...base.nodes.find(node => node.id === 'water')!, demand: 3, priority: 1 }
  const template = base.lines[0]
  const feeders = [hospital, water].map(node => ({
    ...template, id: node.id, a: source.id, b: node.id, capacity: 4, heat: 2,
    enabled: true, damaged: false, aPort: undefined, bPort: undefined,
  }))
  const simulate = (upgrades: string[]) => simulateNetwork({ ...base, upgrades }, [source, hospital, water], feeders)
  expect(simulate([]).powered).toEqual(['hospital'])
  expect(simulate(['dispatch']).powered).toEqual(['water'])
  expect(simulate(['cooling']).heat.hospital).toBe(0)

  const finalBase = jumpToChapter(campaign(), 3)
  const final = { ...finalBase, crisis: 'phase-fault' }
  const substationThreat = Object.values(CRISES).find(event => event.threat?.target === 'east')!
  const exposed = { ...final, crisis: substationThreat.id }
  expect(predict(exposed).threats).toContain('east')
  expect(predict({ ...exposed, upgrades: ['substation'] }).threats).not.toContain('east')

  const fuseState = {
    ...base, crisis: 'cold-storage', nodes: [{ ...source, output: 2 }, hospital],
    lines: [{ ...feeders[0], capacity: 2 }],
  }
  expect(predict(fuseState).tripped).toEqual(['hospital'])
  expect(predict({ ...fuseState, upgrades: ['fuse'] }).tripped).toEqual([])
  expect(predict({ ...fuseState, upgrades: ['fuse'], turn: 7 }).tripped).toEqual(['hospital'])
})
