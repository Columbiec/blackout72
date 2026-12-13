import { useEffect, useState } from 'react'
import { preparation, type Expedition } from '../campaigns/expedition'
import { dispatchAudio } from '../ui/audio'
import type { MissionEngine, MissionId, Run } from './core'

interface MissionRecord {
  version: 1
  seed: number
  actions: string[]
}
const key = (id: MissionId, campaign?: Expedition) =>
  campaign ? `blackout72.campaign.operation.${id}` : `blackout72.mission.${id}`

function read(id: MissionId, campaign?: Expedition): MissionRecord | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key(id, campaign)) ?? 'null')
    if (
      data?.version === 1 &&
      (!campaign || campaign.seed === data.seed) &&
      Number.isInteger(data.seed) &&
      data.seed >= 0 &&
      data.seed <= 0xffffffff &&
      Array.isArray(data.actions) &&
      data.actions.every(
        (item: unknown) => typeof item === 'string' && item.length <= 32,
      )
    ) {
      return data
    }
  } catch {
    /* A damaged or inaccessible save can be replaced by a new run. */
  }
}

export function hasMissionSave(id: MissionId) {
  return read(id) !== undefined
}

const fresh = (): MissionRecord => ({
  version: 1,
  seed: crypto.getRandomValues(new Uint32Array(1))[0],
  actions: [],
})

function save(id: MissionId, record: MissionRecord, campaign?: Expedition) {
  try {
    localStorage.setItem(key(id, campaign), JSON.stringify(record))
    return true
  } catch {
    return false
  }
}

export function useMission<S extends Run>(
  id: MissionId,
  engine: MissionEngine<S>,
  restart: boolean,
  campaign?: Expedition,
) {
  const [session, setSession] = useState(() => {
    const record =
      (restart ? undefined : read(id, campaign)) ??
      (campaign ? { ...fresh(), seed: campaign.seed } : fresh())
    const state = record.actions.reduce(
      (current, action) => engine.step(current, action, record.seed),
      engine.init(record.seed, campaign && preparation(id, campaign)),
    )
    return { record, state }
  })
  const [saveError, setSaveError] = useState(false)
  const { record, state } = session
  useEffect(() => {
    if (restart && record.actions.length === 0)
      setSaveError(!save(id, record, campaign))
  }, [id, record, restart, campaign])

  function act(action: string) {
    const next = engine.step(state, action, record.seed)
    if (next === state) return
    const saved: MissionRecord = {
      ...record,
      actions: [...record.actions, action],
    }
    setSession({ record: saved, state: next })
    setSaveError(!save(id, saved, campaign))
    dispatchAudio.play(
      next.ending ? (next.ending.success ? 'win' : 'lose') : 'select',
    )
  }
  function replay() {
    const next = fresh()
    if (id === 'signal' && next.seed % 2 === record.seed % 2)
      next.seed = (next.seed ^ 1) >>> 0
    setSession({ record: next, state: engine.init(next.seed) })
    setSaveError(!save(id, next))
    dispatchAudio.play('start')
  }
  return { state, seed: record.seed, act, replay, saveError }
}
