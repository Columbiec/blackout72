import { useState } from 'react'
import { local } from './core'
import {
  adjacent,
  availableCall,
  capacity,
  fitCrew,
  radioAvailable,
  route,
  rescuers,
  sectors,
  visibleCalls,
  weather,
  whiteout,
} from './whiteout'
import { hours, MissionFrame, type MissionProps } from './shared'
import { useMission } from './session'

export default function WhiteoutView(props: MissionProps) {
  const { lang, restart } = props
  const {
    state: s,
    seed,
    act,
    replay,
    saveError,
  } = useMission('whiteout', whiteout, restart, props.campaign)
  const [selected, setSelected] = useState(1)
  const calls = visibleCalls(s, seed)
  const call = availableCall(s, seed)
  const road = adjacent(s.position, selected)
    ? route(s, selected, seed)
    : undefined
  const radio = radioAvailable(s, seed)
  const activeCall = calls.find((item) => item.sector === selected)
  const known = (i: number) =>
    s.visited.includes(i) ||
    (i === 3 && radio) ||
    calls.some((item) => item.sector === i)
  const severity = weather(s.hour, seed)
  return (
    <MissionFrame
      {...props}
      id="whiteout"
      run={s}
      replay={() => {
        replay()
        setSelected(1)
      }}
      saveError={saveError}
      clock={hours(lang, s.hour, 24)}
      stats={[
        [['Топливо', 'Fuel'], s.fuel],
        [['Аптечки', 'Medical supplies'], s.med],
        [['Состояние команды', 'Team condition'], `${s.team}%`],
        [['На борту', 'On board'], `${s.onboard}/${capacity(s)}`],
        [['Доставлены на базу', 'Delivered to base'], s.rescued],
        [
          ['Метель сейчас → через 4 ч', 'Storm now → in 4 h'],
          `${severity} → ${weather(s.hour + 4, seed)}/4`,
        ],
      ]}
    >
      <section className="mission-panel">
        <div className="mission-panel-heading">
          <h2>{local(lang, ['Карта выездов', 'Rescue map'])}</h2>
          <small>
            {radio
              ? local(lang, ['Радиосвязь есть', 'Radio available'])
              : local(lang, ['Радиоканал заглушён', 'Radio blocked'])}
          </small>
        </div>
        <p className="quiet">
          {local(lang, [
            'Отмечайте соседние районы и сверяйте цену маршрута. Найденных людей нужно вернуть на базу до закрытия дорог.',
            'Select adjacent sectors to inspect route costs. Bring survivors back to base before the roads close.',
          ])}
        </p>
        <div className="rescue-map">
          {sectors.map((sector, i) => {
            const here = s.position === i
            const reachable = adjacent(s.position, i)
            const status = here
              ? (['Команда здесь', 'Team here'] as const)
              : calls.some((item) => item.sector === i)
                ? (['Вызов', 'Distress call'] as const)
                : undefined
            return (
              <div
                key={i}
                className={`rescue-cell ${i % 4 !== 3 ? 'road-east' : ''} ${i < 8 ? 'road-south' : ''}`}
              >
                <button
                  type="button"
                  aria-pressed={i === selected}
                  data-testid={`rescue-sector-${i}`}
                  className={`rescue-node ${known(i) ? 'known' : 'fog'} ${here ? 'here' : ''} ${reachable ? 'reachable' : ''}`}
                  onClick={() => setSelected(i)}
                >
                  <small>{String(i + 1).padStart(2, '0')}</small>
                  <strong>
                    {known(i)
                      ? local(lang, sector)
                      : local(lang, ['Не разведан', 'Unscouted'])}
                  </strong>
                  {status && <span>{local(lang, status)}</span>}
                </button>
              </div>
            )
          })}
        </div>
        <div className="mission-panel-heading rescue-route">
          <h3>
            {known(selected)
              ? local(lang, sectors[selected])
              : `${local(lang, ['Сектор', 'Sector'])} ${selected + 1}`}
          </h3>
          {road && (
            <small>
              {road.blocked
                ? local(lang, ['Дорога занесена', 'Road blocked by snow'])
                : `${road.hours} ${local(lang, ['ч', 'h'])} · ${local(lang, ['Топливо', 'Fuel'])} −${road.fuel} · ${local(lang, ['Риск для команды', 'Team risk'])} −${Math.max(1, road.risk - (fitCrew(s).length - 1) * 2)}`}
            </small>
          )}
        </div>
        {activeCall && <p>{local(lang, activeCall.text)}</p>}
        <div className="mission-buttons">
          {road && (
            <button
              className="primary"
              data-testid="rescue-move"
              disabled={
                road.blocked
                  ? !s.fuel
                  : s.fuel < road.fuel || s.hour + road.hours > 24
              }
              onClick={() =>
                act(`${road.blocked ? 'clear' : 'move'}:${selected}`)
              }
            >
              {road.blocked
                ? local(lang, [
                    'Расчистить · 2 ч / 1 топливо',
                    'Clear road · 2 h / 1 fuel',
                  ])
                : local(lang, ['Выехать', 'Drive'])}
            </button>
          )}
          {call && (
            <button
              className="primary"
              data-testid="rescue-search"
              disabled={s.onboard >= capacity(s) || !s.med}
              onClick={() => act('search')}
            >
              {local(lang, [
                'Осмотреть место и забрать людей',
                'Search and pick up',
              ])}
            </button>
          )}
          {activeCall && (
            <button
              className="outline"
              disabled={!radio || s.verified.includes(selected)}
              onClick={() => act(`radio:${selected}`)}
            >
              {local(lang, [
                'Проверить вызов по радио · 1 ч',
                'Verify call by radio · 1 h',
              ])}
            </button>
          )}
          <button
            className="outline"
            data-testid="rescue-wait"
            onClick={() => act('wait')}
          >
            {local(lang, ['Подождать · 1 ч', 'Wait · 1 h'])}
          </button>
        </div>
      </section>
      {s.position === 0 && (
        <section className="mission-panel">
          <h2>{local(lang, ['База', 'Base'])}</h2>
          <div className="mission-fields">
            <label>
              {local(lang, ['Транспорт', 'Vehicle'])}
              <select
                value={s.vehicle}
                onChange={(event) => act(event.target.value)}
                data-testid="rescue-vehicle"
              >
                <option value="van">
                  {local(lang, ['Фургон · 4 места', 'Van · 4 seats'])}
                </option>
                <option value="scout">
                  {local(lang, ['Вездеход · 2 места', 'Scout · 2 seats'])}
                </option>
              </select>
            </label>
          </div>
          <div className="mission-buttons">
            <button
              className="outline"
              data-testid="rescue-restock"
              disabled={s.resupplied}
              onClick={() => act('restock')}
            >
              {local(lang, ['Пополнить запасы · 2 ч', 'Resupply · 2 h'])}
            </button>
            <button
              className="outline"
              data-testid="rescue-finish"
              disabled={s.hour < 8}
              onClick={() => act('finish')}
            >
              {local(lang, ['Завершить операцию', 'End operation'])}
            </button>
          </div>
        </section>
      )}
      <section className="mission-panel">
        <h2>{local(lang, ['Состав группы', 'Rescue team'])}</h2>
        <p className="quiet">
          {local(lang, [
            'Меняйте состав на базе. Поисковик ускоряет осмотр, фельдшер бережёт силы команды, водитель экономит топливо при неполном экипаже.',
            'Set the roster at base. The search specialist speeds up searches, the paramedic reduces strain, and the driver saves fuel with a smaller crew.',
          ])}
        </p>
        <div className="rescue-roster">
          {rescuers.map((name, i) => (
            <label key={i}>
              <input
                type="checkbox"
                checked={s.roster.includes(i)}
                disabled={
                  s.position !== 0 ||
                  (s.roster.includes(i) &&
                    fitCrew(s).length === 1 &&
                    s.condition[i] >= 25)
                }
                onChange={() => act(`crew:${i}`)}
              />
              {local(lang, name)} · {s.condition[i]}%
            </label>
          ))}
        </div>
      </section>
    </MissionFrame>
  )
}
