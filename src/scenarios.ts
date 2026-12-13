import { bilingual as t, type Chapter } from './content'

export const SCENARIOS = {
  hospital: {
    title: t('Больница на резерве', 'Hospital on Backup'),
    brief: t(
      'Больница подняла резерв, но прямой кабель от ТЭЦ повреждён. Почините его или подайте питание через жилой квартал.',
      'The hospital has called for backup. Its direct feeder is damaged. Repair it or route power through the housing block.',
    ),
  },
  water: {
    title: t('Город без воды', 'City Without Water'),
    brief: t(
      'Целых муфт почти нет. Включите восточный обход или отдайте насосной первую очередь на западном фидере.',
      'There are almost no spare couplers. Connect the east bypass or give the pumps first call on the west feeder.',
    ),
  },
  radio: {
    title: t('Ночь без связи', 'Night Without Radio'),
    brief: t(
      'Кабель станции связи разомкнут, а восточный фидер перегрет. Разгрузите его или запитайте станцию от западной подстанции.',
      'The radio breaker is open and the east feeder is running hot. Shed some load or feed the station from the west substation.',
    ),
  },
} as const

export type ScenarioId = keyof typeof SCENARIOS
export const scenarioIds = Object.keys(SCENARIOS) as ScenarioId[]
export const isScenario = (value: unknown): value is ScenarioId =>
  typeof value === 'string' && Object.hasOwn(SCENARIOS, value)

export const DEMO = {
  title: t('Демосмена', 'Training Shift'),
  brief: t(
    'Три смены на западной подстанции. Верните свет, удержите фидер и решите, на что уйдут последние детали.',
    'Three shifts at the west substation. Restore power, keep the feeder online and decide where the last parts go.',
  ),
}

export function configureOpening(
  chapter: Chapter,
  scenario: ScenarioId | 'demo',
) {
  const node = (id: string) => chapter.nodes.find((item) => item.id === id)!
  const line = (id: string) => chapter.lines.find((item) => item.id === id)!
  if (scenario === 'demo') {
    chapter.fuel = 9
    chapter.parts = 2
    chapter.schedule = [['demo-start'], ['demo-heat'], ['demo-pumps']]
    line('gen-west').heat = 1
    line('west-housing').damaged = false
    line('west-warehouse').enabled = false
  } else if (scenario === 'hospital') {
    chapter.fuel = 13
    chapter.parts = 3
    node('generator').active = true
    node('reserve').active = true
    line('hospital-feed').damaged = true
    chapter.lines.push({
      id: 'hospital-bypass',
      a: 'housing',
      b: 'hospital',
      capacity: 4,
      enabled: false,
    })
  } else if (scenario === 'water') {
    chapter.parts = 2
    node('generator').active = true
    line('gen-west').enabled = true
    line('gen-west').capacity = 3
    line('west-housing').damaged = false
    node('housing').priority = 3
    chapter.lines.push({
      id: 'water-bypass',
      a: 'east',
      b: 'water',
      capacity: 4,
      enabled: false,
    })
  } else {
    chapter.fuel = 11
    node('generator').active = true
    line('gen-west').enabled = true
    line('gen-east').capacity = 1
    line('gen-east').heat = 2
    line('east-radio').enabled = false
    chapter.lines.push({
      id: 'radio-bypass',
      a: 'west',
      b: 'radio',
      capacity: 4,
      enabled: false,
    })
  }
}

type Objective = {
  site: 'hospital' | 'water' | 'radio'
  title: ReturnType<typeof t>
  brief: ReturnType<typeof t>
  reward: 'fuel' | 'parts'
}

const objective = (
  site: Objective['site'],
  reward: Objective['reward'],
  title: ReturnType<typeof t>,
  brief: ReturnType<typeof t>,
): Objective => ({ site, title, brief, reward })

export const SCENARIO_STORIES: Record<ScenarioId, readonly Objective[]> = {
  hospital: [
    objective(
      'hospital',
      'parts',
      SCENARIOS.hospital.title,
      SCENARIOS.hospital.brief,
    ),
    objective(
      'hospital',
      'parts',
      t('Отделение принимает людей', 'The ward takes patients'),
      t(
        'От приёмного корпуса пришла сводка. Пациентов временно переносят ближе к розеткам аварийной линии.',
        'The admissions ward has called in. Staff are moving patients nearer the emergency outlets.',
      ),
    ),
    objective(
      'water',
      'fuel',
      t('Вода для процедурной', 'Water for the treatment room'),
      t(
        'Воды из привозного бака мало. Насосную просят держать до смены, чтобы в больнице снова заработала стерилизация.',
        'The tanker supply is running low. Keep the pumps on through the shift so the hospital can resume sterilising equipment.',
      ),
    ),
    objective(
      'hospital',
      'parts',
      t('Передача пациентов', 'Patient handover'),
      t(
        'У ворот ждёт медицинский транспорт. Врачи передают пациентов по одному, пока держится питание.',
        'Medical transport is waiting at the gate. The doctors can hand patients over one by one while the power holds.',
      ),
    ),
  ],
  water: [
    objective('water', 'fuel', SCENARIOS.water.title, SCENARIOS.water.brief),
    objective(
      'water',
      'fuel',
      t('Давление в кольце', 'Pressure on the ring'),
      t(
        'Завоз воды задерживается. Если насосная отработает большую часть сектора, район получит воду из магистрали.',
        'The water delivery has been delayed. Running the pumps for most of the sector lets the district draw from the main.',
      ),
    ),
    objective(
      'hospital',
      'parts',
      t('Резерв для приёмного', 'Backup for admissions'),
      t(
        'Приёмное отделение забирает первую цистерну. Дежурным больницы нужно питание, пока груз с водой в пути.',
        'Admissions claims the first tanker. The hospital staff need power while the water is in transit.',
      ),
    ),
    objective(
      'water',
      'fuel',
      t('Открытие магистрали', 'The main opens'),
      t(
        'Давление на востоке выровнялось. Теперь насосная должна выдержать переключение на городское кольцо.',
        'Pressure in the east has equalised. The pumps must now hold through the switch to the city ring.',
      ),
    ),
  ],
  radio: [
    objective('radio', 'parts', SCENARIOS.radio.title, SCENARIOS.radio.brief),
    objective(
      'radio',
      'fuel',
      t('Частота для бригад', 'A channel for the crews'),
      t(
        'Два экипажа отвечают с помехами. Если ретранслятор продержится, диспетчер сведёт их в одну сеть.',
        'Two crews are answering through interference. If the relay holds, dispatch can move both to one channel.',
      ),
    ),
    objective(
      'water',
      'parts',
      t('Ответ из насосной', 'A reply from the pumps'),
      t(
        'Связь появилась, но насосная пока выходит на вызов только с ручной рации. Ей нужно питание для передачи показаний.',
        'The link is back, but the pumps can only answer on a handheld. They need power to send readings.',
      ),
    ),
    objective(
      'radio',
      'parts',
      t('Ответ штаба', 'The command reply'),
      t(
        'Внешний штаб ждёт подтверждения маршрута. Ретранслятор должен отработать большую часть сектора и встретить спасателей в эфире.',
        'Regional command is waiting for route confirmation. The relay has to hold through most of the sector and be on air when relief arrives.',
      ),
    ),
  ],
}

export const scenarioQuota = 5

export function scenarioReward(
  previous: ScenarioId,
  milestones: number,
  chapter: number,
) {
  const objective = SCENARIO_STORIES[previous][chapter - 1]
  return objective && milestones & (1 << (chapter - 1))
    ? objective.reward
    : undefined
}

export function scenarioOutcome(id: ScenarioId, milestones: number) {
  const score = SCENARIO_STORIES[id].filter(
    (_, chapter) => milestones & (1 << chapter),
  ).length
  if (score < 3) return t('Аварийная передача', 'Emergency handover')
  return {
    hospital: t('Смена передана медикам', 'Handover to the medical teams'),
    water: t('Вода вернулась в район', 'Water returned to the district'),
    radio: t('Штаб вышел на связь', 'Command made contact'),
  }[id]
}
