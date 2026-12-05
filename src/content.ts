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
export type RadioMemory = 'pump-kit' | 'relay-team'

export interface Choice extends ResourceEffect {
  remember?: RadioMemory
  label: Text
  delayed?: ResourceEffect & { in: number }
  requirePowered?: string
  demand?: { target: string; delta: number }
  output?: { target: string; delta: number }
  shield?: string
  cancelThreat?: boolean
  suspend?: string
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
    label: t('Лёгкая смена', 'Relief shift'),
    fuel: 3,
    parts: 2,
    stability: 0,
  },
  normal: {
    label: t('Обычная смена', 'Duty shift'),
    fuel: 0,
    parts: 0,
    stability: 0,
  },
  hard: {
    label: t('Тяжёлая смена', 'Red alert'),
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
      'Внешнего питания больше нет. У больницы своя линия от дизельной ТЭЦ. Дежурный ждёт команды на запуск.',
      'The mains are down. The hospital has a direct line from the diesel station. Its operator is waiting for the order to start.',
    ),
    objectives: [
      t(
        'Запустите дизельную ТЭЦ и запитайте больницу.',
        'Start the diesel station and power the hospital.',
      ),
      t(
        'Включите линию от ТЭЦ к западной подстанции. Оттуда можно подать свет в дома.',
        'Connect the diesel station to the west substation. This opens a route towards the housing block.',
      ),
      t(
        'Почините линию от западной подстанции к жилому кварталу.',
        'Repair the line from the west substation to the housing block.',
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
      'Выход подстанции к насосам закрыт. Поверните переключатель на насосной подстанции и проверьте, пошла ли вода.',
      'The pump substation has its outlet to the pumps shut. Rotate its switch and check the pump station in the forecast.',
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
        'Если линия перегревается, усильте её или включите обходную.',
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
      'Пришла гроза. Дежурные сообщат по радио, какому участку грозит авария. Защита действует одну смену.',
      'A second front is approaching from the east. Protect threatened lines and keep backup power ready for a sudden loss of output.',
    ),
    objectives: [
      t(
        'Проверьте по сводке, какому участку нужна защита.',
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
      'Спасатели вышли на связь. К их приезду должны одновременно работать больница, насосная и радиостанция.',
      'Rescuers are on the emergency frequency. In 18 hours the hospital, water and radio must survive a simultaneous peak.',
    ),
    objectives: [
      t(
        'В последнюю смену подайте питание больнице, насосной и станции связи.',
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
  effect: Omit<Choice, 'label' | 'detail'>,
): Choice {
  return { label: t(ru, en), ...effect }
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
    'Вторая операционная',
    'Second operating room',
    '«Диспетчер, у нас ещё один пациент. Свет для второй операционной дадите? Если нет, закажу машину в соседнюю больницу».',
    '“Dispatch, another patient just came in. Can you power a second operating room? Otherwise I’ll arrange a transfer.”',
    [
      choice(
        'Открыть операционную',
        'Open the operating room',
        {
          demand: { target: 'hospital', delta: 1 },
          requirePowered: 'hospital',
          trust: 5,
        },
      ),
      choice(
        'Перевести пациента',
        'Transfer the patient',
        { fuel: -1, trust: 2 },
      ),
    ],
  ),
  crisis(
    'water-truck',
    'Очередь за водой',
    'Queue at the pumps',
    'У насосной люди с канистрами. Водитель водовозки ждёт у ворот. Отправить его по дворам или пообещать воду из крана?',
    'People are queuing with empty cans. The tanker driver is at the gate. Should he make the rounds, or can the pumps take over?',
    [
      choice(
        'Отправить грузовик',
        'Send the truck',
        { fuel: -2, stability: 4 },
      ),
      choice(
        'Пообещать воду из крана',
        'Promise water service',
        { requirePowered: 'water', trust: 4 },
      ),
    ],
  ),
  crisis(
    'relay-manual',
    'Детали для обходной линии',
    'Spare parts for the bypass',
    'Электрик принёс схему старой обходной линии. «Вот чертёж, забирайте. Дадите детали для тестера — через две смены принесу ещё и запасные реле».',
    'A retired electrician unfolds a drawing of the old bypass. “Keep it. Get my tester working and I’ll have some spare relays for you in two shifts.”',
    [
      choice(
        'Поддержать добровольца',
        'Support the volunteer',
        { parts: -1, delayed: { in: 2, parts: 3, trust: 2 } },
      ),
      choice(
        'Принять только схему',
        'Take the drawing',
        { trust: 1 },
      ),
    ],
  ),
  crisis(
    'oxygen',
    'Кислород для палат',
    'Oxygen for the wards',
    'Из больницы звонит дежурная сестра. «Баллон почти пуст. Включать компрессор или пришлёте полный со склада?»',
    'The ward nurse calls. “This cylinder is nearly empty. Can we run the compressor, or can someone bring a full one?”',
    [
      choice(
        'Запустить компрессор',
        'Run the compressor',
        {
          demand: { target: 'hospital', delta: 1 },
          requirePowered: 'hospital',
          delayed: { in: 1, stability: 3 },
        },
      ),
      choice(
        'Доставить баллон',
        'Deliver the cylinder',
        { fuel: -1, stability: 1 },
      ),
    ],
  ),
  crisis(
    'crowd',
    'Свет на проспекте',
    'Lights on the avenue',
    'Старшая по дому вышла на связь. «Могу попросить соседей пока обойтись без лифтов. Только скажите сейчас, люди ждут внизу».',
    'The building superintendent calls. “I can ask everyone to keep the lifts off. I need an answer while they’re still downstairs.”',
    [
      choice(
        'Договориться о лимите',
        'Agree on a limit',
        { demand: { target: 'housing', delta: -1 }, trust: -2 },
      ),
      choice(
        'Вернуть свет полностью',
        'Restore full service',
        { requirePowered: 'housing', trust: 5 },
      ),
    ],
  ),
  crisis(
    'night-shift',
    'Смена в мастерской',
    'Night at the workshop',
    'Техники закончили обход. Если выдать им ремкомплект, они останутся в мастерской и переберут старые реле к следующему дежурству.',
    'The crew is back from its rounds. With a repair kit they can stay at the workshop and rebuild the old relays.',
    [
      choice(
        'Выдать комплект',
        'Issue a repair kit',
        { parts: -2, trust: 2, delayed: { in: 2, parts: 4 } },
      ),
      choice(
        'Отправить людей отдыхать',
        'Send the crew to rest',
        { trust: 3 },
      ),
    ],
  ),
  crisis(
    'cold-storage',
    'Холодильник с лекарствами',
    'The medicine fridge',
    'Кладовщица держит дверцу закрытой. «Пока внутри холодно. Включите холодильник здесь или дайте машину до больницы».',
    'The storekeeper has kept the fridge shut. “It’s still cold in there. Give me power here or a lift to the hospital.”',
    [
      choice(
        'Хранить на складе',
        'Keep it at the depot',
        {
          demand: { target: 'warehouse', delta: 1 },
          requirePowered: 'warehouse',
          trust: 4,
        },
      ),
      choice(
        'Перевезти лекарства',
        'Move the medicine',
        { fuel: -1, stability: 2 },
      ),
    ],
  ),
  crisis(
    'hand-cranks',
    'Ручные насосы',
    'Hand pumps',
    'Сантехник нашёл два ручных насоса. К одному нужна прокладка. Можно починить его к следующей смене или дождаться питания на станции.',
    'A plumber has found two hand pumps. One needs a seal. He can fix it by next shift or wait for the pumping station to come online.',
    [
      choice(
        'Восстановить насосы',
        'Restore the hand pumps',
        { parts: -1, delayed: { in: 1, stability: 4 } },
      ),
      choice(
        'Дождаться питания насосной',
        'Run on remaining water',
        { requirePowered: 'water', trust: 1 },
      ),
    ],
  ),
  crisis(
    'street-lights',
    'Тёмный переход',
    'An unlit crossing',
    'Патруль у школы просит свет на переходе. Фонарь можно подключить к домовой сети, если жильцы выключат часть освещения. У патруля есть и ручные фонари без батареек.',
    'The patrol outside the school needs light at the crossing. The flats could share their lighting circuit, or the patrol could use torches if someone finds batteries.',
    [
      choice(
        'Ввести световой график',
        'Start a lighting rota',
        { demand: { target: 'housing', delta: -1 }, stability: 1, trust: -2 },
      ),
      choice(
        'Раздать фонари',
        'Hand out lanterns',
        { parts: -1, trust: 3 },
      ),
    ],
  ),
  crisis(
    'depot-lock',
    'Закрытый склад',
    'Locked depot',
    'Погрузчик стоит за запертыми воротами. Электрозамок откроется, как только на складе появится свет. Бригада может открыть ворота вручную и выкатить бочки.',
    'The forklift is behind a locked gate. Power at the depot will release the lock. A crew could open it by hand and roll out the fuel drums.',
    [
      choice(
        'Вскрыть вручную',
        'Open by hand',
        { actions: -1, fuel: 2 },
      ),
      choice(
        'Подать питание на склад',
        'Power the depot',
        { requirePowered: 'warehouse', parts: 2 },
      ),
    ],
  ),
  crisis(
    'paper-roster',
    'Журнал заявок',
    'The repair log',
    'Две бригады приехали по одному адресу. В диспетчерской просят сверить бумажные заявки или зачитать по радио общий список.',
    'Two crews have turned up at the same address. Dispatch needs someone to check the slips or read out one repair list over the radio.',
    [
      choice(
        'Сверить заявки',
        'Reconcile requests',
        { actions: -1, stability: 3 },
      ),
      choice(
        'Обновить список по радио',
        'Read the list over radio',
        { requirePowered: 'radio', trust: 3 },
      ),
    ],
  ),
  crisis(
    'leak-inspection',
    'Запах солярки',
    'Smell of diesel',
    'Под баком резервного генератора лужа. Водитель подставил ведро и ждёт ремкомплект. Остаток топлива ещё можно забрать.',
    'There’s a puddle under the standby tank. The driver has put a bucket under it. A patch would save the fuel that’s left.',
    [
      choice(
        'Залатать бак',
        'Patch the tank',
        { parts: -1, delayed: { in: 1, fuel: 3 } },
      ),
      choice(
        'Слить остаток',
        'Siphon the fuel',
        { fuel: 1, trust: -1 },
      ),
    ],
  ),

  crisis(
    'low-pressure',
    'Давление падает',
    'Falling water pressure',
    '«С верхних этажей уже звонят. Могу открыть запасную магистраль, но насосам понадобится больше тока. Или пускаем воду по часам?»',
    '“The top floors are calling. I can open the spare main if you have power for the pumps. Otherwise we’ll have to ration water.”',
    [
      choice(
        'Открыть магистраль',
        'Open the emergency main',
        {
          demand: { target: 'water', delta: 1 },
          requirePowered: 'water',
          stability: 5,
        },
      ),
      choice(
        'Подать воду по графику',
        'Schedule water delivery',
        { demand: { target: 'water', delta: -1 }, trust: -3 },
      ),
    ],
  ),
  crisis(
    'rations',
    'Талоны на воду',
    'Water rations',
    'На складе готовы выдавать воду по талонам. Для учёта нужен терминал. Водители предлагают обойтись без очереди и развезти воду по адресам.',
    'The depot can issue water against ration slips once its terminal is running. The drivers offer to take water door to door instead.',
    [
      choice(
        'Запустить терминалы',
        'Power the terminals',
        { requirePowered: 'warehouse', parts: 2, trust: 4 },
      ),
      choice(
        'Развезти воду всем',
        'Send water to everyone',
        { fuel: -2, trust: 6 },
      ),
    ],
  ),
  crisis(
    'intake',
    'Забитая решётка',
    'Blocked intake',
    'Сетка водозабора забита песком. Дежурный предупреждает, что защита скоро отключит линию насосной.',
    'Sand is clogging the intake screen. The operator says the pump feeder is about to trip.',
    [
      choice(
        'Очистить решётку',
        'Clear the intake screen',
        { actions: -1, cancelThreat: true },
      ),
      choice(
        'Поставить защиту',
        'Fit a bypass relay',
        { parts: -2, cancelThreat: true, trust: 2 },
      ),
      choice(
        'Допустить отключение',
        'Let the feeder trip',
        { parts: 1 },
      ),
    ],
    { kind: 'line', target: 'west-water' },
  ),
  crisis(
    'cold-bus',
    'Автобус у убежища',
    'Bus outside the shelter',
    '«В тамбуре уже сидят на сумках. Есть пустой автобус с печкой. Заправите? Или откроем второй зал?»',
    '“People are sitting on their bags in the entrance. We have an empty bus with a heater. Can you fuel it, or should we open the second hall?”',
    [
      choice(
        'Заправить автобус',
        'Fuel the bus',
        { fuel: -2, stability: 4 },
      ),
      choice(
        'Открыть второй зал',
        'Open the second hall',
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
    'Мутная вода',
    'Cloudy tap water',
    'С насосной принесли банку воды. На дне осадок. Дежурный просит включить фильтры или предупредить жителей по радио, что воду надо кипятить.',
    'The pump operator brings a jar with sediment at the bottom. He asks for power for the filters or a radio warning to boil the water.',
    [
      choice(
        'Включить фильтры',
        'Run the filters',
        {
          demand: { target: 'water', delta: 1 },
          requirePowered: 'water',
          stability: 4,
        },
      ),
      choice(
        'Передать предупреждение',
        'Broadcast an advisory',
        { requirePowered: 'radio', trust: 3 },
      ),
    ],
  ),
  crisis(
    'tankers',
    'Цистерна у шлюза',
    'Tanker at the lock',
    'Водитель у шлюза отдаст солярку за ремкомплект. Рядом ждут люди с вещами. Если заправить их машину, они смогут уехать с колонной.',
    'A tanker driver at the lock offers diesel for a repair kit. Families are waiting nearby. Fuel for their van would let them leave with the convoy.',
    [
      choice(
        'Обменять детали на дизель',
        'Trade parts for diesel',
        { parts: -2, fuel: 4 },
      ),
      choice(
        'Запросить эвакуацию',
        'Request an evacuation',
        { fuel: -1, stability: 4 },
      ),
    ],
  ),
  crisis(
    'canteen',
    'Полевая кухня',
    'Field kitchen',
    '«Суп уже в котлах. Если склад получит свет, поставлю их на плиты. Без света придётся топить соляркой».',
    '“The soup’s in the pots. If you get the depot online, I can use the hotplates. Otherwise I’ll need diesel for the field stove.”',
    [
      choice(
        'Запитать плиты',
        'Power the stoves',
        {
          demand: { target: 'warehouse', delta: 1 },
          requirePowered: 'warehouse',
          trust: 5,
        },
      ),
      choice(
        'Выдать дизель',
        'Issue diesel',
        { fuel: -1, trust: 3 },
      ),
    ],
  ),
  crisis(
    'slow-pump',
    'Малый ход',
    'Low speed',
    'Машинист насосной предлагает снизить обороты до конца дежурства в секторе. Внизу вода останется, а вот до верхних этажей давления не хватит.',
    'The pump operator can run at low speed for the rest of the sector. Downstairs taps will work. The top floors will lose pressure.',
    [
      choice(
        'Включить экономичный режим',
        'Use low-speed mode',
        { demand: { target: 'water', delta: -1 }, trust: -2 },
      ),
      choice(
        'Держать полную подачу',
        'Maintain full flow',
        { requirePowered: 'water', stability: 4 },
      ),
    ],
  ),
  crisis(
    'diesel-water',
    'Вода в баке',
    'Water in the tank',
    'На ТЭЦ после ливня нашли воду в топливе. Без нового отстойника или чистой солярки дизель эту смену полной мощности не даст.',
    'The diesel station found water in the fuel after the downpour. The engine needs a new separator or clean fuel to run at full output this shift.',
    [
      choice(
        'Поставить отстойник',
        'Replace the separator',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Слить нижний слой',
        'Drain the tank',
        { fuel: -2, cancelThreat: true },
      ),
      choice(
        'Работать на остатках',
        'Run on the remainder',
        {},
      ),
    ],
    { kind: 'power', target: 'generator', amount: 2 },
  ),
  crisis(
    'cell-recall',
    'Вздутый аккумулятор',
    'Swollen battery cells',
    'На обходе заметили вздутые ячейки. Техник ждёт детали, чтобы отключить их отдельно. Иначе придётся остановить всю аккумуляторную.',
    'A technician spots swollen cells during her rounds. With spare parts she can isolate them. Otherwise the whole bank has to come offline.',
    [
      choice(
        'Исключить ячейки',
        'Isolate the cells',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Оставить аккумуляторную без новых деталей',
        'Leave the battery bank as is',
        { parts: 1 },
      ),
    ],
    { kind: 'node', target: 'battery' },
  ),
  crisis(
    'reservoir',
    'Цистерна во дворе',
    'Water in the yard',
    'Во дворе нашли цистерну технической воды. В убежище она нужна для уборки и туалетов. Соседи готовы обменять её на солярку.',
    'There’s a tank of non-drinking water in the yard. The shelter needs it for cleaning and toilets. The next block offers diesel for it.',
    [
      choice(
        'Отдать воду убежищу',
        'Send the water to the shelter',
        { stability: 4 },
      ),
      choice(
        'Обменять запас',
        'Trade the reserve',
        { fuel: 2, trust: -3 },
      ),
    ],
  ),
  crisis(
    'salvage',
    'Катер на мели',
    'Boat aground',
    'Ремонтный катер сел на мель. Буксиру нужна заправка. С берега механик дотянется только до запасного крепления на корме.',
    'The repair boat is aground. The tug needs fuel. From the bank the mechanic can just reach a spare bracket on the stern.',
    [
      choice(
        'Отправить буксир',
        'Send a tow vehicle',
        { fuel: -2, delayed: { in: 1, parts: 4 } },
      ),
      choice(
        'Снять крепление с кормы',
        'Take the external bracket',
        { parts: 1 },
      ),
    ],
  ),

  crisis(
    'crosswind',
    'Ветер на восточной линии',
    'Crosswind on the east feeder',
    'Монтажник с восточной линии вышел на связь. «Провод уже достаёт до опоры. Успеем закрепить, если бригада выйдет сейчас».',
    'The east line crew calls in. “The cable’s swinging against the pole. We can secure it if you send the crew now.”',
    [
      choice(
        'Стянуть опоры',
        'Secure the supports',
        { actions: -1, parts: -1, cancelThreat: true },
      ),
      choice(
        'Готовить обход',
        'Prepare a detour',
        { parts: 2 },
      ),
    ],
    { kind: 'line', target: 'gen-east' },
  ),
  crisis(
    'brownout',
    'Перебои на ТЭЦ',
    'Diesel engine misfire',
    'На ТЭЦ дизель работает с перебоями. Машинист может переключить подачу топлива на запасной контур. На нём расход выше.',
    'The diesel engine is misfiring. The operator can switch to the spare fuel loop. It runs through fuel faster.',
    [
      choice(
        'Включить запасной контур',
        'Switch to backup intake',
        { fuel: -2, cancelThreat: true },
      ),
      choice(
        'Сохранить топливо',
        'Conserve fuel',
        { parts: 1 },
      ),
    ],
    { kind: 'power', target: 'generator', amount: 3 },
  ),
  crisis(
    'tower-guy',
    'Растяжка на мачте',
    'Loose mast cable',
    '«Антенну качает. Нужны новые крепления. Если не успеем, сниму усилитель, пока цел».',
    '“The antenna’s swaying. We need new fixings. If they can’t get here, I’ll take down the amplifier while it’s still in one piece.”',
    [
      choice(
        'Закрепить мачту',
        'Secure the mast',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Снять усилитель и сохранить детали',
        'Take down the amplifier and retain the parts',
        { parts: 2 },
      ),
    ],
    { kind: 'node', target: 'radio' },
  ),
  crisis(
    'relay-fire',
    'Дым в щитовой',
    'Smoke in the switch room',
    'Из шкафа западной линии идёт дым. Расчёт может снять нагрузку вручную. Если в пожарной части будет свет, оттуда передадут сводку жителям.',
    'Smoke is coming from the west feeder cabinet. The fire crew can secure it by hand. With power at the station they can also send a bulletin to residents.',
    [
      choice(
        'Вызвать дежурный расчёт',
        'Call the fire crew',
        { actions: -1, cancelThreat: true, requirePowered: 'fire', trust: 3 },
      ),
      choice(
        'Отдать детали инженерам',
        'Issue a replacement breaker',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Отвести бригаду',
        'Withdraw the crew',
        { fuel: 2 },
      ),
    ],
    { kind: 'line', target: 'gen-west' },
  ),
  crisis(
    'surge',
    'Скачки на больничной линии',
    'Surges on the hospital feeder',
    'На больничном вводе дважды сработала защита. Электрик просит новый ограничитель. Если линия отключится, больнице понадобится обход.',
    'Protection has cut in twice on the hospital feeder. The electrician wants a new arrester. If the line goes down, the hospital will need another route.',
    [
      choice(
        'Сменить защиту',
        'Replace the arrester',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Рассчитывать на обход',
        'Use the alternate feed',
        { requirePowered: 'hospital', trust: 4 },
      ),
    ],
    { kind: 'line', target: 'hospital-feed' },
  ),
  crisis(
    'aftershock',
    'Затишье',
    'A break in the storm',
    'Ветер стих. Бригада успеет снять детали с пустого шкафа. На станции связи тем временем ждут сводку для жителей.',
    'The wind has dropped. There’s time to salvage parts from a spare cabinet. At the radio station the announcer is waiting for a bulletin.',
    [
      choice(
        'Разобрать шкаф',
        'Salvage the cabinet',
        { actions: -1, parts: 3 },
      ),
      choice(
        'Передать сводку',
        'Broadcast an update',
        { requirePowered: 'radio', trust: 5 },
      ),
    ],
  ),
  crisis(
    'lightning',
    'Гроза над обходной линией',
    'Lightning on the bypass',
    'Над аккумуляторной гроза. На обходной линии разболталось крепление. Бригада ждёт распоряжения.',
    'A storm is breaking over the battery bank. A bracket on the bypass is loose. The crew is standing by.',
    [
      choice(
        'Укрепить пролёт',
        'Reinforce the span',
        { actions: -1, cancelThreat: true },
      ),
      choice(
        'Разобрать ограничитель',
        'Salvage the arrester',
        { parts: 2 },
      ),
    ],
    { kind: 'line', target: 'bypass' },
  ),
  crisis(
    'wet-diesel',
    'Резервный дизель глохнет',
    'Standby engine trouble',
    'Моторист нашёл воду в топливном контуре. «Дайте чистую солярку на промывку. На том, что есть, полной мощности не обещаю».',
    'The mechanic found water in the standby fuel line. “I need clean diesel to flush it. On this fuel I can’t give you full output.”',
    [
      choice(
        'Продуть контур',
        'Purge the loop',
        { fuel: -1, cancelThreat: true },
      ),
      choice(
        'Оставить всё как есть',
        'Leave the intake alone',
        { parts: 1 },
      ),
    ],
    { kind: 'power', target: 'reserve', amount: 3 },
  ),
  crisis(
    'shelter-roof',
    'Протечка в убежище',
    'Shelter roof leak',
    'Капает прямо над щитом. Завхоз уже отвёл людей в сухой зал. Он может залатать крышу, если найдутся материалы.',
    'Water is dripping onto the switchboard. The caretaker has moved people into the dry hall. He can patch the roof if he gets materials.',
    [
      choice(
        'Закрыть протечку',
        'Patch the leak',
        { parts: -1, cancelThreat: true },
      ),
      choice(
        'Закрыть отсек',
        'Close the room',
        { stability: 2 },
      ),
    ],
    { kind: 'node', target: 'shelter' },
  ),
  crisis(
    'ground-fault',
    'Замыкание у пожарной части',
    'Fault on the fire station line',
    'После дождя на линии пожарной части замкнул датчик. Бригада ещё успевает его отключить.',
    'Rain has shorted a sensor on the fire station feeder. There’s still time for the crew to isolate it.',
    [
      choice(
        'Изолировать датчик',
        'Isolate the sensor',
        { actions: -1, cancelThreat: true },
      ),
      choice(
        'Снять датчик после отказа',
        'Salvage the sensor after the fault',
        { delayed: { in: 1, parts: 2 } },
      ),
    ],
    { kind: 'line', target: 'east-fire' },
  ),
  crisis(
    'tunnel-flood',
    'Вода в кабельном канале',
    'Flooded cable duct',
    'Вода добралась до муфты на кабеле резервного генератора. Нужен запасной уплотнитель. Без него участок придётся отключить.',
    'Water has reached a joint on the standby generator cable. The crew needs a seal or the link will have to come offline.',
    [
      choice(
        'Герметизировать соединение',
        'Seal the connection',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Оставить муфту без уплотнителя',
        'Leave the joint unsealed',
        { stability: 2 },
      ),
    ],
    { kind: 'line', target: 'reserve-west' },
  ),
  crisis(
    'road-ice',
    'Гололёд на виадуке',
    'Ice on the viaduct',
    '«Буксую на подъёме. У пожарных есть песок, вызовите их. Или пришлите тягач с цепями».',
    '“My wheels are spinning on the ramp. The fire station has grit. Call them, or send a tow truck with chains.”',
    [
      choice(
        'Позвать пожарных',
        'Call in the fire crew',
        { requirePowered: 'fire', stability: 4 },
      ),
      choice(
        'Послать второй тягач',
        'Dispatch a second tow truck',
        { fuel: -1, trust: 2 },
      ),
    ],
  ),

  crisis(
    'rescue-window',
    'Пробный вызов',
    'Radio check',
    '«Город, ответьте. Слышим вас с перебоями». Радист предлагает включить усилитель. Короткий ответ можно передать и без него.',
    '“Dispatch, come in. You’re breaking up.” The radio operator asks for the amplifier. A short reply should get through without it.',
    [
      choice(
        'Включить усилитель',
        'Power the amplifier',
        {
          demand: { target: 'radio', delta: 1 },
          requirePowered: 'radio',
          trust: 6,
        },
      ),
      choice(
        'Передать короткий ответ',
        'Send a brief reply',
        { requirePowered: 'radio', trust: 2 },
      ),
    ],
  ),
  crisis(
    'night-freeze',
    'Лёд на водозаборе',
    'Frozen intake',
    'На решётке водозабора намерзает лёд. У насосной есть греющий кабель. Второй вариант — отправить людей с ломами.',
    'Ice is forming on the intake grille. The station has a heating cable. A crew with crowbars could clear it by hand.',
    [
      choice(
        'Подключить греющий кабель',
        'Power the heating cable',
        {
          demand: { target: 'water', delta: 1 },
          requirePowered: 'water',
          stability: 5,
        },
      ),
      choice(
        'Послать бригаду к воротам',
        'Send the crew to the gates',
        { actions: -1, stability: 2 },
      ),
    ],
  ),
  crisis(
    'frequency',
    'Помехи в эфире',
    'Radio interference',
    'Радист слышит в наушниках только гул. Нужен фильтр. Есть переносной передатчик на дизеле, но через него удастся передать лишь короткую сводку.',
    'The radio operator can hear only a hum. He needs a filter. A portable diesel set is available, but it can carry only a short bulletin.',
    [
      choice(
        'Поставить фильтр',
        'Replace the filter',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Питать переносной пост',
        'Power the portable rig',
        { fuel: -1, cancelThreat: true, trust: -2 },
      ),
      choice(
        'Отключить передатчик',
        'Go radio silent',
        { fuel: 2, suspend: 'radio' },
      ),
    ],
    { kind: 'node', target: 'radio' },
  ),
  crisis(
    'last-drum',
    'Бочка у ворот',
    'Last drum of diesel',
    'У ворот стоит последняя бочка солярки. Машинист ТЭЦ пришёл за ней с тележкой. Рядом ждёт водитель эвакуационного автобуса.',
    'The last drum of diesel is by the gate. The station operator has brought a trolley. The evacuation bus driver is waiting beside it.',
    [
      choice(
        'Забрать для сети',
        'Claim the fuel for the grid',
        { fuel: 4, trust: -5 },
      ),
      choice(
        'Отдать машинам',
        'Give the fuel to the evacuation crew',
        { trust: 5, stability: 3 },
      ),
    ],
  ),
  crisis(
    'grid-sag',
    'Запах гари на западе',
    'Scorched insulation',
    'На западной линии пахнет горелой изоляцией. До последней смены есть время заменить повреждённую секцию или собрать детали для обхода.',
    'The west line smells of burnt insulation. There’s time before the last shift to isolate the bad section or gather parts for a bypass.',
    [
      choice(
        'Изолировать секцию',
        'Isolate the damaged section',
        { actions: -1, parts: -1, cancelThreat: true },
      ),
      choice(
        'Подготовить запасную шину',
        'Plan a reserve feed',
        { parts: 2 },
      ),
    ],
    { kind: 'line', target: 'gen-west' },
  ),
  crisis(
    'final-contact',
    'Спасатели на связи',
    'Rescue on the radio',
    '«Подходим к городу. Где принять раненых, где набрать воду?» До встречи три часа. На ТЭЦ падает мощность. Больнице, насосной и станции связи нужен свет в эту смену.',
    '“We’re approaching the city. Where can we take casualties and fill our tanks?” Three hours to arrival. Diesel output is falling. Keep the hospital, pumps and radio powered this shift.',
    [
      choice(
        'Передать полную карту',
        'Send the full map',
        {
          demand: { target: 'radio', delta: 1 },
          requirePowered: 'radio',
          trust: 7,
        },
      ),
      choice(
        'Отправить только координаты',
        'Transmit coordinates only',
        { trust: -2 },
      ),
      choice(
        'Сохранить мощность ТЭЦ',
        'Stabilise diesel output',
        { fuel: -2, cancelThreat: true },
      ),
    ],
    { kind: 'power', target: 'generator', amount: 3 },
  ),
  crisis(
    'roof-beacons',
    'Огни на крышах',
    'Rooftop beacons',
    'Спасатели плохо видят въезд в город. Жильцы готовы поставить на крышах маяки. У электрика есть провод до щитовой и корпуса для переносных фонарей.',
    'The rescue crews can’t see the approach to town. Residents offer to set lights on the roofs. The electrician has cable for a mains feed and cases for portable lamps.',
    [
      choice(
        'Подключить к жилью',
        'Connect the beacons to housing',
        {
          demand: { target: 'housing', delta: 1 },
          requirePowered: 'housing',
          trust: 6,
        },
      ),
      choice(
        'Собрать переносные маяки',
        'Assemble portable beacons',
        { parts: -2, trust: 3 },
      ),
    ],
  ),
  crisis(
    'snow-removal',
    'Занесённый выезд',
    'Snow at the shelter gate',
    'За ночь выезд из убежища занесло снегом. Добровольцы возьмутся за лопаты, если в зале можно будет согреться. На базе есть снегоочиститель.',
    'Snow has blocked the shelter exit overnight. Volunteers will dig if they can warm up in the hall. There’s also a plough at the depot.',
    [
      choice(
        'Выслать снегоочиститель',
        'Send a snowplough',
        { fuel: -1, stability: 4 },
      ),
      choice(
        'Собрать добровольцев',
        'Call for volunteers',
        { requirePowered: 'shelter', trust: 4 },
      ),
    ],
  ),
  crisis(
    'power-escort',
    'Колонна с топливом',
    'Fuel convoy',
    'Водители бензовозов потеряли поворот в темноте. Из пожарной части их могут провести до склада. Если отправить дежурную машину, она вернётся с топливом к следующей смене.',
    'The tanker drivers missed a turn in the dark. The fire crew can guide them to the depot. A dispatch truck could also bring fuel back by next shift.',
    [
      choice(
        'Запитать пожарную часть',
        'Power the fire station',
        { requirePowered: 'fire', fuel: 4 },
      ),
      choice(
        'Отправить аварийную машину',
        'Send the emergency truck',
        { actions: -1, delayed: { in: 1, fuel: 3 } },
      ),
    ],
  ),
  crisis(
    'evacuation',
    'Свободные места',
    'Seats in the convoy',
    '«У нас ещё есть места. Заехать к домам без отопления или сразу к больнице?» Водитель ждёт у развилки.',
    '“We have seats left. Should I stop at the unheated flats or go straight to the hospital?” The driver is waiting at the junction.',
    [
      choice(
        'Пригласить жильцов',
        'Offer the seats to residents',
        { demand: { target: 'housing', delta: -1 }, trust: 3 },
      ),
      choice(
        'Вывезти пациентов',
        'Evacuate patients',
        { demand: { target: 'hospital', delta: -1 }, stability: 3 },
      ),
    ],
  ),
  crisis(
    'district-split',
    'Подстанция штаба',
    'Command substation',
    'На подстанции штаба дрожит стрелка вольтметра. Дежурный ждёт новое реле. На случай отказа можно забрать топливо для резерва.',
    'The voltmeter needle is shaking at the command substation. The operator is waiting for a relay. There’s fuel available for the standby unit if the substation trips.',
    [
      choice(
        'Поставить реле защиты',
        'Fit a protective relay',
        { parts: -2, cancelThreat: true },
      ),
      choice(
        'Выделить запасное топливо',
        'Collect fuel for the reserve',
        { fuel: 2 },
      ),
    ],
    { kind: 'node', target: 'east' },
  ),
]

const linkedCrises = [
  crisis('pump-kit', 'Вера · Запасная муфта', 'Vera · A spare coupling',
    '«Диспетчер, Вера с насосной. На второй насос нужна муфта. Если отложите одну сегодня, к 24-му часу мы её поставим».',
    '“Dispatch, Vera at the pumps. Our second pump needs a coupling. Set one aside now and we can fit it by hour 24.”', [
      choice('Отложить муфту для Веры', 'Set a coupling aside for Vera', {parts:-1, trust:3, remember:'pump-kit'}),
      choice('Оставить детали бригаде диспетчерской', 'Keep the parts with the dispatch crew', {fuel:1}),
    ]),
  crisis('pump-ready', 'Вера · Второй насос готов', 'Vera · Second pump ready',
    '«Муфту поставили. Включите насосную, и мы заполним резервуар к вечеру».',
    '“Coupling’s in. Power the pumping station and we’ll fill the reservoir by evening.”', [
      choice('Запустить второй насос', 'Start the second pump', {requirePowered:'water', demand:{target:'water', delta:1}, stability:7, trust:4}),
      choice('Держать второй насос в резерве', 'Keep the second pump on standby', {stability:2}),
    ]),
  crisis('pump-wait', 'Вера · Один насос на весь район', 'Vera · One pump for the district',
    '«Муфты так и нет. Второй насос не запустить. Можем купить воду у дорожников, если дадите топливо».',
    '“Still no coupling. The second pump is out. The road crew can spare some water if we send fuel.”', [
      choice('Отправить топливо за водой', 'Trade fuel for water', {fuel:-1, stability:5, trust:3}),
      choice('Оставить район на одном насосе', 'Keep the district on one pump', {stability:1}),
    ]),
  crisis('relay-team', 'Антон · Дежурство у передатчика', 'Anton · A crew for the transmitter',
    '«Антон, станция связи. Мачту раскачивает. Выделите человека на ночное дежурство, и в следующий фронт я не останусь один».',
    '“Anton at the radio station. The mast’s swaying. Send someone for the night shift and I’ll have help when the next front hits.”', [
      choice('Выделить человека на дежурство', 'Assign a relief operator', {actions:-1, trust:3, remember:'relay-team'}),
      choice('Оставить бригаду на линии', 'Keep the crew on cable duty', {parts:1}),
    ]),
  crisis('relay-ready', 'Антон · Два человека на мачте', 'Anton · Two hands on the mast',
    '«Напарник уже здесь. Пока я веду эфир, он закрепит растяжку. Можем остаться на частоте».',
    '“My relief’s here. He can secure the guy wire while I keep transmitting. We can stay on frequency.”', [
      choice('Удерживать связь', 'Stay on the air', {cancelThreat:true, requirePowered:'radio', trust:4}),
      choice('Снять передатчик с эфира на смену', 'Take the transmitter off air for the shift', {cancelThreat:true, suspend:'radio', fuel:1}),
    ], {kind:'node', target:'radio'}),
  crisis('relay-alone', 'Антон · Растяжка сорвана', 'Anton · Guy wire down',
    '«Я у пульта один. Если пришлёте бригаду и крепёж, удержим мачту. Иначе придётся гасить передатчик».',
    '“I’m alone at the desk. Send a crew and some hardware and we can save the mast. Otherwise I’ll have to shut down.”', [
      choice('Отправить бригаду с крепежом', 'Send a crew with hardware', {actions:-1, parts:-1, cancelThreat:true}),
      choice('Отключить передатчик на смену', 'Shut down the transmitter for the shift', {cancelThreat:true, suspend:'radio', fuel:1}),
    ], {kind:'node', target:'radio'}),
]

const demoCrises = [
  crisis('demo-start', 'Пуск ТЭЦ', 'Station startup',
    '«ТЭЦ готова. Дайте пуск и замкните западный фидер. Больница на прямом кабеле, насосная и дома за подстанцией».',
    '“Station ready. Start the diesel and close the west feeder. The hospital has a direct cable. The pumps and housing are beyond the substation.”', [
      choice('Принять доклад', 'Acknowledge the report', {}),
    ]),
  crisis('demo-heat', 'Горячий западный фидер', 'West feeder running hot',
    '«Насосная и дома вместе выбирают весь лимит. При третьей отметке защита выбьет фидер. Снимите часть нагрузки или придержите линию до конца смены. После девятого часа ждём обледенения мачты. На её крепёж нужны две детали».',
    '“The pumps and housing fill the feeder. At heat level three the breaker will trip. Shed some load or protect the cable for this shift. Ice is due on the mast after hour nine. We’ll need two spare parts to brace it.”', [
      choice('На смену снять нагрузку с домов', 'Take housing off the feeder for this shift', {suspend:'housing'}),
      choice('Оставить дома в очереди на питание', 'Keep housing in the supply queue', {}),
    ]),
  crisis('demo-pumps', 'Муфта или крепёж', 'Coupling or mast brace',
    '«Течёт ввод насосной. Две детали уйдут на муфту. Если поберечь их для мачты, насосы придётся отключить до следующего дежурства».',
    '“The pump inlet is leaking. The coupling needs two parts. Save those parts for the mast and the pumps will be out until the next crew arrives.”', [
      choice('Поставить муфту на ввод насосной', 'Fit the pump coupling now', {parts:-2, cancelThreat:true, requirePowered:'water', trust:4}),
      choice('Оставить крепёж для мачты', 'Save the hardware for the mast', {cancelThreat:true, suspend:'water'}),
    ], {kind:'node', target:'water'}),
]

export const STORY_CRISIS_IDS = [...linkedCrises, ...demoCrises].map(event => event.id)

export const CRISES: Record<string, Crisis> = Object.fromEntries(
  [...crises, ...linkedCrises, ...demoCrises].map((event) => [event.id, event]),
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
    'В первую и четвёртую смены каждого сектора ТЭЦ работает без расхода топлива.',
    'The diesel station burns no fuel on the first and fourth shifts of each sector.',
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
    'Для срочного ремонта любого оборудования хватит одной запчасти.',
    'Immediate repairs to any equipment cost one part.',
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
    'В первую, третью и пятую смены сектора у бригады есть дополнительное действие.',
    'The crew gets an extra action on the first, third and fifth shifts in each sector.',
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
    'При равном приоритете первыми получат ток те, кому нужно больше мощности.',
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
    'Защищает станцию связи от погодных отказов. Для усилителя и полной сводки хватит обычной мощности. Приказ отключить передатчик действует и с этим улучшением.',
    'Protects the station from weather damage. Its amplifier and full report need no extra power. A shutdown order still takes the transmitter offline.',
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
    'Завершите сектор без аварийных отключений.',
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
    'Дважды усильте линии за одну операцию.',
    'Perform two cable reinforcements in one run.',
  ),
  progress(
    'continuous-radio',
    'Непрерывная связь',
    'Continuous Contact',
    'Держите связь включённой все шесть смен сектора.',
    'Keep the radio online throughout a chapter.',
  ),
  progress(
    'perfect-shift',
    'Идеальная смена',
    'Perfect Shift',
    'Держите больницу, насосную и связь включёнными во все шесть смен сектора.',
    'Keep the hospital, pumps and radio online for all six shifts of a chapter.',
  ),
  progress(
    'medic',
    'Ни одного пропуска',
    'Unbroken Care',
    'Держите больницу включённой все шесть смен сектора.',
    'Keep the hospital powered throughout a chapter.',
  ),
  progress(
    'waterworks',
    'Под давлением',
    'Under Pressure',
    'Подайте ток на насосную хотя бы в пяти сменах одного сектора.',
    'Keep the pumps running for at least five shifts in one chapter.',
  ),
  progress(
    'salvage',
    'Находчивость',
    'Resourcefulness',
    'Выполните четыре ремонта за операцию.',
    'Complete four repairs in one run.',
  ),
  progress(
    'stormproof',
    'Навстречу фронту',
    'Against the Front',
    'Предотвратите два прогнозируемых отказа за сектор.',
    'Prevent two forecast failures in one chapter.',
  ),
  progress(
    'full-grid',
    'Полная сеть',
    'Full Grid',
    'Подайте ток всем службам сектора в одну смену.',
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
    'Завершите сектор, потратив не более шести единиц топлива на генерацию.',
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
