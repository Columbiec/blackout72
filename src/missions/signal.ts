import { ending, type Copy, type MissionEngine, type Run } from './core'

export const hypotheses: Copy[] = [
  ['Пожар на подстанции', 'Substation fire'],
  [
    'Самопроизвольное отключение при переходе на резерв',
    'Uncommanded trip during backup transfer',
  ],
  [
    'Ошибочная команда с дежурного терминала',
    'Wrong command from the duty terminal',
  ],
]
interface Clue {
  title: Copy
  body: Copy
  time?: number
  recorder?: boolean
}
export const commonClues: Clue[] = [
  {
    title: ['Радио · доклад пожарной части', 'Radio · fire crew report'],
    body: [
      '02:18. «Дым пошёл после того, как погасли фонари. Мы были на выезде и отметили время по рации».',
      '02:18. “The smoke came after the streetlights went out. We were on a call and marked the time on the radio.”',
    ],
    time: 138,
  },
  {
    title: ['Терминал · контрольный импульс', 'Terminal · sync pulse'],
    body: [
      'Один импульс записали два устройства. Радиочасы показали 02:10. Местный регистратор показал 02:16. Радиочасы сверены со штабом.',
      'Two devices stamped the same pulse. Radio clock: 02:10. Local recorder: 02:16. The radio clock is synchronized to command.',
    ],
  },
  {
    title: ['Свидетель · охранник проходной', 'Witness · gate guard'],
    body: [
      '«Увидел дым за воротами. Уже потом заметил, что в будке погас свет». Порядок указан по наблюдениям охранника.',
      '“I saw smoke beyond the gate. Then I noticed the lights were out in the booth.” The order reflects when the guard noticed things.',
    ],
  },
]
export const cases: { answer: number; clues: Clue[] }[] = [
  {
    answer: 1,
    clues: [
      {
        title: ['Архив · письмо о резерве', 'Archive · backup email'],
        body: [
          '02:07. «При переходе на резерв ожидаем импульс на цепи защиты. На стенде серия 41 открывала ввод без команды».',
          '02:07. “Expect a pulse on protection during transfer. On the bench, series 41 opened the intertie without a command.”',
        ],
        time: 127,
      },
      {
        title: ['Журнал · переход на резерв', 'Log · backup transfer'],
        body: [
          '02:19 по регистратору. Серия 41 приняла нагрузку. Управляющих команд за этот интервал нет.',
          '02:19 recorder time. Series 41 accepted the load. The interval contains no control commands.',
        ],
        time: 139,
        recorder: true,
      },
      {
        title: ['Осциллограмма · вход защиты', 'Trace · protection input'],
        body: [
          '02:20 по регистратору. После перехода на резерв на входе защиты появился импульс. Запись отключения ввода совпадает с импульсом.',
          '02:20 recorder time. A pulse appeared at the protection input after transfer. The intertie trip aligns with the pulse.',
        ],
        time: 140,
        recorder: true,
      },
    ],
  },
  {
    answer: 2,
    clues: [
      {
        title: ['Архив · письмо о новой схеме', 'Archive · panel update email'],
        body: [
          '02:06. «На дежурном терминале осталась старая схема. Кнопка теста подписана по старому, адрес ввода уже заменён».',
          '02:06. “The duty terminal still has the old panel. The test button has its old label, but the intertie address has changed.”',
        ],
        time: 126,
      },
      {
        title: ['Журнал · команда оператора', 'Log · operator command'],
        body: [
          '02:18 по регистратору. Учётная запись дежурного нажала «Тест». Адрес команды совпадает с адресом внешнего ввода.',
          '02:18 recorder time. The duty account pressed Test. The command address matches the intertie.',
        ],
        time: 138,
        recorder: true,
      },
      {
        title: ['Осциллограмма · внешний ввод', 'Trace · intertie'],
        body: [
          '02:20 по регистратору. Ввод открылся по команде с терминала. Защита в этот момент без импульса.',
          '02:20 recorder time. A terminal command opened the intertie. There was no protection pulse.',
        ],
        time: 140,
        recorder: true,
      },
    ],
  },
]
export const getCase = (seed: number) => cases[seed % cases.length]
export const evidence = (seed: number) => [
  ...commonClues,
  ...getCase(seed).clues,
]
export const formatTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
export const clockOffsets = [-8, -6, -4, 0, 4, 6, 8]

interface Signal extends Run {
  remaining: number
  opened: number[]
  pinned: number[]
  timeline: number[]
  offset: number | null
  hypothesis: number | null
  links: string[]
}

export const signal: MissionEngine<Signal> = {
  init: (_seed, prep) => {
    const easy = Number(prep?.difficulty === 'easy')
    const hard = Number(prep?.difficulty === 'hard')
    return {
      remaining:
        11 +
        (prep?.stock ? 3 + prep.stockBonus : 0) +
        (prep?.ally ? 1 : 0) +
        easy -
        hard -
        (prep?.strain ? 1 : 0),
      opened: prep?.installed ? [0, 1, 2] : [],
      pinned: [],
      timeline: [],
      offset: null,
      hypothesis: null,
      links: [],
      log: [
        [
          'Связист оставил окно на один доклад. Прочитанный документ можно пересматривать без расхода заряда.',
          'The radio operator has one slot for your report. Revisiting an open file costs no charge.',
        ],
      ],
    }
  },
  step(s, action, seed) {
    if (s.ending) return s
    if (action === 'submit') {
      if (s.hypothesis === null) return s
      const correct = s.hypothesis === getCase(seed).answer
      const support = [1, 3, 4, 5].filter((id) => s.pinned.includes(id)).length
      const solved = s.offset === -6 && s.timeline.join(',') === '3,4,5,0'
      const corroborated = ['0:5', '1:4', '4:5'].every((link) =>
        s.links.includes(link),
      )
      const result = !correct
        ? ending(
            false,
            ['Ошибочное обвинение', 'Wrong accusation'],
            [
              'Штаб получил версию. Позднее независимый разбор её опроверг.',
              'Command received the theory. An independent review later disproved it.',
            ],
          )
        : solved && support === 4 && corroborated
          ? ending(
              true,
              ['Обстоятельства раскрыты', 'Case solved'],
              [
                'Штаб принял хронологию и подтверждения от независимых источников.',
                'Command accepted the timeline and corroboration from independent sources.',
              ],
            )
          : support >= 3
            ? ending(
                true,
                ['Частичное раскрытие', 'Partial account'],
                [
                  'Причина установлена. Для полного отчёта штабу придётся восстановить часть последовательности.',
                  'The cause is established. Command still has gaps to fill in the sequence.',
                ],
              )
            : ending(
                false,
                ['Причина без доказательств', 'Cause without evidence'],
                [
                  'Ваша версия верна. К докладу приложено слишком мало материалов, чтобы штаб мог её подтвердить.',
                  'Your theory was correct. Command lacked the evidence to verify it.',
                ],
              )
      return { ...s, ending: result }
    }
    const link = /^link:([0-5]):([0-5])$/.exec(action)
    if (link) {
      const pair = [Number(link[1]), Number(link[2])].sort()
      if (pair[0] === pair[1] || !pair.every((i) => s.opened.includes(i)))
        return s
      const key = pair.join(':')
      return {
        ...s,
        links: s.links.includes(key)
          ? s.links.filter((item) => item !== key)
          : [...s.links, key],
      }
    }
    const match = /^(open|pin|time|up|offset|theory|check):(-?[0-9])$/.exec(
      action,
    )
    if (!match) return s
    const id = Number(match[2])
    const clues = evidence(seed)
    switch (match[1]) {
      case 'open': {
        if (!clues[id] || s.opened.includes(id)) return s
        return spend({ ...s, opened: [...s.opened, id] })
      }
      case 'pin':
        if (
          !s.opened.includes(id) ||
          (!s.pinned.includes(id) && s.pinned.length >= 4)
        )
          return s
        return {
          ...s,
          pinned: s.pinned.includes(id)
            ? s.pinned.filter((clue) => clue !== id)
            : [...s.pinned, id],
        }
      case 'time':
        if (!s.opened.includes(id) || clues[id].time === undefined) return s
        return {
          ...s,
          timeline: s.timeline.includes(id)
            ? s.timeline.filter((clue) => clue !== id)
            : [...s.timeline, id],
        }
      case 'up': {
        const index = s.timeline.indexOf(id)
        if (index < 1) return s
        const timeline = [...s.timeline]
        timeline[index] = timeline[index - 1]
        timeline[index - 1] = id
        return { ...s, timeline }
      }
      case 'offset':
        return clockOffsets.includes(id) &&
          s.opened.some((index) => clues[index].recorder)
          ? { ...s, offset: id }
          : s
      case 'theory':
        return hypotheses[id] ? { ...s, hypothesis: id } : s
      case 'check': {
        if (!hypotheses[id] || s.opened.length < 2) return s
        const reference: Copy =
          id === 0
            ? s.opened.includes(0)
              ? [
                  'Сверка: пожарная часть отметила первые признаки дыма после погасших фонарей.',
                  'Cross-check: the fire crew logged the first sign of smoke after the streetlights went dark.',
                ]
              : [
                  'Связисту нужна запись пожарной части.',
                  'The radio operator needs the fire crew’s recording.',
                ]
            : s.opened.includes(5)
              ? [
                  'Сверка: на осциллограмме есть состояние защиты и отметка отключения. Сопоставьте их с журналом.',
                  'Cross-check: the trace shows the protection state and the trip mark. Compare them with the log.',
                ]
              : [
                  'Для сверки поднимите осциллограмму.',
                  'Retrieve the trace for cross-checking.',
                ]
        return spend({ ...s, log: [...s.log, reference] })
      }
    }
    return s
  },
}

function spend(s: Signal): Signal {
  return {
    ...s,
    remaining: s.remaining - 1,
    ending:
      s.remaining === 1
        ? ending(
            false,
            ['Связь потеряна', 'Signal lost'],
            [
              'Мачта замолчала. Доклад остался на терминале.',
              'The mast went silent. The report stayed on the terminal.',
            ],
          )
        : undefined,
  }
}
