import { expect, it } from 'vitest'
import { campaigns } from '../src/campaigns/data'
import {
  expeditionStep,
  freshExpedition,
  outcome,
  preparation,
  travelOptions,
  type Expedition,
} from '../src/campaigns/expedition'
import { ending, missionIds } from '../src/missions/core'

it.each(missionIds)(
  '%s keeps an alternate road to the cache and a reachable hidden outcome',
  (id) => {
    const data = campaigns[id]
    const fullReport = ending(true, ['Победа', 'Victory'], ['Отчёт', 'Report'])
    for (const seed of [0, 1, 123, 0xffffffff]) {
      let run = freshExpedition(seed)
      const step = (action: Parameters<typeof expeditionStep>[2]) => {
        const previous: Expedition = run
        run = expeditionStep(data, run, action)
        expect(run).not.toBe(previous)
      }
      step({ type: 'deploy', difficulty: 'easy' })
      expect(expeditionStep(data, run, { type: 'travel', to: 3 })).toBe(run)
      step({ type: 'search', zone: 0 })
      step({ type: 'travel', to: 1 })
      step({ type: 'search', zone: 0 })
      step({ type: 'search', zone: 1 })
      expect(travelOptions(data, run, 3)[0].blocked).toBe(false)
      step({ type: 'travel', to: 3 })
      step({ type: 'search', zone: 0 })
      expect(preparation(id, run)).toMatchObject({
        stock: true,
        ally: true,
        documents: 1,
      })
      step({ type: 'travel', to: 1 })
      if (!travelOptions(data, run, 2).length) step({ type: 'travel', to: 0 })
      step({ type: 'travel', to: 2 })
      step({ type: 'search', zone: 0 })
      step({ type: 'decide', decision: 'share' })
      expect(preparation(id, run)).toMatchObject({
        stock: false,
        shared: true,
        documents: 2,
      })
      expect(outcome(id, run, fullReport).title).not.toEqual(fullReport.title)
      step({ type: 'handoff' })
      expect(expeditionStep(data, run, { type: 'radio' })).toBe(run)
    }
  },
)
