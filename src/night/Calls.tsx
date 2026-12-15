import { useMemo, useState } from 'react'
import { newGame, predict, type Difficulty } from '../engine'
import { SCENARIOS, scenarioIds, type ScenarioId } from '../scenarios'
import { dispatchAudio } from '../ui/audio'
import { plans } from './puzzles'
import { begin, blank } from './state'
import { Scene } from './Scene'
import './night.css'
export const stations = {
  hospital: ['Лида · приёмное', 'Lida · admissions'],
  water: ['Семён · машинист', 'Semyon · pump operator'],
  radio: ['Вера · радист', 'Vera · radio operator'],
}
export default function Calls({
  lang,
  difficulty,
  id,
  select,
}: {
  lang: 'ru' | 'en'
  difficulty: Difficulty
  id: ScenarioId
  select: (id: ScenarioId) => void
}) {
  const ru = lang === 'ru',
    state = useMemo(
      () => newGame({ mode: 'campaign', seed: 72, difficulty, scenario: id }),
      [difficulty, id],
    )
  const [view, set] = useState('calls'),
    [stage, update] = useState(blank)
  const labels = Object.fromEntries(
    scenarioIds.map((x) => [x, SCENARIOS[x].title[lang]]),
  )
  function choose(key: string) {
    if (key === 'chat') set('city')
    else if (key === 'lamp') update({ ...stage, lamp: !stage.lamp })
    else if (key === 'drawer') update({ ...stage, drawer: !stage.drawer })
    else if (key === 'note') set('city')
    else {
      const k = key === 'radioSet' ? 'radio' : (key as ScenarioId)
      select(k)
      dispatchAudio.play(
        k === 'radio' ? 'radio' : k === 'water' ? 'switch' : 'warning',
      )
    }
  }
  return (
    <div className="n-calls">
      <div className="n-preview">
        <Scene
          state={state}
          stage={stage}
          puzzle={plans[id][0]}
          forecast={predict({ ...state, night: begin() })}
          site={id}
          lang={lang}
          view={view}
          quality={1}
          motion={document.documentElement.classList.contains('reduce-motion')}
          labels={
            view === 'city'
              ? labels
              : {
                  ...labels,
                  chat: ru ? 'Карта' : 'Map',
                  radioSet: 'FM',
                  drawer: ru ? 'Ящик' : 'Drawer',
                  note: 'B–72',
                }
          }
          choose={choose}
        />
        <button
          className="outline"
          type="button"
          onClick={() => set(view === 'calls' ? 'city' : 'calls')}
        >
          {view === 'calls'
            ? ru
              ? 'Осмотреть город'
              : 'Survey city'
            : ru
              ? 'К столу'
              : 'Desk'}
        </button>
      </div>
      <div className="n-receiver">
        <small>
          ● B–72 &nbsp; / &nbsp; {ru ? 'АВАРИЙНЫЙ КАНАЛ' : 'EMERGENCY CHANNEL'}
        </small>
        {scenarioIds.map((x, i) => (
          <button
            type="button"
            key={x}
            aria-pressed={x === id}
            data-testid={'call-' + x}
            onClick={() => choose(x)}
          >
            <b>0{i + 1}</b> {labels[x]}
          </button>
        ))}
        <strong>{stations[id][+!ru]}</strong>
        <p>{plans[id][0].call[lang]}</p>
        <p>{SCENARIOS[id].brief[lang]}</p>
        <small>
          {ru ? 'Топливо' : 'Fuel'} {state.fuel} · {ru ? 'Детали' : 'Parts'}{' '}
          {state.parts} · {ru ? 'Действия' : 'Actions'} {state.actions}
        </small>
        <p>
          {ru
            ? '72 ч · 4 сектора. В каждом запитайте цель на 5 смен из 6. Удержите стабильность выше нуля и не оставляйте больницу без света на 9 ч. В финале нужны больница, вода и связь.'
            : '72 h · 4 sectors. Supply each target for 5 of 6 shifts. Keep stability above zero and hospital outages below 9 h. Finish with hospital, water and radio online.'}
        </p>
      </div>
    </div>
  )
}
