import { useState } from 'react'
import { local } from './core'
import { power, previewPower, sites } from './power'
import { useMission } from './session'
import { hours, MissionFrame, type MissionProps } from './shared'

export default function PowerView(props: MissionProps) {
  const { lang, restart } = props
  const {
    state: s,
    act,
    replay,
    saveError,
  } = useMission('power', power, restart, props.campaign)
  const [selected, setSelected] = useState(0)
  const site = sites[selected]
  const forecast = previewPower(s)
  return (
    <MissionFrame
      {...props}
      id="power"
      run={s}
      replay={replay}
      saveError={saveError}
      clock={hours(lang, s.shift * 6, 72)}
      stats={[
        [['Топливо', 'Fuel'], s.fuel],
        [['Запчасти', 'Spare parts'], s.parts],
        [['Бригады', 'Crews'], s.crews],
        [['Критический резерв', 'Critical reserve'], `${s.reserve}%`],
        [['Недовольство', 'Public anger'], `${s.anger}%`],
        [
          [
            'Смены с питанием больницы и насосной',
            'Shifts with both critical sites online',
          ],
          `${s.stable}/12`,
        ],
      ]}
    >
      <section className="mission-panel">
        <div className="mission-panel-heading">
          <h2>{local(lang, ['Схема питания', 'Power schematic'])}</h2>
        </div>
        <p className="quiet">
          {local(lang, [
            'Выберите объект и назначьте линию. При перегрузке линия отключится на всю смену. Для победы больнице и насосной нужно питание минимум в 8 из 12 смен.',
            'Select a site to route its power. An overloaded line trips for the shift. Both critical sites must stay online for at least 8 of 12 shifts.',
          ])}
        </p>
        {forecast.shed && (
          <p className="danger">
            {local(lang, [
              'Топлива на всю смену не хватит. Автоматика отключит часть объектов по приоритету.',
              'Fuel will run short this shift. Automatic shedding will drop some sites by priority.',
            ])}
          </p>
        )}
        <div className="power-buses">
          {s.lines.map((line, i) => (
            <div
              key={i}
              className={
                forecast.loads[i] > forecast.capacity[i] ? 'overload' : ''
              }
            >
              <div className="mission-panel-heading">
                <strong>
                  {local(lang, ['Линия', 'Line'])} {i + 1}
                </strong>
                <output>
                  {forecast.loads[i]} / {forecast.capacity[i]}{' '}
                  {local(lang, ['ед.', 'units'])}
                </output>
              </div>
              <meter
                min={0}
                max={Math.max(1, forecast.loads[i], forecast.capacity[i])}
                value={forecast.loads[i]}
                aria-label={`${local(lang, ['Нагрузка линии', 'Line load'])} ${i + 1}`}
              />
              <div className="mission-panel-heading">
                <small>
                  {local(lang, ['Состояние', 'Condition'])} {line}/3
                </small>
                <button
                  className="text-button"
                  data-testid={`power-line-${i}`}
                  disabled={line === 3 || !s.parts || !s.crews}
                  onClick={() => act(`line:${i}`)}
                >
                  {local(lang, ['Ремонт линии', 'Repair line'])}
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="power-chart">
          {[1, 2, 0].map((bus) => (
            <div className="power-column" key={bus}>
              <h3>
                {bus
                  ? `${local(lang, ['Линия', 'Line'])} ${bus}`
                  : local(lang, ['Отключены', 'Disconnected'])}
              </h3>
              {sites.map(
                ({ name, load }, i) =>
                  s.routes[i] === bus && (
                    <button
                      className="power-site"
                      key={i}
                      data-testid={`power-site-${i}`}
                      aria-pressed={i === selected}
                      onClick={() => setSelected(i)}
                    >
                      <span
                        className={forecast.powered[i] ? 'site-on' : 'site-off'}
                      />
                      <strong>{local(lang, name)}</strong>
                      <small>{load}</small>
                    </button>
                  ),
              )}
            </div>
          ))}
        </div>
      </section>
      <section className="mission-panel">
        <h2>{local(lang, site.name)}</h2>
        <p>
          {local(lang, site.outage)}{' '}
          {site.needs.length > 0 &&
            `${local(lang, ['Требует питания', 'Requires power at'])}: ${site.needs.map((i) => local(lang, sites[i].name)).join(', ')}.`}
        </p>
        <p className="quiet">
          {local(lang, ['Состояние оборудования', 'Equipment condition'])}{' '}
          {s.wear[selected]}/3 ·{' '}
          {forecast.powered[selected]
            ? local(lang, ['Есть питание', 'Powered'])
            : local(lang, ['Без питания', 'Offline'])}
        </p>
        <div className="mission-fields">
          <label>
            {local(lang, ['Линия питания', 'Supply line'])}
            <select
              data-testid="power-route"
              value={s.routes[selected]}
              onChange={(event) =>
                act(`route:${selected}:${event.target.value}`)
              }
            >
              <option value={0}>
                {local(lang, ['Отключить', 'Disconnect'])}
              </option>
              <option value={1}>{local(lang, ['Линия 1', 'Line 1'])}</option>
              <option value={2}>{local(lang, ['Линия 2', 'Line 2'])}</option>
            </select>
          </label>
          <label>
            {local(lang, [
              'Приоритет при нехватке топлива',
              'Priority when fuel runs short',
            ])}
            <select
              value={s.priority[selected]}
              onChange={(event) =>
                act(`priority:${selected}:${event.target.value}`)
              }
            >
              <option value={1}>{local(lang, ['Высокий', 'High'])}</option>
              <option value={2}>{local(lang, ['Средний', 'Medium'])}</option>
              <option value={3}>{local(lang, ['Низкий', 'Low'])}</option>
            </select>
          </label>
          <button
            className="outline"
            data-testid="power-repair"
            disabled={s.wear[selected] === 3 || !s.parts || !s.crews}
            onClick={() => act(`repair:${selected}`)}
          >
            {local(lang, ['Отправить бригаду', 'Dispatch repair crew'])}
          </button>
        </div>
      </section>
      <div className="mission-buttons">
        <button
          className="primary"
          data-testid="power-commit"
          onClick={() => act('commit')}
        >
          {local(lang, ['Провести смену · 6 ч', 'Run shift · 6 h'])}
        </button>
        {s.anger >= 58 && forecast.powered[6] && (
          <button className="outline" onClick={() => act('evacuate')}>
            {local(lang, ['Начать эвакуацию', 'Order evacuation'])}
          </button>
        )}
      </div>
    </MissionFrame>
  )
}
