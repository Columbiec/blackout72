import type { Copy, MissionId } from '../missions/core'
import { campaigns } from './data'
import { difficulties, windowHours, type Expedition } from './expedition'

export interface CampaignRecord {
  seed: number
  title: Copy
  success: boolean
  difficulty: Expedition['difficulty']
  visited: number
  finds: number
}

const key = (id: MissionId) => `blackout72.campaign.v1.${id}`
interface Slot {
  run?: Expedition
  history: CampaignRecord[]
}

function read(id: MissionId): Slot {
  try {
    const data = JSON.parse(localStorage.getItem(key(id)) ?? 'null')
    const run = data?.run
    const history = Array.isArray(data?.history)
      ? data.history.filter(
          (item: CampaignRecord) =>
            item &&
            Number.isInteger(item.seed) &&
            Array.isArray(item.title) &&
            item.title.length === 2 &&
            item.title.every((part) => typeof part === 'string') &&
            typeof item.success === 'boolean' &&
            difficulties.includes(item.difficulty) &&
            Number.isInteger(item.visited) &&
            Number.isInteger(item.finds),
        )
      : []
    const places = campaigns[id].places
    const validPlace = (item: number) =>
      Number.isInteger(item) && !!places[item]
    if (
      run?.version === 1 &&
      Number.isInteger(run.seed) &&
      run.seed >= 0 &&
      run.seed <= 0xffffffff &&
      difficulties.includes(run.difficulty) &&
      ['briefing', 'field', 'operation'].includes(run.phase) &&
      validPlace(run.place) &&
      [run.visited, run.known].every(
        (list) =>
          Array.isArray(list) && list.every(validPlace) && list.includes(0),
      ) &&
      Array.isArray(run.finds) &&
      run.finds.every((item: unknown) => {
        if (typeof item !== 'string' || !/^\d+:\d+$/.test(item)) return false
        const [place, zone] = item.split(':').map(Number)
        return !!places[place]?.zones[zone]
      }) &&
      Number.isInteger(run.hour) &&
      run.hour >= 0 &&
      run.hour <= windowHours[run.difficulty as Expedition['difficulty']] &&
      Number.isInteger(run.exposure) &&
      run.exposure >= 0 &&
      typeof run.radio === 'boolean' &&
      typeof run.rest === 'boolean' &&
      [undefined, 'share', 'retain', 'install'].includes(run.decision)
    )
      return { run, history }
    return { history }
  } catch {
    return { history: [] }
  }
}

function write(id: MissionId, slot: Slot) {
  try {
    localStorage.setItem(key(id), JSON.stringify(slot))
    return true
  } catch {
    return false
  }
}

export const savedCampaign = (id: MissionId) => read(id).run
export const campaignHistory = (id: MissionId) => read(id).history
export const saveCampaign = (id: MissionId, run: Expedition) =>
  write(id, { ...read(id), run })

export function recordCampaign(id: MissionId, result: CampaignRecord) {
  const slot = read(id)
  if (slot.history.some(({ seed }) => seed === result.seed)) return true
  return write(id, { ...slot, history: [result, ...slot.history] })
}
