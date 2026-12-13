import {
  clamp,
  ending,
  sample,
  type Copy,
  type MissionEngine,
  type Run,
} from './core'

export const duties: Copy[] = [
  ['Отдых', 'Rest'],
  ['Медпункт', 'Medical station'],
  ['Тепло', 'Heating'],
  ['Кухня', 'Kitchen'],
  ['Снабжение', 'Supplies'],
  ['Дежурство', 'Watch'],
]
export const policies: Copy[] = [
  ['Равные пайки', 'Equal rations'],
  ['Паёк за смену', 'Extra for duty'],
  ['Норма медпункта', 'Medical allocation'],
]
interface Resident {
  name: Copy
  job: Copy
  skill: number
  policy: number
  ally: number
  rival: number
  voice: Copy
  concern: Copy
}
export const residents: Resident[] = [
  {
    name: ['Нина', 'Nina'],
    job: ['Медсестра', 'Nurse'],
    skill: 1,
    policy: 2,
    ally: 4,
    rival: 5,
    voice: [
      '«У койки трое. Отдайте горячее им, я подожду».',
      '“Three people are in the sick bay. Give them the hot meal. I can wait.”',
    ],
    concern: [
      'Берёт лишние смены, если в медпункте очередь.',
      'Takes extra shifts when the medical station is busy.',
    ],
  },
  {
    name: ['Борис', 'Boris'],
    job: ['Электрик', 'Electrician'],
    skill: 2,
    policy: 1,
    ally: 3,
    rival: 2,
    voice: [
      '«С дежурства люди приходят мокрые. Им бы добавку».',
      '“People come back from duty soaked. Give them a second helping.”',
    ],
    concern: [
      'Считает, что тяжёлая работа должна оплачиваться пайком.',
      'Believes hard shifts should earn a larger ration.',
    ],
  },
  {
    name: ['Лида', 'Lida'],
    job: ['Повар', 'Cook'],
    skill: 3,
    policy: 0,
    ally: 4,
    rival: 1,
    voice: [
      '«Разолью поровну. Иначе дети снова в конце очереди».',
      '“I’ll split it evenly. Otherwise the kids end up at the back again.”',
    ],
    concern: [
      'Готова спорить за равную раздачу.',
      'Will argue for equal portions.',
    ],
  },
  {
    name: ['Илья', 'Ilya'],
    job: ['Водитель', 'Driver'],
    skill: 4,
    policy: 1,
    ally: 1,
    rival: 5,
    voice: [
      '«Машину ещё можно завести. Мне бы сменщика на дорогу».',
      '“The van might still start. I need someone to take a turn at the wheel.”',
    ],
    concern: [
      'Боится выезжать один в метель.',
      'Afraid to drive out alone in the storm.',
    ],
  },
  {
    name: ['Вера', 'Vera'],
    job: ['Учительница', 'Teacher'],
    skill: 5,
    policy: 0,
    ally: 2,
    rival: 5,
    voice: [
      '«Сначала объясним детям, кто придёт к ним ночью».',
      '“Let’s tell the children who’ll check on them tonight.”',
    ],
    concern: [
      'Хорошо ладит с семьями и старается избегать публичных ссор.',
      'Works well with families and avoids public arguments.',
    ],
  },
  {
    name: ['Семён', 'Semyon'],
    job: ['Охранник', 'Security guard'],
    skill: 5,
    policy: 1,
    ally: 1,
    rival: 0,
    voice: [
      '«Дверь снова оставили открытой. Кто проверял вход?»',
      '“The door was left open again. Who checked the entrance?”',
    ],
    concern: [
      'При нехватке дежурных берёт вход под личный контроль.',
      'Takes control of the entrance when the watch is short.',
    ],
  },
]

interface Shelter extends Run {
  shift: number
  food: number
  warmth: number
  care: number
  unity: number
  people: number
  talks: number
  duty: number[]
  trust: number[]
  stress: number[]
  bonds: number[][]
  policy: number
  voted: boolean
  consulted: number[]
  event: number | null
}
export const disputes: { pair: number[]; text: Copy; options: Copy[] }[] = [
  {
    pair: [2, 1],
    text: [
      'Лида пересчитала пайки. Борис просит отложить две порции для ремонтников.',
      'Lida counted the portions. Boris wants two held back for the repair crew.',
    ],
    options: [
      ['Разобрать список вместе', 'Review the list together'],
      ['Поддержать кухню', 'Back the kitchen'],
      ['Поддержать ремонтников', 'Back the repair crew'],
    ],
  },
  {
    pair: [0, 5],
    text: [
      'Нина просит впустить семью с улицы. Семён держит дверь закрытой.',
      'Nina wants to let a family in. Semyon is keeping the door shut.',
    ],
    options: [
      ['Открыть после осмотра', 'Admit them after a check'],
      ['Впустить сразу', 'Let them in now'],
      ['Оставить дверь закрытой', 'Keep the door closed'],
    ],
  },
  {
    pair: [3, 5],
    text: [
      'Илья берёт ключи от фургона. Семён требует сначала найти напарника.',
      'Ilya takes the van keys. Semyon insists on finding a partner first.',
    ],
    options: [
      ['Выделить напарника', 'Assign a partner'],
      ['Разрешить выезд', 'Authorize the trip'],
      ['Отложить выезд', 'Hold the trip'],
    ],
  },
]
export const canWork = (s: Shelter, i: number) =>
  s.trust[i] >= 22 && s.stress[i] < 86
export const voteCount = (s: Shelter, policy: number) =>
  s.trust.filter(
    (trust, i) =>
      trust >= 22 &&
      (residents[i].policy === policy ||
        trust >= 68 ||
        s.consulted.includes(i)),
  ).length

export const shelter: MissionEngine<Shelter> = {
  init: (_seed, prep) => {
    const easy = Number(prep?.difficulty === 'easy')
    const hard = Number(prep?.difficulty === 'hard')
    return {
      shift: 0,
      food: 23 + (prep?.stock ? 4 + prep.stockBonus : 0) + easy * 2 - hard,
      warmth: 64 + (prep?.installed ? 7 : 0),
      care: 65 + (prep?.ally ? 5 : 0) + (prep?.installed ? 5 : 0),
      unity: 60 + (prep?.shared ? 5 : 0) - (prep?.strain ? 3 : 0),
      people: 36,
      talks: 2,
      duty: [1, 2, 3, 4, 0, 5],
      trust: [59 + (prep?.ally ? 8 : 0), 53, 60, 47, 63, 45],
      stress: [23, 19, 17, 31, 16, 24],
      bonds: residents.map((r) =>
        residents.map((_, j) => (j === r.ally ? 35 : j === r.rival ? -25 : 0)),
      ),
      policy: 0,
      voted: false,
      consulted: [],
      event: null,
      log: [
        [
          'В списке 36 имён. Объезд обещали открыть через трое суток.',
          'Thirty-six names on the roster. The detour should open in three days.',
        ],
      ],
    }
  },
  step(s, action, seed) {
    if (s.ending) return s
    const match = /^(duty|talk|vote|dispute):([0-5])(?::([0-5]))?$/.exec(action)
    const n: Shelter = {
      ...s,
      trust: [...s.trust],
      stress: [...s.stress],
      bonds: s.bonds.map((row) => [...row]),
      log: [...s.log],
    }
    if (match) {
      const [, type, index, value] = match
      const i = Number(index)
      if (type !== 'duty' && value !== undefined) return s
      switch (type) {
        case 'duty':
          if (value === undefined || s.duty[i] === Number(value)) return s
          return {
            ...s,
            duty: s.duty.map((job, j) => (j === i ? Number(value) : job)),
          }
        case 'talk':
          if (!s.talks || s.consulted.includes(i)) return s
          n.talks--
          n.consulted = [...s.consulted, i]
          n.trust[i] = clamp(n.trust[i] + 12)
          n.stress[i] = clamp(n.stress[i] - 13)
          n.log.push(residents[i].voice)
          return n
        case 'vote': {
          if (s.voted || !policies[i]) return s
          n.voted = true
          const yes = voteCount(s, i)
          n.log.push([
            `За новый паёк проголосовали ${yes} из 6.`,
            `The ration proposal received ${yes} of 6 votes.`,
          ])
          if (yes >= 4) {
            n.policy = i
            n.unity = clamp(n.unity + 4)
          } else n.unity = clamp(n.unity - 3)
          return n
        }
        case 'dispute': {
          if (s.event === null || i > 2 || (i === 0 && !s.talks)) return s
          const [a, b] = disputes[s.event].pair
          const change = i === 0 ? 20 : -14
          n.bonds[a][b] = Math.max(-100, Math.min(100, n.bonds[a][b] + change))
          n.bonds[b][a] = Math.max(-100, Math.min(100, n.bonds[b][a] + change))
          if (i === 0) {
            n.talks--
            n.unity = clamp(n.unity + 9)
            n.stress[b] = clamp(n.stress[b] - 8)
          } else {
            n.trust[i === 1 ? a : b] = clamp(n.trust[i === 1 ? a : b] + 9)
            n.trust[i === 1 ? b : a] = clamp(n.trust[i === 1 ? b : a] - 15)
            n.unity = clamp(n.unity - 4)
          }
          if (s.event === 1 && i !== 2) {
            n.people += 2
            n.food = clamp(n.food - 2, 50)
            n.care = clamp(n.care - 5)
          }
          if (s.event === 2 && i !== 2) {
            n.food = clamp(n.food + 3, 50)
            n.stress[a] = clamp(n.stress[a] + (i === 0 ? 2 : 11))
          }
          n.log.push(disputes[s.event].options[i])
          n.event = null
          return n
        }
      }
    }
    if (action !== 'commit' || s.event !== null) return s
    const work = duties.map(() => 0)
    s.duty.forEach((job, i) => {
      if (!job || !canWork(s, i)) {
        n.stress[i] = clamp(n.stress[i] - 19)
        return
      }
      work[job] += residents[i].skill === job ? 2 : 1
      const colocated = (j: number) =>
        j !== i && s.duty[j] === job && canWork(s, j)
      const friction = s.bonds[i].some((bond, j) => colocated(j) && bond < -18)
      const support = s.bonds[i].some((bond, j) => colocated(j) && bond > 18)
      n.stress[i] = clamp(
        n.stress[i] +
          6 +
          Number(friction) * 7 -
          Number(support) * 3 +
          Number(i === 0 && s.care < 40) * 3,
      )
      n.trust[i] = clamp(
        n.trust[i] +
          (residents[i].policy === s.policy ? 3 : -2) -
          Number(friction) * 4,
      )
    })
    n.shift++
    const storm = n.shift >= 4 && n.shift <= 7
    const foodCost = (s.policy === 1 ? 5 : 4) + Number(s.people > 36)
    const served = s.food + work[4] * 2 + work[3] >= foodCost
    n.food = clamp(s.food + work[4] * 2 + work[3] - foodCost, 50)
    n.warmth = clamp(s.warmth + work[2] * 4 - (storm ? 11 : 7))
    n.care = clamp(
      s.care +
        work[1] * 3 +
        (s.policy === 2 ? 3 : 0) -
        (n.warmth < 42 ? 11 : 6),
    )
    n.unity = clamp(
      s.unity +
        (served ? 2 : -14) +
        (work[5] ? 2 : -7) +
        (n.care < 36 ? -6 : 0) +
        (n.warmth < 32 ? -5 : 0) -
        (s.policy === 1 ? 2 : 0),
    )
    n.people = Math.max(
      0,
      s.people - (n.unity < 35 ? 3 : 0) - (n.care < 22 ? 2 : 0),
    )
    n.talks = 2
    n.voted = false
    n.consulted = []
    if ([3, 6, 9].includes(n.shift)) {
      n.event = (n.shift / 3 - 1 + sample(seed, 0, 3)) % disputes.length
      n.log.push(disputes[n.event].text)
    }
    if (n.unity <= 15 || n.people < 21) {
      n.ending = ending(
        false,
        ['Убежище распалось', 'Shelter dissolved'],
        [
          'Люди ушли группами. На доске остались имена, по которым никто не отвечает.',
          'People left in groups. The board still lists names that no one answers to.',
        ],
      )
    } else if (n.shift === 12) {
      n.ending =
        n.people >= 34 && n.unity >= 70 && n.care >= 48
          ? ending(
              true,
              ['Все дождались помощи', 'Everyone made it'],
              [
                'Дорогу открыли. Совет передал спасателям список и помог сверить имена.',
                'The road opened. The council handed over the roster and helped check the names.',
              ],
            )
          : n.people >= 28 && n.unity >= 40
            ? ending(
                true,
                ['Убежище выстояло', 'Shelter held'],
                [
                  'Спасатели приняли оставшихся. Несколько человек понадобилось везти сразу в больницу.',
                  'Relief crews took in those who stayed. Several people needed an ambulance.',
                ],
              )
            : ending(
                false,
                ['Разобщённая эвакуация', 'Scattered evacuation'],
                [
                  'Пришла помощь. Часть людей ушла раньше, и теперь их придётся искать отдельно.',
                  'Help arrived. Some people had already left and will need to be found.',
                ],
              )
    }
    return n
  },
}
