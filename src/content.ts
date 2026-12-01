export type Lang = 'ru' | 'en'
export interface Text {
  ru: string
  en: string
}
export const bilingual = (ru: string, en: string): Text => ({ ru, en })

export type NodeKind =
  | 'generator'
  | 'reserve'
  | 'junction'
  | 'hospital'
  | 'water'
  | 'housing'
  | 'radio'
  | 'warehouse'
  | 'fire'
  | 'shelter'
  | 'battery'
export interface NodeSpec {
  id: string
  kind: NodeKind
  name: Text
  x: number
  y: number
  demand?: number
  output?: number
  capacity?: number
  active?: boolean
  rotation?: number
  priority?: number
}

export interface LineSpec {
  id: string
  a: string
  b: string
  capacity: number
  enabled: boolean
  damaged?: boolean
  heat?: number
  aPort?: number
  bPort?: number
}
export type Weather = 'clear' | 'rain' | 'storm' | 'snow'
export type Mode = 'campaign' | 'crisis'
export type Difficulty = 'easy' | 'normal' | 'hard'
export interface Chapter {
  id: string
  title: Text
  brief: Text
  objectives: Text[]
  goals?: string[]
  size: number
  nodes: NodeSpec[]
  lines: LineSpec[]
  schedule: string[][]
  weather: Weather
  fuel: number
  parts: number
}

export interface ResourceEffect {
  fuel?: number
  parts?: number
  actions?: number
  stability?: number
  trust?: number
}
export interface Choice extends ResourceEffect {
  label: Text
  detail: Text
  delayed?: ResourceEffect & { in: number }
  requirePowered?: string
  demand?: { target: string; delta: number }
  output?: { target: string; delta: number }
  shield?: string
  cancelThreat?: boolean
}
export interface Threat {
  kind: 'line' | 'node' | 'power'
  target: string
  amount?: number
}
export interface Crisis {
  id: string
  title: Text
  description: Text
  choices: Choice[]
  threat?: Threat
}
export interface ProgressItem {
  id: string
  title: Text
  description: Text
}

const t = bilingual
export const DIFFICULTIES: Record<
  Difficulty,
  { label: Text; fuel: number; parts: number; stability: number }
> = {
  easy: {
    label: t('Мягкая смена', 'Relief shift'),
    fuel: 3,
    parts: 2,
    stability: 0,
  },
  normal: {
    label: t('Дежурная смена', 'Duty shift'),
    fuel: 0,
    parts: 0,
    stability: 0,
  },
  hard: {
    label: t('Красный уровень', 'Red alert'),
    fuel: -2,
    parts: -2,
    stability: 0,
  },
}

const nodeTypes: Record<NodeKind, Omit<NodeSpec, 'id' | 'x' | 'y'>> = {
  generator: {
    kind: 'generator',
    name: t('Дизельная ТЭЦ', 'Diesel station'),
    output: 10,
  },
  reserve: {
    kind: 'reserve',
    name: t('Резервный генератор', 'Standby generator'),
    output: 8,
    active: false,
  },
  junction: { kind: 'junction', name: t('Подстанция', 'Substation') },
  hospital: {
    kind: 'hospital',
    name: t('Больница', 'Hospital'),
    demand: 3,
    priority: 3,
  },
  water: {
    kind: 'water',
    name: t('Насосная станция', 'Pumping station'),
    demand: 2,
    priority: 2,
  },
  housing: {
    kind: 'housing',
    name: t('Жилой квартал', 'Housing block'),
    demand: 2,
    priority: 1,
  },
  radio: {
    kind: 'radio',
    name: t('Станция связи', 'Radio station'),
    demand: 1,
    priority: 2,
  },
  warehouse: {
    kind: 'warehouse',
    name: t('Склад снабжения', 'Supply depot'),
    demand: 1,
    priority: 0,
  },
  fire: {
    kind: 'fire',
    name: t('Пожарная часть', 'Fire station'),
    demand: 1,
    priority: 0,
  },
  shelter: {
    kind: 'shelter',
    name: t('Убежище', 'Shelter'),
    demand: 2,
    priority: 1,
  },
  battery: {
    kind: 'battery',
    name: t('Аккумуляторная', 'Battery bank'),
    capacity: 5,
  },
}

function node(
  id: string,
  kind: NodeKind,
  x: number,
  y: number,
  overrides: Partial<NodeSpec> = {},
): NodeSpec {
  return { ...nodeTypes[kind], id, x, y, ...overrides }
}

function line(
  id: string,
  a: string,
  b: string,
  overrides: Partial<LineSpec> = {},
): LineSpec {
  return { id, a, b, capacity: 4, enabled: true, ...overrides }
}

export const CHAPTERS: Chapter[] = [
  {
    id: 'first-hours',
    title: t('Первые часы', 'The First Hours'),
    brief: t(
      'Больница перешла на автономную батарею. Запустите дизельную ТЭЦ и подайте питание на западный берег.',
      'The hospital is on emergency batteries. Start the diesel station and bring power to the west bank.',
    ),
    objectives: [
      t(
        'Запустите дизельную ТЭЦ и запитайте больницу.',
        'Start the diesel station and power the hospital.',
      ),
      t(
        'Включите западный фидер и отремонтируйте линию жилого квартала.',
        'Close the west feeder and repair the line to the housing block.',
      ),
      t(
        'Распределите мощность между жильём, насосной и складом.',
        'Allocate power between housing, the pumps and the depot.',
      ),
    ],
    size: 6,
    goals: ['hospital', 'housing'],
    weather: 'clear',
    fuel: 14,
    parts: 7,
    nodes: [
      node('generator', 'generator', 2, 1, { active: false }),
      node('hospital', 'hospital', 2, 0),
      node('west', 'junction', 2, 3, {
        name: t('Западная подстанция', 'West substation'),
      }),
      node('east', 'junction', 4, 1, {
        name: t('Восточная подстанция', 'East substation'),
      }),
      node('water', 'water', 2, 5),
      node('warehouse', 'warehouse', 0, 3),
      node('housing', 'housing', 4, 3),
      node('radio', 'radio', 5, 1),
      node('reserve', 'reserve', 0, 5),
    ],
    lines: [
      line('hospital-feed', 'generator', 'hospital'),
      line('gen-west', 'generator', 'west', { enabled: false }),
      line('gen-east', 'generator', 'east'),
      line('west-water', 'west', 'water'),
      line('west-warehouse', 'west', 'warehouse'),
      line('west-housing', 'west', 'housing', { damaged: true }),
      line('east-radio', 'east', 'radio'),
      line('reserve-west', 'reserve', 'west'),
      line('bypass', 'east', 'housing', { enabled: false }),
    ],
    schedule: [
      ['triage', 'cold-storage'],
      ['water-truck', 'hand-cranks'],
      ['relay-manual', 'street-lights'],
      ['oxygen', 'depot-lock'],
      ['crowd', 'paper-roster'],
      ['night-shift', 'leak-inspection'],
    ],
  },
  {
    id: 'dry-city',
    title: t('Город без воды', 'The City Runs Dry'),
    brief: t(
      'Вода в магистралях заканчивается. Насосную и склад держит один фидер, а ближайшая подстанция сбрасывает нагрузку.',
      'The mains are running dry. The pumps and depot share a feeder, and the nearest substation is shedding load.',
    ),
    objectives: [
      t(
        'Восстановите питание насосной и склада.',
        'Restore power to the pumps and depot.',
      ),
      t(
        'Запасите энергию на время дефицита топлива.',
        'Store energy for the coming fuel shortage.',
      ),
      t(
        'Переведите нагрузку на другой фидер или усильте основной.',
        'Transfer load to the other feeder or reinforce the main one.',
      ),
    ],
    size: 6,
    goals: ['water', 'warehouse'],
    weather: 'rain',
    fuel: 9,
    parts: 7,
    nodes: [
      node('generator', 'generator', 1, 2),
      node('hospital', 'hospital', 1, 0),
      node('west', 'junction', 3, 2, {
        name: t('Насосная подстанция', 'Pump substation'),
        rotation: 1,
      }),
      node('east', 'junction', 1, 4, {
        name: t('Береговая подстанция', 'Riverside substation'),
      }),
      node('water', 'water', 5, 2),
      node('warehouse', 'warehouse', 3, 0),
      node('housing', 'housing', 4, 3),
      node('radio', 'radio', 0, 4),
      node('shelter', 'shelter', 1, 5),
      node('reserve', 'reserve', 5, 4),
      node('battery', 'battery', 3, 4),
    ],
    lines: [
      line('hospital-feed', 'generator', 'hospital'),
      line('gen-west', 'generator', 'west', { bPort: 3 }),
      line('gen-east', 'generator', 'east'),
      line('west-water', 'west', 'water', { aPort: 1 }),
      line('west-warehouse', 'west', 'warehouse', { aPort: 0 }),
      line('west-housing', 'west', 'housing', { aPort: 2 }),
      line('east-radio', 'east', 'radio'),
      line('east-shelter', 'east', 'shelter'),
      line('reserve-west', 'reserve', 'water', { enabled: false }),
      line('reserve-east', 'reserve', 'battery'),
      line('battery-east', 'battery', 'east'),
      line('bypass', 'water', 'housing', { enabled: false }),
    ],
    schedule: [
      ['low-pressure', 'canteen'],
      ['rations', 'slow-pump'],
      ['intake', 'diesel-water'],
      ['cold-bus', 'cell-recall'],
      ['boil-order', 'reservoir'],
      ['tankers', 'salvage'],
    ],
  },
  {
    id: 'storm',
    title: t('Шторм', 'The Storm'),
    brief: t(
      'Второй фронт идёт с востока. Защитите линии заранее и держите резерв готовым к резкому падению мощности.',
      'A second front is approaching from the east. Protect threatened lines and keep backup power ready for a sudden loss of output.',
    ),
    objectives: [
      t(
        'Проверяйте цель погодной угрозы перед каждым ходом.',
        'Check the target of each weather threat before committing.',
      ),
      t(
        'Защищайте нагруженные линии или готовьте обход.',
        'Shield busy feeders or prepare a detour.',
      ),
      t(
        'Держите больницу и радиостанцию в строю.',
        'Keep the hospital and radio online.',
      ),
    ],
    size: 6,
    goals: ['hospital', 'radio'],
    weather: 'storm',
    fuel: 9,
    parts: 7,
    nodes: [
      node('generator', 'generator', 3, 1),
      node('hospital', 'hospital', 3, 0),
      node('west', 'junction', 1, 1, {
        name: t('Северная подстанция', 'North substation'),
      }),
      node('east', 'junction', 3, 3, {
        name: t('Грозовой узел', 'Storm junction'),
        rotation: 3,
      }),
      node('water', 'water', 0, 1),
      node('warehouse', 'warehouse', 1, 2),
      node('housing', 'housing', 1, 0),
      node('radio', 'radio', 5, 3),
      node('shelter', 'shelter', 3, 5),
      node('reserve', 'reserve', 1, 5),
      node('battery', 'battery', 1, 3),
      node('fire', 'fire', 5, 1),
    ],
    lines: [
      line('hospital-feed', 'generator', 'hospital'),
      line('gen-west', 'generator', 'west'),
      line('gen-east', 'generator', 'east', { bPort: 0, heat: 1 }),
      line('west-water', 'west', 'water'),
      line('west-warehouse', 'west', 'warehouse'),
      line('west-housing', 'west', 'housing'),
      line('east-radio', 'east', 'radio', { aPort: 1 }),
      line('east-shelter', 'east', 'shelter', { aPort: 2 }),
      line('east-fire', 'radio', 'fire'),
      line('reserve-east', 'reserve', 'shelter', { enabled: false }),
      line('reserve-west', 'reserve', 'battery'),
      line('battery-west', 'battery', 'warehouse', { enabled: false }),
      line('bypass', 'battery', 'east', { bPort: 3 }),
      line('hospital-bypass', 'housing', 'hospital', { enabled: false }),
    ],
    schedule: [
      ['crosswind', 'lightning'],
      ['brownout', 'wet-diesel'],
      ['tower-guy', 'shelter-roof'],
      ['relay-fire', 'ground-fault'],
      ['surge', 'tunnel-flood'],
      ['aftershock', 'road-ice'],
    ],
  },
  {
    id: 'last-light',
    title: t('Последний свет', 'The Last Light'),
    brief: t(
      'Спасатели вышли на аварийную частоту. Через 18 часов больница, водоснабжение и связь должны пережить один общий пик.',
      'Rescuers are on the emergency frequency. In 18 hours the hospital, water and radio must survive a simultaneous peak.',
    ),
    objectives: [
      t(
        'Удерживайте больницу, воду и связь до 72-го часа.',
        'Keep the hospital, water and radio online at hour 72.',
      ),
      t(
        'Оставьте резерв мощности на финальные переговоры.',
        'Reserve power for the final radio contact.',
      ),
      t(
        'Снижайте нагрузку заранее, если прогноз показывает отказ.',
        'Shed load early if the forecast shows a failure.',
      ),
    ],
    size: 7,
    goals: ['hospital', 'water', 'radio'],
    weather: 'snow',
    fuel: 10,
    parts: 7,
    nodes: [
      node('generator', 'generator', 3, 2, { output: 9 }),
      node('hospital', 'hospital', 3, 0),
      node('west', 'junction', 1, 2, { name: t('Западная шина', 'West bus') }),
      node('east', 'junction', 5, 2, {
        name: t('Подстанция штаба', 'Command substation'),
        rotation: 2,
      }),
      node('water', 'water', 0, 2),
      node('warehouse', 'warehouse', 1, 0),
      node('housing', 'housing', 1, 4),
      node('radio', 'radio', 6, 2),
      node('shelter', 'shelter', 5, 4),
      node('reserve', 'reserve', 3, 6),
      node('battery', 'battery', 3, 4),
      node('fire', 'fire', 5, 0),
      node('relay', 'junction', 3, 5, {
        name: t('Распределитель резерва', 'Reserve switchboard'),
      }),
    ],
    lines: [
      line('hospital-feed', 'generator', 'hospital'),
      line('gen-west', 'generator', 'west', { heat: 1 }),
      line('gen-east', 'generator', 'east', { bPort: 3 }),
      line('west-water', 'west', 'water'),
      line('west-warehouse', 'west', 'warehouse'),
      line('west-housing', 'west', 'housing'),
      line('east-radio', 'east', 'radio', { aPort: 1 }),
      line('east-shelter', 'east', 'shelter', { aPort: 2 }),
      line('east-fire', 'east', 'fire', { aPort: 0 }),
      line('reserve-main', 'reserve', 'relay', { capacity: 6 }),
      line('reserve-west', 'relay', 'housing', { enabled: false }),
      line('reserve-east', 'relay', 'shelter'),
      line('battery-link', 'battery', 'relay'),
      line('bypass', 'battery', 'generator', { enabled: false }),
      line('hospital-bypass', 'warehouse', 'hospital', { enabled: false }),
    ],
    schedule: [
      ['rescue-window', 'roof-beacons'],
      ['night-freeze', 'snow-removal'],
      ['frequency', 'power-escort'],
      ['last-drum', 'evacuation'],
      ['grid-sag', 'district-split'],
      ['final-contact'],
    ],
  },
]

function choice(
  ru: string,
  en: string,
  detailRu: string,
  detailEn: string,
  effect: Omit<Choice, 'label' | 'detail'>,
): Choice {
  return { label: t(ru, en), detail: t(detailRu, detailEn), ...effect }
}

function crisis(
  id: string,
  ru: string,
  en: string,
  descRu: string,
  descEn: string,
  choices: Choice[],
  threat?: Threat,
): Crisis {
  return {
    id,
    title: t(ru, en),
    description: t(descRu, descEn),
    choices,
    threat,
  }
}

const crises = [
  crisis(
    'triage',
    'Последний пациент',
    'One Last Patient',
    'Хирург просит запустить второй операционный стол. С этого момента больнице потребуется дополнительная единица энергии.',
    'The surgeon asks to open a second operating table. From now on the hospital will need one extra unit of power.',
    [
      choice(
        'Открыть операционную',
        'Open the operating room',
        '+1 к нагрузке больницы, +5 доверия при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 hospital load, +5 trust if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'hospital', delta: 1 },
          requirePowered: 'hospital',
          trust: 5,
        },
      ),
      choice(
        'Перевести пациента',
        'Transfer the patient',
        '−1 топливо на транспорт, +2 доверия.',
        '−1 fuel for transport, +2 trust.',
        { fuel: -1, trust: 2 },
      ),
    ],
  ),
  crisis(
    'water-truck',
    'Фляги на площади',
    'Jugs in the Square',
    'У насосной очередь. Водители могут развезти запас воды, пока бригада подключает насосы.',
    'People are queuing at the pumps. Drivers can distribute stored water while the crew reconnects the station.',
    [
      choice(
        'Отправить грузовик',
        'Send the truck',
        '−2 топлива, +4 стабильности.',
        '−2 fuel, +4 stability.',
        { fuel: -2, stability: 4 },
      ),
      choice(
        'Подключить насосную',
        'Promise water service',
        '+4 доверия при питании насосной. Срыв: −3 стабильности, −2 доверия.',
        '+4 trust if the pumps are powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'water', trust: 4 },
      ),
    ],
  ),
  crisis(
    'relay-manual',
    'Инструкция на полях',
    'Notes in the Margins',
    'Бывший электрик принёс чертёж обходного фидера. Он останется помогать, если дать ему детали для приборов.',
    'A retired electrician brings a sketch of a bypass. He will stay to help if given spare instrument parts.',
    [
      choice(
        'Поддержать добровольца',
        'Support the volunteer',
        '−1 запчасть. Через два хода: +3 запчасти, +2 доверия.',
        '−1 part. In two shifts: +3 parts and +2 trust.',
        { parts: -1, delayed: { in: 2, parts: 3, trust: 2 } },
      ),
      choice(
        'Принять только схему',
        'Take the drawing',
        '+1 доверие сейчас.',
        '+1 trust now.',
        { trust: 1 },
      ),
    ],
  ),
  crisis(
    'oxygen',
    'Кислород до рассвета',
    'Oxygen Until Dawn',
    'Стационар просит запитать компрессор. Есть запасной баллон, но для перевозки нужна машина.',
    'The hospital needs power for its compressor. A spare cylinder is available if a truck can pick it up.',
    [
      choice(
        'Запустить компрессор',
        'Run the compressor',
        '+1 к нагрузке больницы. Через ход +3 стабильности при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 hospital load. In one shift: +3 stability if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'hospital', delta: 1 },
          requirePowered: 'hospital',
          delayed: { in: 1, stability: 3 },
        },
      ),
      choice(
        'Доставить баллон',
        'Deliver the cylinder',
        '−1 топливо, +1 стабильность сейчас.',
        '−1 fuel, +1 stability now.',
        { fuel: -1, stability: 1 },
      ),
    ],
  ),
  crisis(
    'crowd',
    'Тёмный проспект',
    'The Unlit Avenue',
    'Жители перекрыли проспект и требуют включить свет. Можно сократить вечернюю нагрузку по договорённости с домами.',
    'Residents block the avenue and demand lights. The block captains can agree to keep shared equipment switched off.',
    [
      choice(
        'Договориться о лимите',
        'Agree on a limit',
        '−1 к нагрузке жилья, −2 доверия.',
        '−1 housing load, −2 trust.',
        { demand: { target: 'housing', delta: -1 }, trust: -2 },
      ),
      choice(
        'Вернуть свет полностью',
        'Restore full service',
        '+5 доверия при питании жилья. Срыв: −3 стабильности, −2 доверия.',
        '+5 trust if housing is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'housing', trust: 5 },
      ),
    ],
  ),
  crisis(
    'night-shift',
    'Вторая смена',
    'The Relief Crew',
    'Техники готовы задержаться на постах. Они просят оставить им часть деталей для собственных инструментов.',
    'Technicians agree to stay on their rounds. They need a few parts to keep their tools working.',
    [
      choice(
        'Выдать комплект',
        'Issue a repair kit',
        '−2 запчасти, +2 доверия. Через два хода: +4 запчасти.',
        '−2 parts, +2 trust. In two shifts: +4 parts.',
        { parts: -2, trust: 2, delayed: { in: 2, parts: 4 } },
      ),
      choice(
        'Отправить людей отдыхать',
        'Send the crew to rest',
        '+3 доверия.',
        '+3 trust.',
        { trust: 3 },
      ),
    ],
  ),
  crisis(
    'cold-storage',
    'Холодовой шкаф',
    'The Medicine Fridge',
    'На складе остаются лекарства, которым нужен холод. Доставка в больницу освободит холодильное место.',
    'The depot still has medicine that needs refrigeration. Taking it to the hospital would clear the fridge.',
    [
      choice(
        'Хранить на складе',
        'Keep it at the depot',
        '+1 к нагрузке склада, +4 доверия при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 depot load, +4 trust if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'warehouse', delta: 1 },
          requirePowered: 'warehouse',
          trust: 4,
        },
      ),
      choice(
        'Перевезти лекарства',
        'Move the medicine',
        '−1 топливо, +2 стабильности.',
        '−1 fuel, +2 stability.',
        { fuel: -1, stability: 2 },
      ),
    ],
  ),
  crisis(
    'hand-cranks',
    'Ручные насосы',
    'Hand Pumps',
    'Сантехники нашли ручные насосы. Чтобы они заработали, нужны прокладки и время.',
    'Plumbers found hand pumps. They need seals and time to get them running.',
    [
      choice(
        'Восстановить насосы',
        'Restore the hand pumps',
        '−1 запчасть. Через ход: +4 стабильности.',
        '−1 part. In one shift: +4 stability.',
        { parts: -1, delayed: { in: 1, stability: 4 } },
      ),
      choice(
        'Держаться на остатках',
        'Run on remaining water',
        '+1 доверие, если насосная включена. Срыв: −3 стабильности, −2 доверия.',
        '+1 trust if the pumping station is online. Failure: −3 stability, −2 trust.',
        { requirePowered: 'water', trust: 1 },
      ),
    ],
  ),
  crisis(
    'street-lights',
    'Фонари на перекрёстках',
    'Lights at the Crossings',
    'Патрули просят оставить фонари на ключевых переходах, даже если придётся отключить общедомовую технику.',
    'Patrols ask to keep the busiest crossings lit, even if the blocks have to shut down shared equipment.',
    [
      choice(
        'Ввести световой график',
        'Start a lighting rota',
        '−1 к нагрузке жилья, +1 стабильность, −2 доверия.',
        '−1 housing load, +1 stability, −2 trust.',
        { demand: { target: 'housing', delta: -1 }, stability: 1, trust: -2 },
      ),
      choice(
        'Раздать фонари',
        'Hand out lanterns',
        '−1 запчасть, +3 доверия.',
        '−1 part, +3 trust.',
        { parts: -1, trust: 3 },
      ),
    ],
  ),
  crisis(
    'depot-lock',
    'Дверь склада',
    'The Depot Lock',
    'Электрозамок аварийного склада сел. Нужен ручной привод или питание на время выгрузки.',
    'The emergency depot lock has failed. It needs a manual drive or enough power to unload the stocks.',
    [
      choice(
        'Вскрыть вручную',
        'Open by hand',
        '−1 действие, +2 топлива.',
        '−1 action, +2 fuel.',
        { actions: -1, fuel: 2 },
      ),
      choice(
        'Подать питание на склад',
        'Power the depot',
        '+2 запчасти при питании склада. Срыв: −3 стабильности, −2 доверия.',
        '+2 parts if the depot is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'warehouse', parts: 2 },
      ),
    ],
  ),
  crisis(
    'paper-roster',
    'Списки на бумаге',
    'Paper Roster',
    'Диспетчеры теряют заявки на ремонт. Можно выделить людей на сверку или послать единый список по радио.',
    'Dispatchers are losing repair requests. Assign people to reconcile them or broadcast one list over the radio.',
    [
      choice(
        'Сверить заявки',
        'Reconcile requests',
        '−1 действие, +3 стабильности.',
        '−1 action, +3 stability.',
        { actions: -1, stability: 3 },
      ),
      choice(
        'Обновить список по радио',
        'Read the list over radio',
        '+3 доверия при питании связи. Срыв: −3 стабильности, −2 доверия.',
        '+3 trust if the radio is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'radio', trust: 3 },
      ),
    ],
  ),
  crisis(
    'leak-inspection',
    'Запах солярки',
    'The Smell of Diesel',
    'Дозор заметил течь у резервного генератора. Можно залатать бак или перелить остаток вручную.',
    'A patrol sees a leak by the standby generator. Patch the tank or siphon the remaining fuel by hand.',
    [
      choice(
        'Залатать бак',
        'Patch the tank',
        '−1 запчасть. Через ход: +3 топлива.',
        '−1 part. In one shift: +3 fuel.',
        { parts: -1, delayed: { in: 1, fuel: 3 } },
      ),
      choice(
        'Слить остаток',
        'Siphon the fuel',
        '+1 топливо сейчас, −1 доверие.',
        '+1 fuel now, −1 trust.',
        { fuel: 1, trust: -1 },
      ),
    ],
  ),

  crisis(
    'low-pressure',
    'Красная стрелка',
    'The Pressure Gauge',
    'Давление в водопроводе падает. Открытие резервной магистрали даст воду сразу, но нагрузит насосы.',
    'Mains pressure is falling. Opening the emergency supply will deliver water fast but put a greater load on the pumps.',
    [
      choice(
        'Открыть магистраль',
        'Open the emergency main',
        '+1 к нагрузке насосной, +5 стабильности при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 pump load, +5 stability if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'water', delta: 1 },
          requirePowered: 'water',
          stability: 5,
        },
      ),
      choice(
        'Подать воду по графику',
        'Schedule water delivery',
        '−1 к нагрузке насосной, −3 доверия.',
        '−1 pump load, −3 trust.',
        { demand: { target: 'water', delta: -1 }, trust: -3 },
      ),
    ],
  ),
  crisis(
    'rations',
    'Талоны на воду',
    'Water Rations',
    'Склад готов распределить талоны, если его терминалы заработают. Открытая раздача быстрее, но истощит запас топлива.',
    'The depot can issue water rations if its terminals come online. Open distribution is quicker but will eat through the fuel reserve.',
    [
      choice(
        'Запустить терминалы',
        'Power the terminals',
        '+2 запчасти и +4 доверия при питании склада. Срыв: −3 стабильности, −2 доверия.',
        '+2 parts and +4 trust if the depot is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'warehouse', parts: 2, trust: 4 },
      ),
      choice(
        'Развезти воду всем',
        'Send water to everyone',
        '−2 топлива, +6 доверия.',
        '−2 fuel, +6 trust.',
        { fuel: -2, trust: 6 },
      ),
    ],
  ),
  crisis(
    'intake',
    'Песок в водозаборе',
    'Silt at the Intake',
    'Автоматика водозабора подаёт сигнал о заклинивании. Если ничего не изменить, фидер насосной отключится.',
    'The intake controls report a jam. Unless the intake is cleared, the pump feeder will trip.',
    [
      choice(
        'Очистить решётку',
        'Clear the intake screen',
        '−1 действие, отмена угрозы линии.',
        '−1 action, prevents the line fault.',
        { actions: -1, cancelThreat: true },
      ),
      choice(
        'Поставить защиту',
        'Fit a bypass relay',
        '−2 запчасти, отмена угрозы линии и +2 доверия.',
        '−2 parts, prevents the line fault and grants +2 trust.',
        { parts: -2, cancelThreat: true, trust: 2 },
      ),
      choice(
        'Дать автоматике сработать',
        'Let the feeder trip',
        'Фидер насосной отключится. +1 запчасть из узла.',
        'The pump feeder trips. Recover +1 part from the node.',
        { parts: 1 },
      ),
    ],
    { kind: 'line', target: 'west-water' },
  ),
  crisis(
    'cold-bus',
    'Тёплый автобус',
    'The Heated Bus',
    'Жители пришли к убежищу раньше, чем ожидалось. Пустой автобус может стать пунктом обогрева за счёт топлива.',
    'People arrive at the shelter ahead of schedule. An idle bus can become a warming station if it gets fuel.',
    [
      choice(
        'Заправить автобус',
        'Fuel the bus',
        '−2 топлива, +4 стабильности.',
        '−2 fuel, +4 stability.',
        { fuel: -2, stability: 4 },
      ),
      choice(
        'Открыть второй зал',
        'Open the second hall',
        '+1 к нагрузке убежища, +5 доверия при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 shelter load, +5 trust if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'shelter', delta: 1 },
          requirePowered: 'shelter',
          trust: 5,
        },
      ),
    ],
  ),
  crisis(
    'boil-order',
    'Воду кипятить',
    'Boil Water Advisory',
    'Насосная подаёт мутную воду. Диспетчеры могут запитать очистку или передать предупреждение по радио.',
    'The pumps are delivering cloudy water. Dispatch can power the filters or broadcast a warning over the radio.',
    [
      choice(
        'Открыть фильтры',
        'Run the filters',
        '+1 к нагрузке насосной, +4 стабильности при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 pump load, +4 stability if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'water', delta: 1 },
          requirePowered: 'water',
          stability: 4,
        },
      ),
      choice(
        'Передать предупреждение',
        'Broadcast an advisory',
        '+3 доверия при питании связи. Срыв: −3 стабильности, −2 доверия.',
        '+3 trust if the radio is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'radio', trust: 3 },
      ),
    ],
  ),
  crisis(
    'tankers',
    'Цистерны у шлюза',
    'Tankers at the Lock',
    'Водители предлагают обменять дизель на ремонтный комплект. Они уйдут по старому каналу до конца смены.',
    'The drivers offer to trade diesel for a repair kit. They leave along the old canal at the end of the shift.',
    [
      choice(
        'Обменять детали на дизель',
        'Trade parts for diesel',
        '−2 запчасти, +4 топлива сейчас.',
        '−2 parts, +4 fuel now.',
        { parts: -2, fuel: 4 },
      ),
      choice(
        'Запросить эвакуацию',
        'Request an evacuation',
        '−1 топливо, +4 стабильности сейчас.',
        '−1 fuel, +4 stability now.',
        { fuel: -1, stability: 4 },
      ),
    ],
  ),
  crisis(
    'canteen',
    'Кухня в ангаре',
    'The Hangar Kitchen',
    'Складская бригада откроет горячую кухню, если диспетчер выделит дизель или запустит электроплиты.',
    'The depot crew will open a field kitchen if dispatch brings diesel or powers the electric stoves.',
    [
      choice(
        'Запитать плиты',
        'Power the stoves',
        '+1 к нагрузке склада, +5 доверия при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 depot load, +5 trust if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'warehouse', delta: 1 },
          requirePowered: 'warehouse',
          trust: 5,
        },
      ),
      choice(
        'Выдать дизель',
        'Issue diesel',
        '−1 топливо, +3 доверия.',
        '−1 fuel, +3 trust.',
        { fuel: -1, trust: 3 },
      ),
    ],
  ),
  crisis(
    'slow-pump',
    'Насос на малом ходу',
    'Pumps at Low Speed',
    'Инженер предлагает временно качать воду медленнее. Сеть разгрузится, но верхние этажи останутся без воды.',
    'An engineer can temporarily slow the pumps. The grid will have more room, but upper floors will go dry.',
    [
      choice(
        'Включить экономичный режим',
        'Use low-speed mode',
        '−1 к нагрузке насосной, −2 доверия.',
        '−1 pump load, −2 trust.',
        { demand: { target: 'water', delta: -1 }, trust: -2 },
      ),
      choice(
        'Держать полную подачу',
        'Maintain full flow',
        '+4 стабильности при питании насосной. Срыв: −3 стабильности, −2 доверия.',
        '+4 stability if the pumps are powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'water', stability: 4 },
      ),
    ],
  ),
  crisis(
    'diesel-water',
    'Вода в баке',
    'Water in the Fuel',
    'После дождя дизель смешался с водой. Можно быстро перегнать часть топлива или заменить отстойник.',
    'Rainwater has entered the diesel. Siphon off a small amount quickly or replace the separator.',
    [
      choice(
        'Поставить отстойник',
        'Replace the separator',
        '−2 запчасти, отмена потери мощности.',
        '−2 parts, prevents the output loss.',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Слить нижний слой',
        'Drain the tank',
        '−2 топлива, отмена потери мощности.',
        '−2 fuel, prevents the output loss.',
        { fuel: -2, cancelThreat: true },
      ),
      choice(
        'Работать на остатках',
        'Run on the remainder',
        '−2 мощности ТЭЦ на ход.',
        '−2 diesel station output for this shift.',
        {},
      ),
    ],
    { kind: 'power', target: 'generator', amount: 2 },
  ),
  crisis(
    'cell-recall',
    'Вздувшиеся ячейки',
    'Swollen Cells',
    'Оператор аккумуляторной заметил деформацию ячеек. Ему нужны детали для безопасного обхода.',
    'The battery operator reports swollen cells. She needs a few parts to bypass the affected section safely.',
    [
      choice(
        'Исключить ячейки',
        'Isolate the cells',
        '−2 запчасти, аккумуляторная сохраняет работоспособность.',
        '−2 parts, keeps the battery bank operational.',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Обесточить станцию',
        'Shut down the bank',
        'Аккумуляторная отключается до ремонта. +1 запчасть.',
        'The battery bank goes offline until repaired. Recover +1 part.',
        { parts: 1 },
      ),
    ],
    { kind: 'node', target: 'battery' },
  ),
  crisis(
    'reservoir',
    'Аварийный резервуар',
    'The Emergency Cistern',
    'Дворники нашли резервуар с технической водой. Его можно доставить в убежище или продать соседним дворам за топливо.',
    'Groundskeepers found a cistern of utility water. Send it to the shelter or trade it for fuel with the neighbouring blocks.',
    [
      choice(
        'Отдать воду убежищу',
        'Send the water to the shelter',
        '+4 стабильности сейчас.',
        '+4 stability now.',
        { stability: 4 },
      ),
      choice(
        'Обменять запас',
        'Trade the reserve',
        '+2 топлива, −3 доверия.',
        '+2 fuel, −3 trust.',
        { fuel: 2, trust: -3 },
      ),
    ],
  ),
  crisis(
    'salvage',
    'Катер у водосброса',
    'The Boat at the Spillway',
    'На отмели застрял ремонтный катер. Заправьте машину и отправьте буксир или снимите то, до чего можно достать с берега.',
    'A repair boat is stuck on a sandbar. Fuel a tow vehicle or take only the parts that can be reached from shore.',
    [
      choice(
        'Отправить буксир',
        'Send a tow vehicle',
        '−2 топлива. Через ход: +4 запчасти.',
        '−2 fuel. In one shift: +4 parts.',
        { fuel: -2, delayed: { in: 1, parts: 4 } },
      ),
      choice(
        'Снять наружное крепление',
        'Take the external bracket',
        '+1 запчасть сейчас.',
        '+1 part now.',
        { parts: 1 },
      ),
    ],
  ),

  crisis(
    'crosswind',
    'Поперечный ветер',
    'Crosswind',
    'На восточном фидере раскачивается пролёт. Бригада может стянуть крепления до прихода фронта.',
    'A span on the east feeder is swaying. The crew can tighten the brackets before the front arrives.',
    [
      choice(
        'Стянуть опоры',
        'Secure the supports',
        '−1 действие и −1 запчасть. Восточный фидер защищён от погодного отказа.',
        '−1 action and −1 part. Protects the east feeder from the weather fault.',
        { actions: -1, parts: -1, cancelThreat: true },
      ),
      choice(
        'Готовить обход',
        'Prepare a detour',
        'Восточному фидеру грозит отказ. +2 запчасти на прокладку обхода.',
        'The east feeder is threatened. Gain +2 parts to build a detour.',
        { parts: 2 },
      ),
    ],
    { kind: 'line', target: 'gen-east' },
  ),
  crisis(
    'brownout',
    'Провал мощности',
    'Brownout',
    'Дежурный слышит перебои в ТЭЦ. Запасной топливный тракт удержит подачу, но расход увеличится.',
    'The station operator hears the engine misfire. The backup fuel intake can keep it running at full output, at a cost.',
    [
      choice(
        'Переключить тракт',
        'Switch to backup intake',
        '−2 топлива, отмена потери мощности.',
        '−2 fuel, prevents the output loss.',
        { fuel: -2, cancelThreat: true },
      ),
      choice(
        'Сохранить топливо',
        'Conserve fuel',
        '−3 мощности ТЭЦ на ход. +1 запчасть со снятого фильтра.',
        '−3 diesel station output for this shift. Recover +1 part from the removed filter.',
        { parts: 1 },
      ),
    ],
    { kind: 'power', target: 'generator', amount: 3 },
  ),
  crisis(
    'tower-guy',
    'Растяжка антенны',
    'The Antenna Guy Wire',
    'Натяжение растяжки у радиомачты падает. Если передатчик отключится, диспетчеры пропустят сводку фронта.',
    'Tension is dropping on the radio mast’s guy wire. If the transmitter goes dark, dispatch misses the storm bulletin.',
    [
      choice(
        'Закрепить мачту',
        'Secure the mast',
        '−2 запчасти, отмена отказа станции связи.',
        '−2 parts, prevents the radio outage.',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Свернуть передачу',
        'End transmission',
        'Связь под угрозой. +2 запчасти из разобранного усилителя.',
        'Radio is threatened. Recover +2 parts from the idle amplifier.',
        { parts: 2 },
      ),
    ],
    { kind: 'node', target: 'radio' },
  ),
  crisis(
    'relay-fire',
    'Горячий шкаф',
    'Hot Switchgear',
    'Датчик сообщает о дыме в распределительном шкафу западного фидера. Пожарные готовы выйти, если связь с частью сохранится.',
    'Smoke is reported in the west feeder switchgear. Firefighters can respond if the station stays online.',
    [
      choice(
        'Вызвать дежурный расчёт',
        'Call the fire crew',
        '−1 действие, отмена угрозы линии. +3 доверия при питании части. Срыв питания: −3 стабильности, −2 доверия.',
        '−1 action, prevents the line fault. +3 trust if the fire station is powered. Power failure: −3 stability, −2 trust.',
        { actions: -1, cancelThreat: true, requirePowered: 'fire', trust: 3 },
      ),
      choice(
        'Отдать детали инженерам',
        'Issue a replacement breaker',
        '−2 запчасти, отмена угрозы линии.',
        '−2 parts, prevents the line fault.',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Отвести бригаду',
        'Withdraw the crew',
        'Западный фидер под угрозой. +2 топлива из запасов расчёта.',
        'The west feeder is threatened. Recover +2 fuel from the crew reserves.',
        { fuel: 2 },
      ),
    ],
    { kind: 'line', target: 'gen-west' },
  ),
  crisis(
    'surge',
    'Скачок напряжения',
    'The Voltage Spike',
    'На входе больничной линии идёт импульс. Можно заменить защиту или заранее перевести больницу на обход.',
    'A surge is headed for the hospital feeder. Replace the protection or transfer the hospital to its alternate feed.',
    [
      choice(
        'Сменить защиту',
        'Replace the arrester',
        '−2 запчасти, отмена угрозы линии.',
        '−2 parts, prevents the line fault.',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Рассчитывать на обход',
        'Use the alternate feed',
        'Основная линия под угрозой. +4 доверия при питании больницы. Срыв: −3 стабильности, −2 доверия.',
        'The primary feeder is threatened. +4 trust if the hospital stays powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'hospital', trust: 4 },
      ),
    ],
    { kind: 'line', target: 'hospital-feed' },
  ),
  crisis(
    'aftershock',
    'Просвет между фронтами',
    'Between Fronts',
    'Фронт отступил на несколько часов. Это последний шанс разобрать обесточенный шкаф или передать жителям сводку.',
    'The front has receded for a few hours. This is the last chance to salvage a dead cabinet or broadcast a bulletin.',
    [
      choice(
        'Разобрать шкаф',
        'Salvage the cabinet',
        '−1 действие, +3 запчасти.',
        '−1 action, +3 parts.',
        { actions: -1, parts: 3 },
      ),
      choice(
        'Передать сводку',
        'Broadcast an update',
        '+5 доверия при питании связи. Срыв: −3 стабильности, −2 доверия.',
        '+5 trust if the radio is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'radio', trust: 5 },
      ),
    ],
  ),
  crisis(
    'lightning',
    'Молния на объездной',
    'Lightning at the Bypass',
    'Гроза приближается к обходу на аккумуляторную. По запасному пролёту можно дать обходное питание только после укрепления.',
    'Lightning is moving towards the battery bypass. The spare span needs reinforcement before it can carry the diverted load.',
    [
      choice(
        'Укрепить пролёт',
        'Reinforce the span',
        '−1 действие, отмена угрозы обходу.',
        '−1 action, prevents the bypass fault.',
        { actions: -1, cancelThreat: true },
      ),
      choice(
        'Разобрать ограничитель',
        'Salvage the arrester',
        '+2 запчасти. Обход под угрозой.',
        '+2 parts. The bypass is threatened.',
        { parts: 2 },
      ),
    ],
    { kind: 'line', target: 'bypass' },
  ),
  crisis(
    'wet-diesel',
    'Туман над топливом',
    'Mist Across the Fuel Yard',
    'Вода в заборном тракте резервного генератора. Можно продуть контур или принять падение мощности.',
    'Water has entered the standby generator’s intake. Purge the fuel loop or accept reduced output.',
    [
      choice(
        'Продуть контур',
        'Purge the loop',
        '−1 топливо, отмена потери мощности резерва.',
        '−1 fuel, prevents the standby output loss.',
        { fuel: -1, cancelThreat: true },
      ),
      choice(
        'Оставить всё как есть',
        'Leave the intake alone',
        '−3 мощности резерва на ход, +1 запчасть.',
        '−3 standby output this shift, +1 part.',
        { parts: 1 },
      ),
    ],
    { kind: 'power', target: 'reserve', amount: 3 },
  ),
  crisis(
    'shelter-roof',
    'Протечка',
    'The Roof Leak',
    'В щитовой убежища течёт потолок. Временная заплата удержит питание, но потребует аварийных материалов.',
    'The shelter switch room ceiling is leaking. A temporary patch will keep it online, but it needs emergency materials.',
    [
      choice(
        'Закрыть протечку',
        'Patch the leak',
        '−1 запчасть, отмена отказа убежища.',
        '−1 part, prevents the shelter outage.',
        { parts: -1, cancelThreat: true },
      ),
      choice(
        'Закрыть отсек',
        'Close the room',
        'Убежище под угрозой. +2 стабильности за перевод жителей в сухой зал.',
        'The shelter is threatened. Gain +2 stability for moving people to a dry hall.',
        { stability: 2 },
      ),
    ],
    { kind: 'node', target: 'shelter' },
  ),
  crisis(
    'ground-fault',
    'Земляной ток',
    'Ground Fault',
    'Дождь замкнул датчик на линии к пожарной части. Потеря связи с расчётом уменьшит резерв реагирования.',
    'Rain has shorted a sensor on the fire station’s feeder. Losing the crew will strain emergency response.',
    [
      choice(
        'Изолировать датчик',
        'Isolate the sensor',
        '−1 действие, отмена угрозы линии.',
        '−1 action, prevents the line fault.',
        { actions: -1, cancelThreat: true },
      ),
      choice(
        'Снять датчик после отказа',
        'Salvage the sensor after the fault',
        'Линия под угрозой. Через ход: +2 запчасти.',
        'The line is threatened. In one shift: +2 parts.',
        { delayed: { in: 1, parts: 2 } },
      ),
    ],
    { kind: 'line', target: 'east-fire' },
  ),
  crisis(
    'tunnel-flood',
    'Подтопленный кабель',
    'The Flooded Cable',
    'Кабель до резервного генератора под водой. Бригаде нужны материалы, чтобы не потерять соединение.',
    'The standby generator cable is underwater. The crew needs materials to keep the link in service.',
    [
      choice(
        'Герметизировать соединение',
        'Seal the connection',
        '−2 запчасти, отмена угрозы линии.',
        '−2 parts, prevents the line fault.',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Отсоединить пролёт',
        'Isolate the span',
        'Линия под угрозой. +2 стабильности за безопасный отвод воды.',
        'The line is threatened. +2 stability for safely diverting the water.',
        { stability: 2 },
      ),
    ],
    { kind: 'line', target: 'reserve-west' },
  ),
  crisis(
    'road-ice',
    'Лёд на виадуке',
    'Ice on the Viaduct',
    'Ремонтная машина не может подняться на виадук. Пожарные могут расчистить проезд, если часть на связи.',
    'The repair truck cannot climb the viaduct. Firefighters can clear the way if the station is online.',
    [
      choice(
        'Позвать пожарных',
        'Call in the fire crew',
        '+4 стабильности при питании части. Срыв: −3 стабильности, −2 доверия.',
        '+4 stability if the fire station is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'fire', stability: 4 },
      ),
      choice(
        'Послать второй тягач',
        'Dispatch a second tow truck',
        '−1 топливо, +2 доверия.',
        '−1 fuel, +2 trust.',
        { fuel: -1, trust: 2 },
      ),
    ],
  ),

  crisis(
    'rescue-window',
    'Частота спасателей',
    'The Rescue Frequency',
    'Спасатели передают пробный вызов. Усилитель радиостанции повысит шансы, но потребует дополнительную энергию.',
    'Rescuers make a test call. The radio amplifier will improve reception but needs extra power.',
    [
      choice(
        'Включить усилитель',
        'Power the amplifier',
        '+1 к нагрузке связи, +6 доверия при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 radio load, +6 trust if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'radio', delta: 1 },
          requirePowered: 'radio',
          trust: 6,
        },
      ),
      choice(
        'Передать короткий ответ',
        'Send a brief reply',
        '+2 доверия при питании связи. Срыв: −3 стабильности, −2 доверия.',
        '+2 trust if the radio is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'radio', trust: 2 },
      ),
    ],
  ),
  crisis(
    'night-freeze',
    'Мороз на вводе',
    'The Overnight Freeze',
    'Насосная потребует больше энергии для обогрева. Дежурный может снять лёд вручную, пока ещё открыты ворота.',
    'The pumping station needs extra power to keep its intake warm. An operator can clear the ice by hand while the gates are open.',
    [
      choice(
        'Подключить греющий кабель',
        'Power the heating cable',
        '+1 к нагрузке насосной, +5 стабильности при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 pump load, +5 stability if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'water', delta: 1 },
          requirePowered: 'water',
          stability: 5,
        },
      ),
      choice(
        'Послать бригаду к воротам',
        'Send the crew to the gates',
        '−1 действие, +2 стабильности.',
        '−1 action, +2 stability.',
        { actions: -1, stability: 2 },
      ),
    ],
  ),
  crisis(
    'frequency',
    'Помехи в эфире',
    'Interference',
    'Радиостанцию накрывают помехи с подстанции. Нужно заменить фильтр или заранее вывести на связь переносной пост.',
    'Switchgear interference is overwhelming the radio. Replace its filter or move transmission to a portable rig.',
    [
      choice(
        'Поставить фильтр',
        'Replace the filter',
        '−2 запчасти, отмена отказа связи.',
        '−2 parts, prevents the radio outage.',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Питать переносной пост',
        'Power the portable rig',
        '−1 топливо, отмена отказа связи, −2 доверия из-за неполной сводки.',
        '−1 fuel, prevents the radio outage, −2 trust for the incomplete bulletin.',
        { fuel: -1, cancelThreat: true, trust: -2 },
      ),
      choice(
        'Выдержать радиомолчание',
        'Go radio silent',
        'Связь под угрозой. +2 топлива из переносного поста.',
        'The radio is threatened. Recover +2 fuel from the portable rig.',
        { fuel: 2 },
      ),
    ],
    { kind: 'node', target: 'radio' },
  ),
  crisis(
    'last-drum',
    'Последняя бочка',
    'The Last Drum',
    'Последняя бочка солярки нужна и электрикам, и водителям эвакуации. Каждая сторона ждёт ответа.',
    'Both the grid crew and the evacuation drivers need the last drum of diesel. Both await an answer.',
    [
      choice(
        'Забрать для сети',
        'Claim the fuel for the grid',
        '+4 топлива, −5 доверия.',
        '+4 fuel, −5 trust.',
        { fuel: 4, trust: -5 },
      ),
      choice(
        'Отдать машинам',
        'Give the fuel to the evacuation crew',
        '+5 доверия и +3 стабильности.',
        '+5 trust and +3 stability.',
        { trust: 5, stability: 3 },
      ),
    ],
  ),
  crisis(
    'grid-sag',
    'Просадка на западе',
    'West Feeder Sag',
    'Западная шина проседает перед финальной сменой. Дежурный видит признаки повреждения изоляции.',
    'The west bus sags ahead of the final shift. The operator sees signs of insulation damage.',
    [
      choice(
        'Изолировать секцию',
        'Isolate the damaged section',
        '−1 действие и −1 запчасть, отмена угрозы фидеру.',
        '−1 action and −1 part, prevents the feeder fault.',
        { actions: -1, parts: -1, cancelThreat: true },
      ),
      choice(
        'Подготовить запасную шину',
        'Plan a reserve feed',
        '+2 запчасти, западный фидер под угрозой.',
        '+2 parts, the west feeder is threatened.',
        { parts: 2 },
      ),
    ],
    { kind: 'line', target: 'gen-west' },
  ),
  crisis(
    'final-contact',
    'Последний свет',
    'The Last Light',
    'Спасатели запрашивают координаты и карту рабочих служб. На ТЭЦ падает мощность. Больница, насосная и связь нужны одновременно.',
    'Rescuers request coordinates and a map of working services. The diesel station is losing output. The hospital, pumps and radio must all stay online.',
    [
      choice(
        'Передать полную карту',
        'Send the full map',
        '+1 к нагрузке связи, +7 доверия при питании. Срыв: −3 стабильности, −2 доверия. ТЭЦ теряет 3 мощности на ход.',
        '+1 radio load, +7 trust if powered. Failure: −3 stability, −2 trust. The diesel station loses 3 output this shift.',
        {
          demand: { target: 'radio', delta: 1 },
          requirePowered: 'radio',
          trust: 7,
        },
      ),
      choice(
        'Отправить только координаты',
        'Transmit coordinates only',
        '−2 доверия. ТЭЦ теряет 3 мощности на ход.',
        '−2 trust. The diesel station loses 3 output this shift.',
        { trust: -2 },
      ),
      choice(
        'Удержать выход ТЭЦ',
        'Stabilise diesel output',
        '−2 топлива, отмена потери мощности.',
        '−2 fuel, prevents the output loss.',
        { fuel: -2, cancelThreat: true },
      ),
    ],
    { kind: 'power', target: 'generator', amount: 3 },
  ),
  crisis(
    'roof-beacons',
    'Маяки на крышах',
    'Rooftop Beacons',
    'Спасатели просят отметить подходы к городу. Маяки можно посадить на батареи или подключить к жилому кварталу.',
    'Rescuers need the routes into the city marked. The beacons can run on portable cells or take power from housing.',
    [
      choice(
        'Подключить к жилью',
        'Connect the beacons to housing',
        '+1 к нагрузке жилья, +6 доверия при питании. Срыв: −3 стабильности, −2 доверия.',
        '+1 housing load, +6 trust if powered. Failure: −3 stability, −2 trust.',
        {
          demand: { target: 'housing', delta: 1 },
          requirePowered: 'housing',
          trust: 6,
        },
      ),
      choice(
        'Собрать переносные маяки',
        'Assemble portable beacons',
        '−2 запчасти, +3 доверия.',
        '−2 parts, +3 trust.',
        { parts: -2, trust: 3 },
      ),
    ],
  ),
  crisis(
    'snow-removal',
    'Снег на подступах',
    'Roads Buried in Snow',
    'Снег перекрыл выезд из убежища. Очистить его может техника или добровольцы, если их согреть.',
    'Snow has blocked the shelter exit. Vehicles can clear it, or volunteers can do it if there is somewhere warm to rest.',
    [
      choice(
        'Выслать снегоочиститель',
        'Send a snowplough',
        '−1 топливо, +4 стабильности.',
        '−1 fuel, +4 stability.',
        { fuel: -1, stability: 4 },
      ),
      choice(
        'Собрать добровольцев',
        'Call for volunteers',
        '+4 доверия, если убежище запитано. Срыв: −3 стабильности, −2 доверия.',
        '+4 trust if the shelter is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'shelter', trust: 4 },
      ),
    ],
  ),
  crisis(
    'power-escort',
    'Конвой по тёмной дороге',
    'Convoy in the Dark',
    'Водители конвоя хотят получить сопровождение. Пожарная часть может помочь, если диспетчер выделит ей мощность.',
    'A convoy asks for an escort. The fire station can help if dispatch allocates power to the crew.',
    [
      choice(
        'Запитать пожарную часть',
        'Power the fire station',
        '+4 топлива при питании части. Срыв: −3 стабильности, −2 доверия.',
        '+4 fuel if the fire station is powered. Failure: −3 stability, −2 trust.',
        { requirePowered: 'fire', fuel: 4 },
      ),
      choice(
        'Отправить аварийную машину',
        'Send the emergency truck',
        '−1 действие. Через ход: +3 топлива.',
        '−1 action. In one shift: +3 fuel.',
        { actions: -1, delayed: { in: 1, fuel: 3 } },
      ),
    ],
  ),
  crisis(
    'evacuation',
    'Место в колонне',
    'A Seat in the Convoy',
    'В колонне осталось несколько мест. Их можно отдать жильцам холодных домов или оставить для пациентов.',
    'There are a few convoy seats left. Give them to residents from unheated homes or hold them for hospital patients.',
    [
      choice(
        'Пригласить жильцов',
        'Offer the seats to residents',
        '−1 к нагрузке жилья, +3 доверия.',
        '−1 housing load, +3 trust.',
        { demand: { target: 'housing', delta: -1 }, trust: 3 },
      ),
      choice(
        'Вывезти пациентов',
        'Evacuate patients',
        '−1 к нагрузке больницы, +3 стабильности.',
        '−1 hospital load, +3 stability.',
        { demand: { target: 'hospital', delta: -1 }, stability: 3 },
      ),
    ],
  ),
  crisis(
    'district-split',
    'Разрыв сектора',
    'District Separation',
    'Командная подстанция едва держит напряжение. Если узел выйдет из строя, понадобится резервная шина.',
    'The command substation is barely holding voltage. The reserve bus will be needed if the node fails.',
    [
      choice(
        'Поставить реле защиты',
        'Fit a protective relay',
        '−2 запчасти, отмена отказа подстанции.',
        '−2 parts, prevents the substation outage.',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Выделить запасное топливо',
        'Collect fuel for the reserve',
        '+2 топлива, подстанция под угрозой.',
        '+2 fuel, the substation is threatened.',
        { fuel: 2 },
      ),
    ],
    { kind: 'node', target: 'east' },
  ),
]

export const CRISES: Record<string, Crisis> = Object.fromEntries(
  crises.map((event) => [event.id, event]),
)

function progress(
  id: string,
  ru: string,
  en: string,
  descRu: string,
  descEn: string,
): ProgressItem {
  return { id, title: t(ru, en), description: t(descRu, descEn) }
}

export const UPGRADES: ProgressItem[] = [
  progress(
    'efficiency',
    'Экономичный дизель',
    'Efficient Diesel',
    'ТЭЦ не расходует топливо каждый третий глобальный ход.',
    'The primary generator uses no fuel every third shift.',
  ),
  progress(
    'reserve',
    'Модуль резерва',
    'Reserve Module',
    'Мощность резервного генератора увеличена на 2.',
    'The standby generator supplies 2 additional power.',
  ),
  progress(
    'reinforcement',
    'Двойной контур',
    'Twin Circuit',
    'Основная линия больницы выдерживает ещё 2 единицы мощности.',
    'The main hospital feeder can carry 2 additional power.',
  ),
  progress(
    'fuse',
    'Автоматический предохранитель',
    'Automatic Fuse',
    'Каждые два хода предохранитель защищает одну горячую линию.',
    'Every other shift, the fuse protects one hot feeder.',
  ),
  progress(
    'battery',
    'Дополнительные ячейки',
    'Additional Cells',
    'Ёмкость аккумуляторной увеличена на 3.',
    'The battery bank holds 3 more energy.',
  ),
  progress(
    'recovery',
    'Восстановление по схеме',
    'Rapid Recovery',
    'На ремонт линии достаточно одной запчасти.',
    'Repair a feeder with a single spare part.',
  ),
  progress(
    'fuel',
    'Неприкосновенный запас',
    'Fuel Reserve',
    'При каждой смене сектора получите ещё 3 топлива.',
    'Gain 3 additional fuel at each sector change.',
  ),
  progress(
    'lighting',
    'Аварийное освещение',
    'Emergency Lighting',
    'Жилой квартал требует на единицу меньше энергии.',
    'Housing requires 1 less power.',
  ),
  progress(
    'substation',
    'Изоляция подстанций',
    'Insulated Substations',
    'Погодные угрозы не выводят подстанции из строя.',
    'Weather threats cannot disable substations.',
  ),
  progress(
    'mobile',
    'Мобильная бригада',
    'Mobile Crew',
    'Каждый второй ход бригада получает четыре действия.',
    'The crew has four actions every other shift.',
  ),
  progress(
    'cables',
    'Экранированные кабели',
    'Shielded Cables',
    'Порог отключения горячих линий повышен до 4.',
    'The thermal trip threshold is raised to 4.',
  ),
  progress(
    'dispatch',
    'Умное распределение',
    'Smart Dispatch',
    'При равных приоритетах сеть обслуживает более энергоёмкие объекты первыми.',
    'Higher-demand consumers go first when priorities tie.',
  ),
  progress(
    'warehouse',
    'Складской резерв',
    'Depot Stockpile',
    'Получите 2 запчасти при смене сектора. Работающий склад даёт дополнительное топливо раз в два хода.',
    'Gain 2 parts at each sector change. A powered depot yields extra fuel every other shift.',
  ),
  progress(
    'radar',
    'Погодный радар',
    'Weather Radar',
    'Первая погодная угроза в секторе блокируется автоматически.',
    'Automatically prevent the first weather threat in each sector.',
  ),
  progress(
    'radio',
    'Запасная частота',
    'Backup Frequency',
    'Связь защищена от погодных отказов. Передача большой сводки требует меньше энергии.',
    'The radio resists weather threats. Sending the full report requires less power.',
  ),
  progress(
    'cooling',
    'Модуль охлаждения',
    'Cooling Module',
    'Линии без пиковой нагрузки охлаждаются на две единицы за ход.',
    'Feeders below peak load cool by two units per shift.',
  ),
]

export const UPGRADE_OFFERS = [
  ['efficiency', 'reinforcement', 'recovery', 'fuel', 'lighting'],
  ['battery', 'substation', 'warehouse', 'reserve', 'fuse'],
  ['mobile', 'radio', 'cooling', 'cables', 'dispatch', 'radar'],
]

export const ACHIEVEMENTS: ProgressItem[] = [
  progress(
    'first-light',
    'Первый свет',
    'First Light',
    'Подайте питание хотя бы на один объект.',
    'Restore power to at least one site.',
  ),
  progress(
    'survivor',
    '72 часа',
    '72 Hours',
    'Продержитесь до прибытия спасателей.',
    'Keep the city alive until rescue arrives.',
  ),
  progress(
    'confidence',
    'Без паники',
    'No Panic',
    'Поднимите доверие жителей выше 80.',
    'Raise public trust above 80.',
  ),
  progress(
    'no-sparks',
    'Без единой искры',
    'Not a Single Spark',
    'Завершите главу без аварийных отключений.',
    'Complete a chapter without any faults.',
  ),
  progress(
    'last-reserve',
    'Последний резерв',
    'Last Reserve',
    'Подайте энергию больнице, насосной или станции связи из аккумуляторной.',
    'Power the hospital, pumps or radio from the battery bank.',
  ),
  progress(
    'engineer',
    'Инженер',
    'Engineer',
    'Усильте не менее двух линий.',
    'Reinforce at least two lines.',
  ),
  progress(
    'continuous-radio',
    'Непрерывная связь',
    'Continuous Contact',
    'Держите связь включённой целую главу.',
    'Keep the radio online throughout a chapter.',
  ),
  progress(
    'perfect-shift',
    'Идеальная смена',
    'Perfect Shift',
    'Держите больницу, насосную и связь включёнными все шесть ходов главы.',
    'Keep the hospital, pumps and radio online for all six shifts of a chapter.',
  ),
  progress(
    'medic',
    'Ни одного пропуска',
    'Unbroken Care',
    'Держите больницу включённой целую главу.',
    'Keep the hospital powered throughout a chapter.',
  ),
  progress(
    'waterworks',
    'Под давлением',
    'Under Pressure',
    'Держите насосную включённой хотя бы пять ходов за главу.',
    'Keep the pumps running for at least five shifts in one chapter.',
  ),
  progress(
    'salvage',
    'Находчивость',
    'Resourcefulness',
    'Выполните четыре ремонта за кампанию.',
    'Complete four repairs in one run.',
  ),
  progress(
    'stormproof',
    'Навстречу фронту',
    'Against the Front',
    'Предотвратите два прогнозируемых отказа за главу.',
    'Prevent two forecast failures in one chapter.',
  ),
  progress(
    'full-grid',
    'Полная сеть',
    'Full Grid',
    'Подайте питание всем потребителям сектора за один ход.',
    'Power every consumer in a sector in the same shift.',
  ),
  progress(
    'comeback',
    'Город держится',
    'The City Holds',
    'Восстановите стабильность до 60 после падения ниже 35.',
    'Recover stability to 60 after it fell below 35.',
  ),
  progress(
    'frugal',
    'Топливо на завтра',
    'Fuel for Tomorrow',
    'Завершите главу, потратив не более шести единиц топлива на генерацию.',
    'Complete a chapter spending at most six fuel on generation.',
  ),
]

function seedHash(value: string) {
  let hash = 2166136261
  for (const char of value)
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619)
  return hash >>> 0
}

export function makeChapter(
  index: number,
  seed: string | number,
  mode: Mode,
): Chapter {
  const template = CHAPTERS[index]
  if (!template) throw new RangeError(`Unknown chapter index: ${index}`)
  const chapter = structuredClone(template)
  if (mode === 'campaign') return chapter

  const hash = seedHash(`${seed}:${template.id}`)
  const turns = hash % 4
  const reflected = Boolean(hash & 4)
  const mapPort = (port: number) => ((reflected ? 4 - port : port) + turns) % 4
  const limit = chapter.size - 1
  for (const item of chapter.nodes) {
    if (reflected) item.x = limit - item.x
    for (let turn = 0; turn < turns; turn++) {
      ;[item.x, item.y] = [limit - item.y, item.x]
    }
    if (item.rotation !== undefined) item.rotation = mapPort(item.rotation)
  }
  for (const item of chapter.lines) {
    if (item.aPort !== undefined) item.aPort = mapPort(item.aPort)
    if (item.bPort !== undefined) item.bPort = mapPort(item.bPort)
  }

  chapter.fuel = Math.max(3, chapter.fuel + ((hash >>> 3) % 5) - 2)
  chapter.parts = Math.max(3, chapter.parts + ((hash >>> 5) % 5) - 2)
  chapter.schedule = chapter.schedule.map((options, turn) => {
    const eventIndex = seedHash(`${hash}:${turn}`) % options.length
    return [
      options[eventIndex],
      ...options.filter((_, optionIndex) => eventIndex !== optionIndex),
    ]
  })

  // Only vary branches which are dispensable for the hospital and the final critical route.
  const optionalBranch = chapter.lines.find((item) => item.id === 'bypass')
  if (optionalBranch && !optionalBranch.enabled)
    optionalBranch.enabled = Boolean(hash & 128)
  const westFeeder = chapter.lines.find((item) => item.id === 'gen-west')
  if (westFeeder) westFeeder.capacity += hash & 256 ? 1 : 0
  return chapter
}
