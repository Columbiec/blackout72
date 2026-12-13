import { useState } from 'react'
import { art, local, type MissionId } from '../missions/core'
import type { Language } from '../ui/strings'
import { campaigns } from './data'
import { closed, night, severe, type Expedition } from './expedition'

export function FieldMap({
  id,
  lang,
  run,
  selected,
  select,
}: {
  id: MissionId
  lang: Language
  run: Expedition
  selected: number
  select: (place: number) => void
}) {
  const data = campaigns[id]
  const [zoom, setZoom] = useState(1)

  return (
    <section className="mission-panel campaign-map">
      <div className="mission-panel-heading">
        <h2>{local(lang, ['Полевой план', 'Field map'])}</h2>
        <div className="mission-buttons">
          <button
            className="outline"
            aria-label={local(lang, ['Уменьшить карту', 'Zoom out'])}
            disabled={zoom === 1}
            onClick={() => setZoom(1)}
          >
            −
          </button>
          <button
            className="outline"
            aria-label={local(lang, ['Увеличить карту', 'Zoom in'])}
            disabled={zoom === 1.65}
            onClick={() => setZoom(1.65)}
          >
            +
          </button>
        </div>
      </div>
      <div
        className="campaign-map-scroll"
        role="region"
        tabIndex={0}
        aria-label={local(lang, ['Прокрутка карты', 'Scroll map'])}
      >
        <div
          className={`campaign-map-sheet ${night(run) ? 'night' : ''} ${severe(run) ? 'severe' : ''}`}
          style={{
            width: `${zoom * 100}%`,
            backgroundImage: `linear-gradient(#11191892,#111918d9), url(${art(id)})`,
          }}
        >
          <svg
            className="campaign-map-roads"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {data.roads.map(([a, b, , risk]) => {
              const [x1, y1] = data.places[a].point
              const [x2, y2] = data.places[b].point
              const known = run.known.includes(a) && run.known.includes(b)
              if (!known) return null
              return (
                <line
                  key={`${a}-${b}`}
                  x1={x1}
                  x2={x2}
                  y1={y1}
                  y2={y2}
                  className={
                    closed(run, risk) ? 'blocked' : risk ? 'hazard' : ''
                  }
                />
              )
            })}
          </svg>
          {data.places.map((place, i) => {
            const known = run.known.includes(i)
            const label = local(
              lang,
              known ? place.title : ['Неизвестный сектор', 'Unknown sector'],
            )
            const here = run.place === i
            return (
              <button
                key={i}
                data-testid={`field-place-${i}`}
                className={`campaign-map-point ${here ? 'here' : run.visited.includes(i) ? 'visited' : known ? '' : 'fog'}`}
                aria-label={label}
                aria-pressed={i === selected}
                aria-current={here ? 'location' : undefined}
                disabled={!known}
                style={{
                  left: `${place.point[0]}%`,
                  top: `${place.point[1]}%`,
                }}
                onClick={() => select(i)}
              >
                <b aria-hidden="true">
                  {here
                    ? '●'
                    : known
                      ? i === 1 && !severe(run)
                        ? '◆'
                        : run.visited.includes(i)
                          ? '✓'
                          : '○'
                      : '?'}
                </b>
                <span>{known ? label : local(lang, ['Не разведано', 'Unscouted'])}</span>
              </button>
            )
          })}
        </div>
      </div>
      <p className="campaign-legend quiet">
        {local(lang, [
          '● Вы здесь · ◆ Срочная цель · ✓ Осмотрено · Пунктир — риск или перекрытие',
          '● You are here · ◆ Urgent objective · ✓ Visited · Dashed lines mark risk or closure',
        ])}
      </p>
    </section>
  )
}
