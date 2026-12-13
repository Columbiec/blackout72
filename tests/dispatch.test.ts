import { expect, it } from 'vitest'
import { CRISES } from '../src/content'
import { balanceStep } from '../src/balance'
import { commit, jumpToChapter, newGame, perform, predict, selectUpgrade, undo, type Op, type State } from '../src/engine'
import { exportGame, importGame } from '../src/storage'
import type { ScenarioId } from '../src/scenarios'

const reply = (state: State, index: number) => perform(state,{type:'choice',index})
const draft = (state: State, ...orders: Op[]) => orders.reduce(perform,state)

function affordableReply(state: State) {
  return CRISES[state.crisis].choices.map((_,index) => reply(state,index)).find(next => next !== state) ?? state
}

function finish(planned: State) {
  const forecast = predict(planned)
  const after = commit(planned)
  expect(after.turn).toBe(planned.turn + 1)
  expect(after).toMatchObject({
    fuel:forecast.fuel, parts:forecast.parts, stability:forecast.stability, lastPowered:forecast.powered,
  })
  return after
}

it.each([0,1])('plays training plan %i and resolves fuel, the hot feeder and the last two parts', branch => {
  const initial = newGame({mode:'campaign', seed:72, difficulty:'normal', scenario:'demo'})
  const withoutPower = reply(initial,0)
  expect(commit(withoutPower)).toBe(withoutPower)
  const first = draft(initial,{type:'start',id:'generator'},{type:'toggle',id:'gen-west'},{type:'choice',index:0})
  expect(predict(first).powered).toEqual(expect.arrayContaining(['hospital','water','housing']))
  const hot = finish(first)
  const risky = predict(reply(hot,1))
  expect(risky.tripped).toContain('gen-west')
  expect(risky.tripLoads['gen-west']).toBe(4)
  expect(risky.outageTarget.water).toBe('gen-west')
  const safer = reply(hot,0)
  expect(predict(safer).powered).toContain('water')
  expect(predict(safer).powered).not.toContain('housing')
  expect(predict(safer).tripped).toEqual([])
  expect(undo(safer)).toEqual(hot)
  const final = finish(safer)
  const result = finish(reply(final,branch))
  expect(result).toMatchObject({turn:3,status:'won',parts:branch === 0 ? 0 : 2})
  expect(result.lastPowered.includes('water')).toBe(branch === 0)
  expect(result.lastPowered).toEqual(expect.arrayContaining(['hospital','radio','housing']))
})

it.each([0,1])('remembers both radio decisions on branch %i across handover, save and undo', index => {
  const start = newGame({mode:'campaign', seed:72, difficulty:'normal'})
  let state = start
  for (let turn = 0; turn < 4; turn++) state = balanceStep(state,'combined')
  expect(state.crisis).toBe('pump-kit')
  const choice = reply(state,index)
  expect(undo(importGame(exportGame(choice))!)).toEqual(state)
  state = finish(choice)
  state = finish(affordableReply(state))
  state = selectUpgrade(state,'efficiency')
  state = finish(affordableReply(state))
  state = importGame(exportGame(state))!
  expect(state.crisis).toBe(index === 0 ? 'pump-ready' : 'pump-wait')
  expect(predict(reply(state,0)).demandByNode.water - predict(state).demandByNode.water).toBe(index === 0 ? 1 : 0)

  state = jumpToChapter(state,2)
  state = finish(affordableReply(state))
  state = finish(affordableReply(state))
  expect(state.crisis).toBe('relay-team')
  state = finish(reply(state,index))
  while (state.turn < 21 && (state.status === 'playing' || state.status === 'upgrade')) state = balanceStep(state,'combined')
  expect(state.crisis).toBe(index === 0 ? 'relay-ready' : 'relay-alone')
  const candidate = reply(state,0)
  expect(predict(candidate).threats).not.toContain('radio')
  expect(predict(state).parts - predict(candidate).parts).toBe(index === 0 ? 0 : 1)
  expect(importGame(exportGame(candidate))).toEqual(candidate)
})

it('loads a legacy run without radio memory or a scenario', () => {
  const defaults = newGame({mode:'campaign',seed:72,difficulty:'normal'})
  const legacy = {...defaults,radioMemory:undefined,chapterStart:{...defaults.chapterStart,radioMemory:undefined}}
  expect(importGame(exportGame(legacy))).toMatchObject({turn:0,crisis:'triage'})
})

const scenarios: Record<ScenarioId, [Op[], Op[]]> = {
  hospital: [
    [{type:'repair',id:'hospital-feed'}],
    [{type:'repair',id:'west-housing'},{type:'toggle',id:'hospital-bypass'}],
  ],
  water: [
    [{type:'priority',id:'water'}],
    [{type:'toggle',id:'water-bypass'}],
  ],
  radio: [
    [{type:'toggle',id:'east-radio'},{type:'upgrade',id:'gen-east'}],
    [{type:'toggle',id:'radio-bypass'}],
  ],
}

for (const [scenario, routes] of Object.entries(scenarios)) {
  it.each(routes.map((route,index) => ({route,index})))(`${scenario} wins from distinct opening $index`, ({route}) => {
    const initial = newGame({mode:'campaign',seed:72,difficulty:'normal',scenario:scenario as ScenarioId})
    let state = draft(initial,...route)
    expect(predict(state).powered).toContain(scenario)
    state = finish(affordableReply(state))
    state = importGame(exportGame(state))!
    expect(state.scenario).toBe(scenario)
    while (state.status === 'playing' || state.status === 'upgrade') state = balanceStep(state,'combined')
    expect(state).toMatchObject({turn:24,status:'won'})
  })
}

it('records scenario objectives and carries their reward through a round-trip save', () => {
  let state = newGame({mode:'campaign',seed:72,difficulty:'normal',scenario:'hospital'})
  while (state.turn < 6 && state.status === 'playing') state = balanceStep(state,'combined')
  expect(state).toMatchObject({status:'upgrade',scenarioMilestones:1})
  const restored = importGame(exportGame(state))!
  const next = selectUpgrade(restored,'efficiency')
  const withoutReward = selectUpgrade({...restored,scenarioMilestones:0},'efficiency')
  expect(next.parts).toBe(withoutReward.parts+1)
  expect(next.scenarioMilestones).toBe(1)
})
