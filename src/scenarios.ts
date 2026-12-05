import { bilingual as t, type Chapter } from './content'

export const SCENARIOS = {
  hospital: {
    title: t('Больница на резерве', 'Hospital on Backup'),
    brief: t('Больница подняла резерв, но прямой кабель от ТЭЦ повреждён. Почините его или подайте питание через жилой квартал.', 'The hospital has called for backup. Its direct feeder is damaged. Repair it or route power through the housing block.'),
  },
  water: {
    title: t('Город без воды', 'City Without Water'),
    brief: t('Целых муфт почти нет. Включите восточный обход или отдайте насосной первую очередь на западном фидере.', 'There are almost no spare couplers. Connect the east bypass or give the pumps first call on the west feeder.'),
  },
  radio: {
    title: t('Ночь без связи', 'Night Without Radio'),
    brief: t('Кабель станции связи разомкнут, а восточный фидер перегрет. Разгрузите его или запитайте станцию от западной подстанции.', 'The radio breaker is open and the east feeder is running hot. Shed some load or feed the station from the west substation.'),
  },
} as const

export type ScenarioId = keyof typeof SCENARIOS
export const scenarioIds = Object.keys(SCENARIOS) as ScenarioId[]
export const isScenario = (value: unknown): value is ScenarioId =>
  typeof value === 'string' && Object.hasOwn(SCENARIOS, value)

export const DEMO = {
  title: t('Демосмена', 'Training Shift'),
  brief: t('Три смены на западной подстанции. Верните свет, удержите фидер и решите, на что уйдут последние детали.', 'Three shifts at the west substation. Restore power, keep the feeder online and decide where the last parts go.'),
}

export function configureOpening(chapter: Chapter, scenario: ScenarioId | 'demo') {
  const node = (id: string) => chapter.nodes.find(item => item.id === id)!
  const line = (id: string) => chapter.lines.find(item => item.id === id)!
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
    chapter.lines.push({id:'hospital-bypass', a:'housing', b:'hospital', capacity:4, enabled:false})
  } else if (scenario === 'water') {
    chapter.parts = 2
    node('generator').active = true
    line('gen-west').enabled = true
    line('gen-west').capacity = 3
    line('west-housing').damaged = false
    node('housing').priority = 3
    chapter.lines.push({id:'water-bypass', a:'east', b:'water', capacity:4, enabled:false})
  } else {
    chapter.fuel = 11
    node('generator').active = true
    line('gen-west').enabled = true
    line('gen-east').capacity = 1
    line('gen-east').heat = 2
    line('east-radio').enabled = false
    chapter.lines.push({id:'radio-bypass', a:'west', b:'radio', capacity:4, enabled:false})
  }
}
