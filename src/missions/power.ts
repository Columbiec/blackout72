import {
  clamp,
  ending,
  sample,
  type Copy,
  type MissionEngine,
  type Run,
} from './core'

interface Site {
  name: Copy
  load: number
  priority: number
  line: number
  needs: number[]
  outage: Copy
}
export const sites: Site[] = [
  {
    name: ['Больница', 'Hospital'],
    load: 5,
    priority: 1,
    line: 1,
    needs: [1],
    outage: [
      'Операционный резерв быстро садится.',
      'Surgical backup drains quickly.',
    ],
  },
  {
    name: ['Насосная', 'Pumping station'],
    load: 3,
    priority: 1,
    line: 1,
    needs: [],
    outage: [
      'Больница теряет воду, котельная останавливается.',
      'The hospital loses water and the boiler shuts down.',
    ],
  },
  {
    name: ['Жилые кварталы', 'Housing'],
    load: 5,
    priority: 3,
    line: 2,
    needs: [3],
    outage: ['Растёт недовольство жителей.', 'Public anger rises.'],
  },
  {
    name: ['Котельная', 'Boiler plant'],
    load: 4,
    priority: 2,
    line: 2,
    needs: [1],
    outage: ['Дома остывают.', 'Homes lose heat.'],
  },
  {
    name: ['Узел связи', 'Communications'],
    load: 2,
    priority: 2,
    line: 1,
    needs: [],
    outage: [
      'У штаба нет связи с городом.',
      'The command post loses contact with the city.',
    ],
  },
  {
    name: ['Пожарная станция', 'Fire station'],
    load: 3,
    priority: 2,
    line: 2,
    needs: [1],
    outage: [
      'При пожаре бригада не прикроет линии.',
      'Crews cannot protect the lines during a fire.',
    ],
  },
  {
    name: ['Убежище', 'Shelter'],
    load: 3,
    priority: 2,
    line: 2,
    needs: [],
    outage: ['Жители требуют эвакуацию.', 'Residents demand an evacuation.'],
  },
  {
    name: ['Продовольственный склад', 'Food warehouse'],
    load: 2,
    priority: 3,
    line: 2,
    needs: [],
    outage: [
      'Холодильники не работают, растёт недовольство.',
      'Cold storage fails and public anger rises.',
    ],
  },
  {
    name: ['Аварийный штаб', 'Command post'],
    load: 2,
    priority: 2,
    line: 1,
    needs: [4],
    outage: [
      'Доступна только одна бригада.',
      'Only one crew can be dispatched.',
    ],
  },
]

interface Power extends Run {
  shift: number
  routes: number[]
  wear: number[]
  lines: number[]
  fuel: number
  parts: number
  crews: number
  anger: number
  reserve: number
  stable: number
  housing: number
  priority: number[]
}

export function previewPower(s: Power) {
  const capacity = s.lines.map((value, i) =>
    value > 0 ? (i === 0 ? 13 : 11) - (value === 1 ? 3 : 0) : 0,
  )
  const loads = capacity.map((_, i) =>
    sites.reduce(
      (sum, site, j) =>
        sum + (s.routes[j] === i + 1 && s.wear[j] > 0 ? site.load : 0),
      0,
    ),
  )
  const powered = sites.map((_, i) => {
    const route = s.routes[i]
    return (
      s.fuel > 0 &&
      route > 0 &&
      s.wear[i] > 0 &&
      loads[route - 1] <= capacity[route - 1]
    )
  })
  enforceDependencies(powered)
  let shed = false
  if (demand(powered) > s.fuel * 3) {
    // When diesel runs short, the controller drops the lowest operator priority first.
    const order = sites
      .map((_, i) => i)
      .sort(
        (a, b) =>
          s.priority[b] - s.priority[a] || sites[b].load - sites[a].load,
      )
    for (const i of order) {
      if (!powered[i]) continue
      powered[i] = false
      shed = true
      enforceDependencies(powered)
      if (demand(powered) <= s.fuel * 3) break
    }
  }
  return { capacity, loads, powered, shed }
}

function enforceDependencies(powered: boolean[]) {
  // Site dependencies form an acyclic graph. Propagate a failed dependency before outcomes are charged.
  for (let pass = 0; pass < sites.length; pass++) {
    sites.forEach((site, i) => {
      if (site.needs.some((j) => !powered[j])) powered[i] = false
    })
  }
}

function demand(online: boolean[]) {
  return online.reduce((sum, on, i) => sum + (on ? sites[i].load : 0), 0)
}

export const power: MissionEngine<Power> = {
  init: (_seed, prep) => {
    const easy = Number(prep?.difficulty === 'easy')
    const hard = Number(prep?.difficulty === 'hard')
    return {
      shift: 0,
      routes: [1, 1, 0, 2, 1, 0, 2, 0, 1],
      wear: [3, 3, 3, 3, 3, 3, 3, 3, 3],
      lines: [3, 3],
      fuel: 101 + easy * 5 - hard * 3 + (prep?.installed ? 9 : 0),
      parts:
        12 + (prep?.stock ? 3 + prep.stockBonus : 0) - (prep?.strain ? 1 : 0),
      crews: 2,
      anger: 15,
      reserve: 75 + (prep?.ally ? 6 : 0) + (prep?.shared ? 4 : 0),
      stable: 0,
      housing: 0,
      priority: sites.map((site) => site.priority),
      log: [
        [
          'Диспетчер внешней сети обещает подать напряжение через 72 часа. До тех пор работаем на резерве.',
          'The grid dispatcher expects the intertie back in 72 hours. Until then, run on backup.',
        ],
      ],
    }
  },
  step(s, action, seed) {
    if (s.ending) return s
    if (action !== 'commit' && action !== 'evacuate') {
      const match = /^(route|repair|line|priority):([0-8])(?::([0-3]))?$/.exec(
        action,
      )
      if (!match) return s
      const [, type, index, value] = match
      const i = Number(index)
      if (type === 'route' || type === 'priority') {
        const numeric = Number(value)
        if (
          !value ||
          (type === 'route' && numeric > 2) ||
          (type === 'priority' && numeric < 1)
        )
          return s
        const current = type === 'route' ? s.routes : s.priority
        if (current[i] === numeric) return s
        const updated = current.map((item, j) => (i === j ? numeric : item))
        return type === 'route'
          ? { ...s, routes: updated }
          : { ...s, priority: updated }
      }
      if (!s.parts || !s.crews || value !== undefined) return s
      const current = type === 'line' ? s.lines : s.wear
      if (i >= current.length || current[i] === 3) return s
      const repaired = current.map((item, j) => (i === j ? 3 : item))
      return {
        ...s,
        parts: s.parts - 1,
        crews: s.crews - 1,
        ...(type === 'line' ? { lines: repaired } : { wear: repaired }),
      }
    }
    const n: Power = {
      ...s,
      shift: s.shift + 1,
      wear: [...s.wear],
      lines: [...s.lines],
      log: [...s.log],
    }
    if (action === 'evacuate') {
      if (s.anger < 58 || !previewPower(s).powered[6]) return s
      return {
        ...s,
        ending: ending(
          false,
          ['Массовая эвакуация', 'Mass evacuation'],
          [
            'Убежище организовало вывоз. Городские службы переданы внешнему штабу.',
            'The shelter coordinated departures. A regional command took over city services.',
          ],
        ),
      }
    }
    const planned = previewPower(s)
    planned.loads.forEach((load, i) => {
      if (load > planned.capacity[i] && n.lines[i] > 0) {
        n.lines[i]--
        n.log.push([
          `Защита отключила линию ${i + 1}. Коммутатор повреждён.`,
          `Protection tripped line ${i + 1}. The switchgear is damaged.`,
        ])
      }
    })
    const online = planned.powered
    if (planned.shed)
      n.log.push([
        'Топлива на всю смену не хватило. Автоматика сняла часть нагрузки.',
        'Fuel ran short. Automatic shedding disconnected some loads.',
      ])
    n.fuel = clamp(s.fuel - Math.ceil(demand(online) / 3), 140)
    const critical = online[0] && online[1]
    n.reserve = clamp(s.reserve + (critical ? 8 : -22))
    n.stable += Number(critical)
    n.housing += Number(online[2])
    n.anger = clamp(
      s.anger +
        (online[2] ? -7 : 6) +
        (online[6] ? -2 : 4) +
        (online[7] ? -3 : 2),
    )
    n.crews = online[8] ? 2 : 1
    if (n.shift % 3 === 0) {
      const i = sample(seed, n.shift, sites.length)
      n.wear[i] = clamp(n.wear[i] - (n.shift === 6 && !online[5] ? 2 : 1), 3)
      n.log.push([
        `${sites[i].name[0]}: осмотр выявил повреждение оборудования.`,
        `${sites[i].name[1]}: inspection found equipment damage.`,
      ])
    }
    if (n.shift === 6 && !online[5]) {
      n.lines[1] = clamp(n.lines[1] - 1, 3)
      n.log.push([
        'Пожар повредил коммутатор линии 2. Пожарная часть была без питания.',
        'A fire damaged line 2 switchgear while the fire station was offline.',
      ])
    }
    if (n.shift === 8 && online[8]) {
      n.fuel += 12
      n.log.push([
        'Штаб принял машину с топливом. Запас пополнен на 12.',
        'Command received a fuel truck. Reserves increased by 12.',
      ])
    }
    if (n.reserve === 0 || (n.fuel === 0 && n.shift < 12)) {
      n.ending = ending(
        false,
        ['Коллапс энергосистемы', 'Grid collapse'],
        [
          'Резервы исчерпаны. Критические объекты отключились до восстановления ввода.',
          'Reserves are exhausted. Critical sites went dark before the intertie returned.',
        ],
      )
    } else if (n.shift === 12) {
      n.ending =
        n.stable < 8
          ? ending(
              false,
              ['Частичное восстановление', 'Partial restoration'],
              [
                'Внешняя сеть вернулась. Больница и насосная слишком долго работали с перебоями.',
                'The grid returned. The hospital and pumps suffered too many outages.',
              ],
            )
          : n.housing >= 7 && n.anger <= 40
            ? ending(
                true,
                ['Город стабилизирован', 'City stabilized'],
                [
                  'Город принял внешнее питание. Дежурные бригады уходят на отдых.',
                  'The city is back on grid power. Duty crews are standing down.',
                ],
              )
            : ending(
                true,
                ['Критические объекты спасены', 'Critical services held'],
                [
                  'Больница и насосная дождались питания. Большую часть кризиса дома стояли без света.',
                  'The hospital and pumps made it through. Homes spent much of the crisis in the dark.',
                ],
              )
    }
    return n
  },
}
