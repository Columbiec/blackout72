import {
  clamp,
  ending,
  sample,
  type Copy,
  type MissionEngine,
  type Run,
} from './core'

export const sectors: Copy[] = [
  ['База', 'Base'],
  ['Северная развязка', 'North junction'],
  ['Школа', 'School'],
  ['Радиомачта', 'Radio mast'],
  ['Автостанция', 'Bus depot'],
  ['Тоннель', 'Tunnel'],
  ['Склад', 'Warehouse'],
  ['Трасса', 'Highway'],
  ['Котельная', 'Boiler plant'],
  ['Дворы', 'Housing courts'],
  ['Мост', 'Bridge'],
  ['Переезд', 'Rail crossing'],
]
interface Call {
  sector: number
  count: number
  deadline: number
  hour: number
  text: Copy
}
function calls(seed: number): Call[] {
  return [
    {
      sector: 1,
      count: 2,
      deadline: 11,
      hour: 0,
      text: [
        'Легковая у отбойника. В салоне двое.',
        'A car against the guardrail. Two people inside.',
      ],
    },
    {
      sector: 4,
      count: 1,
      deadline: 12,
      hour: 0,
      text: [
        'Сторож в кабине диспетчера. Плохо себя чувствует.',
        'A watchman in the dispatch booth. He sounds unwell.',
      ],
    },
    {
      sector: 2,
      count: 3,
      deadline: 17,
      hour: 2,
      text: [
        'Трое ждут у служебного входа.',
        'Three people waiting by the service entrance.',
      ],
    },
    {
      sector: 5,
      count: sample(seed, 1, 2),
      deadline: 14,
      hour: 4,
      text: [
        'Повтор вызова. Машина под тоннелем, время записи неизвестно.',
        'Repeated call. Car in the tunnel. No timestamp on the recording.',
      ],
    },
    {
      sector: 8,
      count: 2,
      deadline: 22,
      hour: 6,
      text: [
        'Двое рабочих во дворе котельной.',
        'Two workers in the boiler yard.',
      ],
    },
    {
      sector: 9,
      count: 2,
      deadline: 23,
      hour: 9,
      text: [
        'Пришёл сигнал с придомовой парковки.',
        'Distress call from the residential car park.',
      ],
    },
    {
      sector: 7,
      count: 1,
      deadline: 23,
      hour: 12,
      text: [
        'Грузовик стоит на обочине. Водитель вышел на связь.',
        'Truck stopped on the shoulder. The driver called in.',
      ],
    },
  ]
}
export const rescuers: Copy[] = [
  ['Марина · фельдшер', 'Marina · paramedic'],
  ['Павел · водитель', 'Pavel · driver'],
  ['Антон · поисковик', 'Anton · search specialist'],
]
interface Whiteout extends Run {
  hour: number
  position: number
  fuel: number
  med: number
  team: number
  roster: number[]
  condition: number[]
  onboard: number
  rescued: number
  visited: number[]
  cleared: number[]
  verified: number[]
  taken: Record<number, number>
  vehicle: 'van' | 'scout'
  resupplied: boolean
}
export const weather = (hour: number, seed: number) =>
  [1, 2, 3, 2, 1, 2][Math.min(5, Math.floor(hour / 4))] +
  Number(sample(seed, Math.floor(hour / 6), 4) === 0)
export const fitCrew = (s: Whiteout) =>
  s.roster.filter((i) => s.condition[i] >= 25)
export const capacity = (s: Whiteout) => (s.vehicle === 'van' ? 4 : 2)
export const adjacent = (a: number, b: number) =>
  Math.abs((a % 4) - (b % 4)) +
    Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) ===
  1
const roadKey = (a: number, b: number) => Math.min(a, b) * 12 + Math.max(a, b)
export function route(s: Whiteout, target: number, seed: number) {
  const key = roadKey(s.position, target)
  const snow = Math.max(0, weather(s.hour, seed) + sample(seed, key, 3) - 2)
  const blocked = snow >= 4 && !s.cleared.includes(key)
  const difficult = snow >= 2 && !s.cleared.includes(key)
  return {
    key,
    blocked,
    hours: difficult && s.vehicle === 'van' ? 2 : 1,
    fuel:
      (difficult ? 2 : 1) +
      Number(
        s.vehicle === 'van' &&
          (fitCrew(s).length === 3 || !fitCrew(s).includes(1)),
      ),
    risk: difficult ? 5 + snow * 2 : 2,
  }
}
export const visibleCalls = (s: Whiteout, seed: number) =>
  calls(seed).filter(
    (call) =>
      call.hour <= s.hour &&
      (s.taken[call.sector] ?? 0) < Math.max(1, call.count),
  )
export const availableCall = (s: Whiteout, seed: number) =>
  visibleCalls(s, seed).find((call) => call.sector === s.position)
export const radioAvailable = (s: Whiteout, seed: number) =>
  s.position === 0 || s.position === 3 || weather(s.hour, seed) < 3
export function finishRescue(s: Whiteout) {
  const result =
    s.team <= 25 || s.condition.some((value) => value < 25)
      ? ending(
          false,
          ['Потеря части команды', 'Team losses'],
          [
            'Дальнейшие выезды отменены. Спасателям самим потребовалась помощь.',
            'Further sorties were called off. The rescuers needed help themselves.',
          ],
        )
      : s.rescued >= 6 && s.team >= 50 && s.fuel >= 3 && s.med >= 1
        ? ending(
            true,
            ['Операция завершена', 'Operation complete'],
            [
              'На базе приняли пострадавших. Группа готова к следующему вызову.',
              'Base received the survivors. The team is fit for another call.',
            ],
          )
        : s.rescued >= 4 && (s.fuel < 3 || s.med === 0 || s.team < 50)
          ? ending(
              true,
              [
                'Люди спасены, запасы исчерпаны',
                'Survivors safe, supplies spent',
              ],
              [
                'Людей приняли на базе, но запасов на новый выезд не осталось.',
                'The survivors reached base. The team has nothing left for another sortie.',
              ],
            )
          : s.rescued >= 3
            ? ending(
                true,
                ['Частичная эвакуация', 'Partial evacuation'],
                [
                  'Часть людей доставили на базу. Остальные вызовы переданы следующей смене.',
                  'Some survivors reached base. Pending calls were handed to the next shift.',
                ],
              )
            : ending(
                false,
                ['Операция сорвана', 'Operation failed'],
                [
                  'Дороги закрылись. Большинство вызовов остались без ответа.',
                  'The roads closed. Most of the calls went unanswered.',
                ],
              )
  return { ...s, ending: result }
}

export const whiteout: MissionEngine<Whiteout> = {
  init: (_seed, prep) => {
    const easy = Number(prep?.difficulty === 'easy')
    const hard = Number(prep?.difficulty === 'hard')
    return {
      hour: 0,
      position: 0,
      fuel: 34 + (prep?.stock ? 5 + prep.stockBonus : 0) + easy * 3 - hard * 2,
      med: 6 + (prep?.ally ? 2 : 0) + (prep?.shared ? 1 : 0),
      team: prep?.strain ? 92 : 100,
      roster: [0, 1, 2],
      condition: prep?.strain ? [92, 92, 92] : [100, 100, 100],
      onboard: 0,
      rescued: 0,
      visited: [0],
      cleared: prep?.installed ? [roadKey(0, 1)] : [],
      verified: [],
      taken: {},
      vehicle: 'van',
      resupplied: false,
      log: [
        [
          'База принимает пострадавших круглосуточно. При усилении метели ближайшие улицы закрываются.',
          'Base can receive survivors around the clock. Streets close as the storm intensifies.',
        ],
      ],
    }
  },
  step(s, action, seed) {
    if (s.ending) return s
    if (action === 'finish')
      return s.position === 0 && s.hour >= 8 ? finishRescue(s) : s
    if (action === 'van' || action === 'scout')
      return s.position === 0 && s.vehicle !== action
        ? { ...s, vehicle: action }
        : s
    if (/^crew:[0-2]$/.test(action)) {
      if (s.position !== 0) return s
      const i = Number(action.at(-1))
      const roster = s.roster.includes(i)
        ? s.roster.filter((member) => member !== i)
        : [...s.roster, i]
      return roster.some((member) => s.condition[member] >= 25)
        ? { ...s, roster }
        : s
    }
    const crew = fitCrew(s)
    const n: Whiteout = { ...s, log: [...s.log] }
    const recover = (amount: number) => {
      n.condition = n.condition.map((value) => clamp(value + amount))
      n.team = clamp(n.team + amount)
    }
    const strain = (amount: number) => {
      n.condition = n.condition.map((value, i) =>
        crew.includes(i)
          ? clamp(
              value - amount - (i === 1 && n.position !== s.position ? 2 : 0),
            )
          : value,
      )
      n.team = clamp(n.team - amount)
    }
    if (action === 'restock') {
      if (s.position || s.resupplied) return s
      n.hour += 2
      n.fuel += 12
      n.med += 3
      recover(12)
      n.resupplied = true
    } else if (action === 'wait') {
      n.hour++
      if (s.position === 0) recover(4)
    } else if (action === 'search') {
      const call = availableCall(s, seed)
      if (!call || s.onboard >= capacity(s) || !s.med || !crew.length) return s
      n.hour += crew.includes(2) ? 1 : 2
      const amount =
        n.hour <= call.deadline
          ? Math.min(
              call.count - (s.taken[call.sector] ?? 0),
              capacity(s) - s.onboard,
              s.med,
              crew.length,
            )
          : 0
      n.onboard += amount
      n.med -= amount
      strain(crew.includes(0) ? 2 : 5)
      n.taken = {
        ...s.taken,
        [call.sector]: amount
          ? (s.taken[call.sector] ?? 0) + amount
          : Math.max(1, call.count),
      }
      n.log.push(
        amount
          ? [
              `В машине теперь пострадавших: ${n.onboard}.`,
              `Survivors in the vehicle: ${n.onboard}.`,
            ]
          : [
              'На месте никого. Сигнал больше не актуален.',
              'No one here. The call is stale.',
            ],
      )
    } else {
      const match = /^(move|clear|radio):([0-9]|1[01])$/.exec(action)
      if (!match) return s
      const target = Number(match[2])
      if (match[1] === 'radio') {
        const call = visibleCalls(s, seed).find(
          (item) => item.sector === target,
        )
        if (!call || s.verified.includes(target) || !radioAvailable(s, seed))
          return s
        const dead = !call.count || s.hour >= call.deadline
        n.verified = [...s.verified, target]
        if (dead) n.taken = { ...s.taken, [target]: Math.max(1, call.count) }
        n.hour++
        n.log.push(
          dead
            ? ['Проверка по радио: сигнал устарел.', 'Radio check: stale call.']
            : [
                `На связи. Ожидают помощи: ${call.count - (s.taken[target] ?? 0)}.`,
                `Contact confirmed. Waiting for help: ${call.count - (s.taken[target] ?? 0)}.`,
              ],
        )
      } else {
        if (!adjacent(s.position, target)) return s
        const road = route(s, target, seed)
        if (match[1] === 'clear') {
          if (!road.blocked || s.fuel < 1) return s
          n.cleared = [...s.cleared, road.key]
          n.hour += 2
          n.fuel--
          strain(4)
        } else {
          if (road.blocked || s.fuel < road.fuel || s.hour + road.hours > 24)
            return s
          n.position = target
          n.hour += road.hours
          n.fuel -= road.fuel
          strain(
            Math.max(1, road.risk - (crew.length - 1) * 2) +
              (n.hour + 2 >= 24 && target !== 0 ? 4 : 0),
          )
          n.visited = s.visited.includes(target)
            ? s.visited
            : [...s.visited, target]
          if (target === 0 && s.onboard) {
            n.rescued += s.onboard
            n.onboard = 0
            recover(8)
            n.log.push([
              `На базе принято пострадавших: ${n.rescued}.`,
              `Total survivors delivered to base: ${n.rescued}.`,
            ])
          }
        }
      }
    }
    calls(seed)
      .filter((call) => call.hour > s.hour && call.hour <= n.hour)
      .forEach((call) => n.log.push(call.text))
    n.hour = Math.min(24, n.hour)
    return n.hour >= 24 || n.team <= 25 || fitCrew(n).length === 0
      ? finishRescue(n)
      : n
  },
}
