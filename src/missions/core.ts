import type { Preparation } from '../campaigns/expedition'
import type { Language } from '../ui/strings'

export type Copy = readonly [ru: string, en: string]
export const local = (lang: Language, copy: Copy) => copy[lang === 'ru' ? 0 : 1]
export const clamp = (value: number, max = 100) =>
  Math.max(0, Math.min(max, value))
export const sample = (seed: number, step: number, size: number) => {
  const mixed = Math.imul((seed + step + 1) ^ 0x9e3779b9, 0x85ebca6b)
  return ((mixed ^ (mixed >>> 16)) >>> 0) % size
}

export interface Ending {
  success: boolean
  title: Copy
  report: Copy
}

export interface Run {
  log: Copy[]
  ending?: Ending
}

export interface MissionEngine<S extends Run> {
  init(seed: number, preparation?: Preparation): S
  step(state: S, action: string, seed: number): S
}

export const ending = (
  success: boolean,
  title: Copy,
  report: Copy,
): Ending => ({ success, title, report })

export const missions = {
  christmas: {
    title: ['Рождество без света', 'Christmas Blackout'],
    genre: ['Зимнее выживание', 'Winter survival'],
    brief: [
      'Отопление в доме встало. В квартире остывают стены, а на улице начинается метель. Продержитесь трое суток вместе с семьёй.',
      'The building has lost heat. The walls are cooling and a storm is moving in. Keep your family alive for three days.',
    ],
  },
  power: {
    title: ['Последняя энергия', 'The Last Power'],
    genre: ['Управление энергосетью', 'Power management'],
    brief: [
      'Внешний ввод обесточен. Девять объектов ждут питания от двух резервных групп. Удержите больницу и насосную до восстановления сети через 72 часа.',
      'The intertie is down. Nine sites are waiting for power from two backup banks. Keep the hospital and pumps running until the grid returns in 72 hours.',
    ],
  },
  whiteout: {
    title: ['Белая мгла', 'Whiteout Rescue'],
    genre: ['Поиск и спасение', 'Search and rescue'],
    brief: [
      'До закрытия дорог 24 часа. Отправьте спасателей по карте, проверьте радиосигналы и отвезите людей на базу.',
      'Roads close in 24 hours. Route your team across the map, verify calls and bring survivors back to base.',
    ],
  },
  signal: {
    title: ['Мёртвый сигнал', 'Dead Signal'],
    genre: ['Расследование', 'Investigation'],
    brief: [
      'В сводке первым стоит пожар. Порядок записей вызывает сомнения. Найдите причину отключения и передайте выводы по последнему радиоканалу.',
      'The briefing puts the fire first. The records raise doubts about the sequence. Find the cause of the outage and transmit your findings on the last radio channel.',
    ],
  },
  shelter: {
    title: ['Последнее убежище', 'The Last Shelter'],
    genre: ['Социальное выживание', 'Social survival'],
    brief: [
      'В спортзале 36 человек. На трое суток нужны еда, дежурные и порядок. Удержите убежище вместе до открытия дороги.',
      'Thirty-six people are sleeping in the gym. They need food, shifts and ground rules for three days. Keep the shelter together until the road opens.',
    ],
  },
} satisfies Record<string, { title: Copy; genre: Copy; brief: Copy }>

export type MissionId = keyof typeof missions
export const missionIds = Object.keys(missions) as MissionId[]
export const art = (id: MissionId) =>
  `${import.meta.env.BASE_URL}media/missions/${id}.webp`
