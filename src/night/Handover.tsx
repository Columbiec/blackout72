import type { State } from '../engine'
import { SCENARIO_STORIES, isScenario } from '../scenarios'
import { Portrait } from './Portrait'
import type { Language } from '../ui/strings'

export function Handover({ state, lang }: { state: State; lang: Language }) {
  if (!state.night || !isScenario(state.scenario)) return null
  const { chapter, scenario, night } = state,
    objective = SCENARIO_STORIES[scenario][chapter]
  const ru = lang === 'ru',
    tr = (a: string, b: string) => (ru ? a : b)
  const won = state.status === 'won',
    lost = state.status === 'lost'
  const count = state.sectorStats[objective.site],
    achieved = !!((state.scenarioMilestones ?? 0) & (1 << chapter))
  const final = {
    hospital: tr(
      'Лида · Последние носилки в машине. В лифте оставили записку для техников. Спасибо за свет.',
      'Lida · Last stretcher aboard. We left a note for the technicians in the lift. Thanks for the light.',
    ),
    water: tr(
      'Семён · В верхних квартирах есть вода. Внизу ребята уже моют пустые цистерны.',
      'Semyon · The top floors have water. Down here the crew are rinsing out the tankers.',
    ),
    radio: tr(
      'Вера · Штаб принял координаты. Вижу фары на мосту. Теперь можно снять наушники.',
      'Vera · Command has the coordinates. I see headlights on the bridge. I can take off the headset now.',
    ),
  }
  return (
    <div className="n-dispatch">
      <Portrait who={won ? objective.site : 'crew'} />
      <b>
        {objective.title[lang]} · {count}/6
      </b>
      <p>
        {night.history
          .slice(chapter * 6)
          .map((row) => (row.includes(objective.site) ? '●' : '○'))
          .join(' ')}{' '}
        · {tr('нужно 5 смен', '5 shifts needed')}
      </p>
      <p>
        {lost
          ? tr(
              'Глеб · Записал, на какой смене потеряли сеть. Начнём сектор заново?',
              'Gleb · Logged the shift we lost the grid. Try the sector again?',
            )
          : won
            ? final[scenario]
            : achieved
              ? objective.reward === 'parts'
                ? tr(
                    'Глеб · Заявка закрыта. В следующем секторе у нас будет лишняя деталь.',
                    'Gleb · Request filled. One extra part for the next sector.',
                  )
                : tr(
                    'Глеб · Заявка закрыта. В следующий сектор везём две дополнительные канистры.',
                    'Gleb · Request filled. Two extra fuel cans for the next sector.',
                  )
              : tr(
                  'Глеб · Норму не удержали. Продолжим без дополнительного запаса.',
                  'Gleb · We missed quota. No extra supplies next sector.',
                )}
      </p>
    </div>
  )
}
