import { Portrait } from './Portrait'
import { useState, type ReactNode } from 'react'
import type { State } from '../engine'
import { SCENARIO_STORIES, type ScenarioId } from '../scenarios'
import { dispatchAudio } from '../ui/audio'
import { stations } from './Calls'
import { plans } from './puzzles'
import { hasSpare, type Act } from './state'

export function Photo({ site, ru }: { site: ScenarioId; ru: boolean }) {
  const [zoom, set] = useState(false)
  return (
    <details>
      <summary>▧ {ru ? 'Снимок бригады' : 'Crew photo'}</summary>
      <button
        className="n-photo"
        aria-pressed={zoom}
        onClick={() => set(!zoom)}
      >
        <img
          alt={
            ru ? 'Увеличить снимок рабочего места' : 'Zoom in on the workbench'
          }
          src={'./media/night/' + site + '.jpg'}
          style={{
            transform: zoom ? 'scale(2.65)' : 'none',
            transformOrigin: '12% 65%',
          }}
        />
      </button>
      <p>
        {zoom
          ? ru
            ? 'Под запиской видна ручка. Выдвиньте ящик.'
            : 'There is a handle below the note. Pull the drawer.'
          : ru
            ? 'Нажмите на фото, чтобы рассмотреть стол.'
            : 'Tap the photo to inspect the bench.'}
      </p>
    </details>
  )
}
export function Messages({
  state,
  lang,
  channel,
  setChannel,
  act,
  target,
  clue,
  site,
}: {
  state: State
  lang: 'ru' | 'en'
  channel: string
  setChannel: (x: string) => void
  act: (a: Act) => void
  target: () => void
  clue: ReactNode
  site: ScenarioId
}) {
  const ru = lang === 'ru',
    tr = (a: string, b: string) => (ru ? a : b)
  const n = state.night!,
    id = state.scenario as ScenarioId,
    s = n.stages[state.chapter],
    o = SCENARIO_STORIES[id][state.chapter]
  const [zoom, set] = useState(false)
  const online = n.history.at(-1)?.includes('radio'),
    group = channel === 'crew'
  const reply = (a: number) =>
    a === 1
      ? tr('Первым подключу ваш объект.', 'Your site gets first call.')
      : tr('Сначала жилой квартал.', 'Housing comes first.')
  const thanks = {
    hospital: tr(
      'Лифт пошёл. Саша уже внизу, с отцом.',
      'Lift moving. Sasha is downstairs with his father.',
    ),
    radio: tr(
      'Слышу второй экипаж. Оба на месте.',
      'I hear the second crew. Both accounted for.',
    ),
    water: tr(
      'Вода дошла до верхнего этажа. Можно убирать вёдра.',
      'Water reached the top floor. Put the buckets away.',
    ),
  }
  const outage = {
    hospital: tr(
      'Опять несём по лестнице. Сколько ещё?',
      'Back to the stairs. How much longer?',
    ),
    radio: tr(
      'Мачта молчит. Пишу по полевому кабелю.',
      'Mast silent. Using the field wire.',
    ),
    water: tr(
      'Стрелка упала. Ведём людей к цистерне.',
      'Needle down. Sending people to the tanker.',
    ),
  }
  return (
    <>
      <small>
        ● B–72 /{' '}
        {online ? tr('ЭФИР', 'ON AIR') : tr('ПОЛЕВОЙ КАБЕЛЬ', 'FIELD WIRE')}
      </small>
      <div className="n-row">
        {['site', 'crew', 'log'].map((key, i) => (
          <button
            className="n-button"
            key={key}
            aria-pressed={channel === key}
            onClick={() => {
              setChannel(key)
              act(i === 0 ? 'read' : 'seen')
            }}
          >
            {
              [
                tr('Вызов', 'Call'),
                tr('Бригада', 'Crew'),
                tr('Архив', 'History'),
              ][i]
            }
          </button>
        ))}
      </div>
      <strong>
        ⌖ {o.title[lang]} {s.done ? '✓' : '◉'}
      </strong>
      {channel === 'site' ? (
        <>
          <div className="n-dispatch">
            <Portrait who={site} />
            <b>{stations[site][+!ru]}</b>
            <small> ! H{state.chapter * 18}</small>
            <p>{plans[id][state.chapter].call[lang]}</p>
            {state.chapter > 0 && (
              <p>
                {hasSpare(state, site)
                  ? tr(
                      'Спасибо, в прошлый раз продержались. Передали вам запасной крепёж.',
                      'Thanks for keeping us online. We sent a spare pin.',
                    )
                  : tr(
                      'Запасов у нас больше нет. Проверьте мастерскую.',
                      'Nothing left here. Check the workshop.',
                    )}
              </p>
            )}
            {s.reply > 0 && <p>↳ {reply(s.reply)}</p>}
            {s.done && (
              <p>
                ✓{' '}
                {tr(
                  'Механизм проверен. Жду подтверждения питания.',
                  'Mechanism checked. Awaiting power confirmation.',
                )}
              </p>
            )}
          </div>
          {hasSpare(state, site) && !s.pin && (
            <button className="n-button" onClick={() => act('spare')}>
              {tr('Забрать штифт у курьера', 'Collect courier pin')}
            </button>
          )}
          <button className="primary" data-testid="n-mapcall" onClick={target}>
            {tr('Отметить на карте', 'Locate on map')}
          </button>
          <Photo site={site} ru={ru} />
          <details>
            <summary>
              ▧ {tr('Вложение · схема', 'Attachment · diagram')}
            </summary>
            {clue}
            <button
              className="n-button"
              disabled={s.pinned}
              onClick={() => act('pinned')}
            >
              {s.pinned ? '✓ ' : ''}
              {tr('В журнал', 'File in journal')}
            </button>
          </details>
          {!s.reply && !s.done && (
            <>
              <small>
                {tr(
                  'При пуске установится приоритет 4. Каждая смена с питанием обещанного объекта даёт +1 к стабильности.',
                  'Sets priority 4 at start. Each shift supplying the promised site adds 1 stability.',
                )}
              </small>
              {[1, 2].map((x) => (
                <button
                  key={x}
                  className="n-button"
                  onClick={() => act(x === 1 ? 'reply1' : 'reply2')}
                >
                  {reply(x)}
                </button>
              ))}
            </>
          )}
        </>
      ) : group ? (
        <>
          <div className="n-dispatch">
            <Portrait who="crew" />
            <b>{tr('Глеб · механик', 'Gleb · mechanic')}</b>
            <p>
              {tr(
                'Кладу мелочь в верхний ящик. Штифты ищите в мастерской, на подставке справа.',
                'Small parts go in the drawer. Pins on the right stand in the workshop.',
              )}
            </p>
          </div>
          <button className="n-photo" onClick={() => set(!zoom)}>
            <img
              alt={tr('Пульт диспетчера', 'Dispatch console')}
              src="./media/missions/power.webp"
              style={{ transform: zoom ? 'scale(2.2)' : 'none' }}
            />
          </button>
          <p>
            {tr(
              'Под лампой есть три метки. Ими открывается запасной отсек.',
              'Three marks under the lamp open the spare compartment.',
            )}
          </p>
          <button
            className="n-button"
            onClick={() => {
              dispatchAudio.mechanical(450)
              setTimeout(() => dispatchAudio.mechanical(220, 0, 0.51), 230)
              setTimeout(() => dispatchAudio.mechanical(450), 755)
            }}
          >
            ▶ {tr('Запись маяка', 'Beacon tape')} · − ·
          </button>
          {n.stages.some((a) => a.gift) && (
            <p>
              {tr(
                'Запас получил. Пригодится на линии.',
                'Spare received. We can use it on the line.',
              )}
            </p>
          )}
        </>
      ) : (
        <>
          {n.history
            .map((row, i) => {
              const who = SCENARIO_STORIES[id][Math.floor(i / 6)].site
              const prev = n.history[i - 1] ?? []
              const supplied = row.includes(who)
              return (
                <div key={i} className="n-dispatch">
                  <small>
                    H{(i + 1) * 3} · {stations[who][+!ru]}
                  </small>
                  {i % 6 === 0 && (
                    <>
                      <p>{plans[id][Math.floor(i / 6)].call[lang]}</p>
                      {n.stages[Math.floor(i / 6)].reply !== 0 && (
                        <p>↳ {reply(n.stages[Math.floor(i / 6)].reply)}</p>
                      )}
                    </>
                  )}
                  <p>
                    {prev.includes(who) === supplied && i % 6 !== 0
                      ? supplied
                        ? tr('Питание держится.', 'Supply steady.')
                        : tr('Ждём питания.', 'Still waiting.')
                      : supplied
                        ? thanks[who]
                        : outage[who]}
                  </p>
                  {n.stages[Math.floor(i / 6)].reply > 0 && (
                    <p>
                      {row.includes(
                        n.stages[Math.floor(i / 6)].reply === 1
                          ? who
                          : 'housing',
                      )
                        ? tr(
                            'Обещание выполнено · стабильность +1',
                            'Promise kept · stability +1',
                          )
                        : tr(
                            'Обещали свет. Нам опять ждать?',
                            'You promised power. How much longer?',
                          )}
                    </p>
                  )}
                  {row.includes('radio') && !prev.includes('radio') && (
                    <p>
                      {tr(
                        'Вера · Из буфера пришли координаты машин.',
                        'Vera · Buffered vehicle positions received.',
                      )}
                    </p>
                  )}
                  {!row.includes('housing') && prev.includes('housing') && (
                    <p>
                      {tr(
                        'Глеб · В домах темно. Оставлю ребят у подъезда.',
                        'Gleb · Flats are dark. Leaving a crew at the door.',
                      )}
                    </p>
                  )}
                </div>
              )
            })
            .reverse()}
          {!n.history.length && (
            <p>
              {tr(
                'Сводки поступят в конце смены.',
                'Reports arrive at shift end.',
              )}
            </p>
          )}
          {state.decisions.map((x, i) => (
            <p key={i}>{x[lang]}</p>
          ))}
        </>
      )}
    </>
  )
}
