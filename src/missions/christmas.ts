import {
  clamp,
  ending,
  sample,
  type Copy,
  type MissionEngine,
  type Run,
} from './core'

interface Christmas extends Run {
  hour: number
  inside: number
  water: number
  food: number
  heat: number
  charge: number
  insulation: number
  fatigue: number
  morale: number
  health: number
  family: number
  neighbours: number
  trips: number
  radio: boolean
}

export const christmasActions = {
  seal: {
    name: ['Утеплить окна', 'Seal the windows'],
    cost: 3,
    hint: [
      'Снижает потери тепла до конца игры. Два слоя.',
      'Reduces heat loss for the rest of the run. Two layers.',
    ],
  },
  heat: {
    name: ['Включить обогреватель', 'Run the heater'],
    cost: 3,
    hint: [
      '+8 °C, расход 1 топливного баллона.',
      '+8°C, uses one fuel canister.',
    ],
  },
  rest: {
    name: ['Поспать', 'Get some sleep'],
    cost: 6,
    hint: [
      'Снижает усталость и помогает восстановиться в тепле.',
      'Reduces fatigue and helps recovery in a warm room.',
    ],
  },
  shop: {
    name: ['Выйти за припасами', 'Search for supplies'],
    cost: 6,
    hint: [
      'Еда, вода и топливо. Запасы в районе постепенно иссякают.',
      'Food, water and fuel. Nearby supplies dwindle with each trip.',
    ],
  },
  help: {
    name: ['Помочь соседям', 'Help the neighbours'],
    cost: 3,
    hint: [
      'Отдать порцию еды. Соседи делятся водой и могут принести топливо.',
      'Give a food ration. Neighbours share water and may bring fuel.',
    ],
  },
  trade: {
    name: ['Обменять заряд', 'Trade battery power'],
    cost: 3,
    hint: [
      'Один заряд фонаря за топливо и воду.',
      'One battery charge for fuel and water.',
    ],
  },
  radio: {
    name: ['Выйти на связь', 'Call for evacuation'],
    cost: 3,
    hint: [
      'Потратить один заряд и узнать место сбора.',
      'Spend one charge to learn the pickup point.',
    ],
  },
  evacuate: {
    name: ['Дойти до автобуса', 'Reach the evacuation bus'],
    cost: 3,
    hint: [
      'Посадка открыта с 48-го до 69-го часа.',
      'Boarding opens from hour 48 through hour 69.',
    ],
  },
} satisfies Record<string, { name: Copy; cost: number; hint: Copy }>
type Action = keyof typeof christmasActions

const forecast = [-7, -11, -15, -19, -22, -17, -13, -9, -8, -6, -5, -4]
export function outside(hour: number, seed: number) {
  return (
    forecast[Math.min(Math.floor(hour / 6), forecast.length - 1)] -
    sample(seed, Math.floor(hour / 12), 4)
  )
}

export function canChristmas(s: Christmas, id: Action) {
  switch (id) {
    case 'seal':
      return s.insulation < 2
    case 'heat':
      return s.heat > 0
    case 'help':
      return s.food >= 2 && s.neighbours < 6
    case 'trade':
      return s.charge > 0
    case 'radio':
      return s.charge > 0 && !s.radio && s.hour < 69
    case 'evacuate':
      return s.radio && s.hour >= 48 && s.hour <= 69
    default:
      return true
  }
}

export const christmas: MissionEngine<Christmas> = {
  init: (_seed, prep) => {
    const easy = Number(prep?.difficulty === 'easy')
    const hard = Number(prep?.difficulty === 'hard')
    return {
      hour: 0,
      inside: 18,
      water: 8,
      food: 8,
      heat: 3 + (prep?.stock ? 2 + prep.stockBonus : 0) + easy,
      charge: 3,
      insulation: prep?.installed ? 1 : 0,
      fatigue: 8 + (prep?.strain ? 10 : 0) + hard * 4,
      morale: 70 + (prep?.ally ? 8 : 0) + (prep?.shared ? 4 : 0),
      health: 100,
      family: 100,
      neighbours: 0,
      trips: 0,
      radio: false,
      log: [
        [
          '24 декабря, 18:00. Батареи холодные. Воду успели набрать в две кастрюли.',
          'December 24, 18:00. The radiators are cold. You filled two pots before the taps stopped.',
        ],
      ],
    }
  },
  step(s, action, seed) {
    if (s.ending || !Object.hasOwn(christmasActions, action)) return s
    const id = action as Action
    if (!canChristmas(s, id)) return s
    const n = { ...s, log: [...s.log, christmasActions[id].name] }
    if (id === 'evacuate')
      return {
        ...n,
        hour: s.hour + 3,
        ending: ending(
          true,
          ['Эвакуация', 'Evacuated'],
          [
            'В автобусе греют салон. На перекличке ответили все ваши.',
            'The bus is heated. Everyone in your family answers roll call.',
          ],
        ),
      }
    if (id === 'seal') n.insulation++
    if (id === 'heat') {
      n.heat--
      n.inside += 8
    }
    if (id === 'help') {
      n.food--
      n.water += 2
      n.neighbours += 2
      n.morale += 9
    }
    if (id === 'trade') {
      n.charge--
      n.heat += 2
      n.water++
    }
    if (id === 'radio') {
      n.charge--
      n.radio = true
      n.log.push([
        'Автобус у школы 26 декабря с 18:00. Посадка до 15:00 27 декабря.',
        'Bus at the school from 18:00 on December 26. Boarding closes at 15:00 on December 27.',
      ])
    }
    if (id === 'shop') {
      const haul = Math.max(1, 5 - n.trips)
      n.water += haul
      n.food += haul + sample(seed, s.hour, 2)
      if (n.trips < 3) n.heat += 2
      n.trips++
    }
    const duration = Math.min(christmasActions[id].cost, 72 - s.hour)
    for (let elapsed = 0; elapsed < duration; elapsed += 3) {
      const air = outside(n.hour, seed)
      n.inside += (air - n.inside) * [0.105, 0.065, 0.037][n.insulation]
      n.hour += 3
      if (n.hour % 6 === 0) {
        const shortage = Number(n.water < 1) + Number(n.food < 1)
        n.water = clamp(n.water - 1)
        n.food = clamp(n.food - 1)
        n.health = clamp(n.health - shortage * 8)
        n.family = clamp(n.family - shortage * 9)
        n.morale = clamp(n.morale - shortage * 5)
      }
      n.fatigue = clamp(
        n.fatigue + (id === 'rest' ? -18 : id === 'shop' ? 11 : 4),
      )
      const cold = n.inside < 3 ? 9 : n.inside < 9 ? 4 : 0
      n.health = clamp(
        n.health -
          cold -
          (n.fatigue >= 78 ? 4 : 0) -
          (id === 'shop' && air <= -15 ? 3 : 0) +
          (id === 'rest' && cold === 0 ? 5 : 0),
      )
      n.family = clamp(n.family - cold + (n.inside >= 15 ? 3 : 0))
      n.morale = clamp(n.morale + (id === 'rest' ? 2 : 0) - (cold ? 3 : 0))
      if (n.hour === 24)
        n.log.push([
          'Метель добралась до дома. На лестнице свистит под дверью.',
          'The storm has reached the building. Wind whistles under the stairwell door.',
        ])
      if (n.hour === 45 && n.neighbours >= 4) {
        n.heat += 3
        n.food += 2
        n.log.push([
          'Соседи принесли три баллона и две порции из общего запаса.',
          'The neighbours bring three canisters and two rations from the shared supplies.',
        ])
      }
      if (!n.health || !n.family) {
        n.ending = ending(
          false,
          ['Ночь без помощи', 'No one came'],
          [
            'К утру холод и истощение унесли жизнь.',
            'By morning, cold and exhaustion had claimed a life.',
          ],
        )
        return n
      }
    }
    if (n.hour >= 72) {
      n.ending =
        Math.min(n.health, n.family, n.morale) < 40
          ? ending(
              false,
              ['Тяжёлые последствия', 'Lasting injuries'],
              [
                'Семья дожила до помощи. Врачи оставили пострадавших в больнице.',
                'The family made it to the relief crews. The injured were admitted to hospital.',
              ],
            )
          : n.neighbours >= 4
            ? ending(
                true,
                ['Дом держится вместе', 'The building held together'],
                [
                  'На лестничной площадке готовят общий завтрак. Все квартиры уже обошли.',
                  'Breakfast is being shared on the landing. Every flat has been checked.',
                ],
              )
            : ending(
                true,
                ['Вся семья спасена', 'Family safe'],
                [
                  'Бригада запустила котельную. Из детской слышно, как вода пошла по батарее.',
                  'The crew restarted the boiler. You hear water flowing through the radiator in the children’s room.',
                ],
              )
    }
    return n
  },
}
