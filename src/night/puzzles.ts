import { bilingual as t } from '../content'
import type { ScenarioId } from '../scenarios'

// Readings and switch positions are separate on coupled instruments.
export const plans = {
  hospital: [
    {
      kind: 'latch',
      name: t('Затвор шкафа', 'Cabinet latch'),
      room: t('Технический подвал', 'Service basement'),
      part: t('Бородка ключа', 'Key bit'),
      call: t(
        'Я Лида, из приёмного. Лифт встал между этажами. Санитары держат двери. Сможете открыть щит?',
        'Lida in admissions. The lift stopped between floors. The orderlies are holding the doors. Can you open the panel?',
      ),
      clue: t(
        'У среднего засова две царапины. По одной на крайних. Сначала освобождается середина, потом левый край.',
        'Two scratches on the centre bolt. One on each end. The middle releases first, then the left.',
      ),
      marks: 'I   II   I',
      labels: ['L', 'M', 'R'],
      steps: [1, 1, 0, 2],
      hint: t('Нажмите средний штифт дважды.', 'Press the middle pin twice.'),
      end: t(
        'Щит открыт. Теперь проверьте кабель от ТЭЦ.',
        'Panel open. Check the plant feeder now.',
      ),
    },
    {
      kind: 'discs',
      name: t('Медные контакты', 'Copper contacts'),
      room: t('Зал резерва', 'Backup hall'),
      part: t('Щётка', 'Brush'),
      call: t(
        'В приёмном горит одна лампа. Перевели туда стол. На дисках остались метки от старой краски.',
        'One lamp left in admissions. We moved the desk under it. Look for old paint on the discs.',
      ),
      clue: t(
        'Левый ведёт средний, средний ведёт правый. Сверяйте стрелки слева направо.',
        'Each dial drives its neighbour to the right. Align from the left.',
      ),
      marks: '→ ↓ ←',
      labels: ['I', 'II', 'III'],
      hint: t(
        'Поверните первый диск вправо на четверть.',
        'Turn the first disc one quarter clockwise.',
      ),
      answer: [1, 2, 3],
      solution: [0, 1, 2, 2],
    },
    {
      kind: 'piston',
      name: t('Ход поршня', 'Piston stroke'),
      room: t('Вспомогательный насос', 'Auxiliary pump'),
      part: t('Шатун', 'Connecting rod'),
      call: t(
        'В процедурной кончилась вода. Соседний цех дал старый насос. У него две тяги на одном валу.',
        'Treatment has run out of water. The shop lent us a pump. Two rods share a shaft.',
      ),
      clue: t(
        'Большой ход даёт два деления, малый одно. Слив возвращает к нулю. Поднимите шток ровно на пять.',
        'Long stroke adds two, short adds one. Drain resets the level. Lift the rod exactly five.',
      ),
      marks: '↑ 5',
      labels: ['+2', '+1', '0'],
      hint: t('Два больших хода дадут четыре.', 'Two long strokes give four.'),
      answer: [5],
      solution: [0, 0, 1],
    },
    {
      kind: 'load',
      name: t('Противовесы лифта', 'Lift balance'),
      room: t('Приёмное отделение', 'Admissions'),
      part: t('Груз', 'Weight'),
      call: t(
        'Машины у ворот. Нужно поднять носилки и оставить свет в коридоре. Левое плечо вдвое длиннее.',
        'Transport at the gate. We need the lift and corridor lights. The left arm is twice as long.',
      ),
      clue: t(
        'Распределите четыре груза. Левый груз уравновешивает два правых. Средняя площадка неподвижна. Оба плеча нужны.',
        'Place four weights. One on the left balances two on the right. The middle platform is fixed. Use both arms.',
      ),
      marks: '2L = R · Σ4',
      labels: ['L', '—', 'R'],
      hint: t(
        'Оставьте один груз на левом плече.',
        'Leave one weight on the left.',
      ),
      answer: [1, 1, 2],
      solution: [0, 1, 2, 2],
    },
  ],
  water: [
    {
      kind: 'gears',
      name: t('Муфта привода', 'Drive clutch'),
      room: t('Насосный зал', 'Pump hall'),
      part: t('Венец', 'Gear rim'),
      call: t(
        'Семён, насосная. Слышите стук? Венец слетел. Бак на крыше ещё капает, а во дворе уже очередь.',
        'Semyon at the pumps. Hear that knock? The rim came off. A trickle from the roof tank and a queue outside.',
      ),
      clue: t(
        'Сцепленные колёса идут в разные стороны. Левое по часовой. Включите все три.',
        'Meshed gears turn opposite ways. Start clockwise on the left. Engage all three.',
      ),
      marks: '↻   ?   ↻',
      labels: ['I', 'II', 'III'],
      answer: [1, 2, 1],
      solution: [0, 1, 1, 2],
      hint: t(
        'У среднего колеса выберите ход против часовой.',
        'Set the middle gear counterclockwise.',
      ),
    },
    {
      kind: 'pressure',
      name: t('Две камеры', 'Twin chambers'),
      room: t('Резервуар', 'Reservoir'),
      part: t('Вентиль', 'Valve'),
      call: t(
        'Бак наполняется рывками. На стекле две белые риски, выше них не надо.',
        'The tank fills in spurts. Two chalk lines on the glass. Stay there.',
      ),
      clue: t(
        'Впуск даёт по два в обе камеры. Перепуск сдвигает единицу вправо. Слив убирает по одному.',
        'Inlet adds two to both. Transfer moves one to the right. Drain takes one from both.',
      ),
      marks: 'A 2  /  B 4',
      labels: ['+2', '→', '−1'],
      answer: [2, 4],
      solution: [0, 0, 1, 2],
      hint: t(
        'Поднимите обе стрелки до четырёх.',
        'Raise both needles to four.',
      ),
    },
    {
      kind: 'pipes',
      name: t('Отвод к больнице', 'Hospital branch'),
      room: t('Распределительный узел', 'Distribution vault'),
      part: t('Колено', 'Elbow'),
      call: t(
        'Цистерна застряла у моста. Впуск слева, выход к больнице сверху справа. Нижняя ветка течёт.',
        'Tanker stuck at the bridge. Inlet on the left, hospital outlet above the right joint. Lower branch leaks.',
      ),
      clue: t(
        'На входе труба идёт прямо, в середине разветвляется вверх к баку. На выходе нужен поворот к больнице.',
        'Run straight from the inlet. Tee up to the tank in the middle. Turn towards the hospital at the end.',
      ),
      marks: '→ ─ ┴ ┘ ↑',
      labels: ['I', 'II', 'III'],
      answer: [1, 2, 3],
      solution: [0, 1, 1, 2, 2, 2],
      hint: t(
        'Разверните прямую секцию горизонтально.',
        'Turn the straight section horizontal.',
      ),
    },
    {
      kind: 'ring',
      name: t('Заполнение кольца', 'Priming the ring'),
      room: t('Городская магистраль', 'City main'),
      part: t('Стопор', 'Stop pin'),
      call: t(
        'У кольца три затвора. Пустите сначала малый круг, потом подмешаем воду из бака.',
        'Three gates on the ring. Prime the short loop first, then mix in tank water.',
      ),
      clue: t(
        'Насос и возврат образуют малый круг. Откройте бак между двумя ходами насоса, затем опять возврат.',
        'Pump and return make the short loop. Open the tank between two pump strokes, then return again.',
      ),
      marks: 'P R  /  P T P  /  R',
      labels: ['P', 'R', 'T'],
      steps: [0, 1, 0, 2, 0, 1],
      hint: t('Начните с P, затем R.', 'Start with P, then R.'),
    },
  ],
  radio: [
    {
      kind: 'wave',
      name: t('Несущая', 'Carrier'),
      room: t('Аппаратная', 'Receiver room'),
      part: t('Катушка', 'Coil'),
      call: t(
        'Это Вера. Слышу только начало позывного. Две волны, три вспышки. Синхронизация по первой риске.',
        'Vera here. Only the start of the call sign gets through. Two waves, three flashes. Sync on the first mark.',
      ),
      clue: t(
        'На экране считайте полные волны. Второй диск задаёт высоту, третий сдвигает начало.',
        'Count complete cycles. Second dial sets height, third sets phase.',
      ),
      marks: '∿∿   ▮▮▮   |',
      labels: ['Hz', 'A', 'φ'],
      answer: [2, 3, 1],
      solution: [0, 0, 1, 1, 1, 2],
      hint: t('Первый диск на вторую риску.', 'First dial to mark two.'),
    },
    {
      kind: 'tape',
      name: t('Разрыв ленты', 'Broken tape'),
      room: t('Архив', 'Tape archive'),
      part: t('Кассета', 'Cassette'),
      call: t(
        'Нашла запись ночной смены. В полночь часы обнулились. Первым говорил водитель.',
        'Found the night tape. The clock rolled over at midnight. Driver spoke first.',
      ),
      clue: t(
        'Соберите запись по времени. Водитель вышел перед полуночью. Запомните порядок дорожек для штаба.',
        'Splice in time order. The driver called before midnight. Remember track order for command.',
      ),
      marks: '23 → 00',
      labels: ['00:04', '00:11', '23:59'],
      steps: [2, 0, 1],
      hint: t('Начните с 23:59.', 'Start at 23:59.'),
    },
    {
      kind: 'dish',
      name: t('Поворот антенны', 'Antenna bearing'),
      room: t('Площадка мачты', 'Mast platform'),
      part: t('Сектор', 'Quadrant'),
      call: t(
        'Насосная отвечает с ручной рации. Отсюда их бак виден к западу, над второй перекладиной.',
        'Pumps on handheld. Their tank is west of here, above the second crossbar.',
      ),
      clue: t(
        'Снимите тормоз. Выставьте направление и высоту, затем зажмите тормоз снова. Север наверху.',
        'Release the brake. Set bearing and elevation, then lock again. North is up.',
      ),
      marks: 'W / II / ⊗',
      labels: ['N E S W', '↑', '⊗'],
      answer: [3, 2, 0],
      solution: [2, 0, 0, 0, 1, 1, 2],
      hint: t(
        'Сначала нажмите правый фиксатор.',
        'Press the right lock first.',
      ),
    },
    {
      kind: 'code',
      name: t('Ответный вызов', 'Return call'),
      room: t('Рубка оператора', 'Operator booth'),
      part: t('Телеграфный ключ', 'Telegraph key'),
      call: t(
        'Штаб ждёт ответ. Сначала дорожки с ленты по времени, потом наш маяк. У бригады есть запись маяка.',
        'Command is waiting. Send the tracks in time order, then our beacon. Crew has the beacon recording.',
      ),
      clue: t(
        'Лента слева направо — точки, тире, кольцо. Передайте в порядке записи из архива. Закончите сигналом из канала бригады.',
        'Tape from left to right is dot, dash, ring. Send in archive time order. Append the beacon from the crew channel.',
      ),
      marks: '23:59 → 00:04 → 00:11  /  FM',
      labels: ['·', '−', '◉'],
      steps: [2, 0, 1, 0, 1, 0],
      hint: t(
        'Кольцо записано до полуночи.',
        'The ring was recorded before midnight.',
      ),
    },
  ],
}
export type Puzzle = (typeof plans)[ScenarioId][number]
export function advance(p: Puzzle, v: number[], i: number) {
  const [a, b, c] = v
  if ('steps' in p && p.steps)
    return p.steps[a] === i ? [a + 1, 0, 0] : [0, 0, 0]
  if (p.kind === 'piston') return [i === 2 ? 0 : Math.min(6, a + 2 - i), 0, 0]
  if (p.kind === 'pressure')
    return i === 0
      ? [Math.min(6, a + 2), Math.min(6, b + 2), 0]
      : i === 1
        ? a && b < 6
          ? [a - 1, b + 1, 0]
          : v
        : [Math.max(0, a - 1), Math.max(0, b - 1), 0]
  if (p.kind === 'dish')
    return i === 2
      ? [a, b, 1 - c]
      : c
        ? v.map((x, j) => (j === i ? (x + 1) % 4 : x))
        : v
  return v.map((x, j) =>
    j === i || (p.kind === 'discs' && j === i + 1)
      ? (x + 1) % (p.kind === 'gears' ? 3 : 4)
      : x,
  )
}
export function ready(p: Puzzle, v: number[]) {
  return 'steps' in p && p.steps
    ? v[0] === p.steps.length
    : 'answer' in p && !!p.answer?.every((x, i) => x === v[i])
}
export const sequence = (p: Puzzle) =>
  ('steps' in p ? p.steps : undefined) ??
  ('solution' in p ? p.solution : undefined) ??
  []
