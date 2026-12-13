import { christmas, christmasActions, canChristmas, outside } from './christmas'
import { local } from './core'
import { hours, MissionAction, MissionFrame, type MissionProps } from './shared'
import { useMission } from './session'

export default function ChristmasView(props: MissionProps) {
  const { lang, restart } = props
  const {
    state: s,
    seed,
    act,
    replay,
    saveError,
  } = useMission('christmas', christmas, restart, props.campaign)
  return (
    <MissionFrame
      {...props}
      id="christmas"
      run={s}
      replay={replay}
      saveError={saveError}
      clock={hours(lang, s.hour, 72)}
      stats={[
        [['В квартире', 'Indoors'], `${Math.round(s.inside)} °C`],
        [['На улице', 'Outdoors'], `${outside(s.hour, seed)} °C`],
        [['Вода', 'Water'], s.water],
        [['Еда', 'Food'], s.food],
        [['Топливо', 'Fuel'], s.heat],
        [['Заряд', 'Charge'], s.charge],
        [['Здоровье', 'Health'], s.health],
        [['Семья', 'Family'], s.family],
        [['Усталость', 'Fatigue'], s.fatigue],
        [['Настрой', 'Morale'], s.morale],
      ]}
    >
      <section className="mission-panel">
        <div className="mission-panel-heading">
          <h2>{local(lang, ['Квартира', 'Apartment'])}</h2>
          <small>
            {local(lang, ['Утепление', 'Insulation'])} {s.insulation}/2 ·{' '}
            {local(lang, ['Соседи', 'Neighbours'])} {s.neighbours}/6
          </small>
        </div>
        <p className="quiet">
          {local(lang, [
            'Каждые 6 часов семья расходует по порции еды и воды. Ниже 9 °C холод отнимает здоровье.',
            'The family uses one ration of food and water every six hours. Below 9°C, cold damages health.',
          ])}{' '}
          {local(lang, ['Прогноз через 6 ч', 'Forecast in 6 h'])}{' '}
          {outside(s.hour + 6, seed)} °C.
        </p>
        <div className="mission-action-grid">
          {(
            Object.keys(christmasActions) as Array<
              keyof typeof christmasActions
            >
          ).map((id) => {
            const action = christmasActions[id]
            return (
              <MissionAction
                key={id}
                id={`christmas-${id}`}
                label={local(lang, action.name)}
                hint={`${Math.min(action.cost, 72 - s.hour)} ${local(lang, ['ч', 'h'])} · ${local(lang, action.hint)}`}
                disabled={!canChristmas(s, id)}
                onClick={() => act(id)}
              />
            )
          })}
        </div>
      </section>
    </MissionFrame>
  )
}
