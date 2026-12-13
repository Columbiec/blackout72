import { useState } from 'react'
import { local } from './core'
import {
  canWork,
  disputes,
  duties,
  policies,
  residents,
  shelter,
  voteCount,
} from './shelter'
import { hours, MissionFrame, type MissionProps } from './shared'
import { useMission } from './session'

export default function ShelterView(props: MissionProps) {
  const { lang, restart } = props
  const {
    state: s,
    act,
    replay,
    saveError,
  } = useMission('shelter', shelter, restart, props.campaign)
  const [selected, setSelected] = useState(0)
  const resident = residents[selected]
  const dispute = s.event === null ? undefined : disputes[s.event]
  const bond = (i: number) =>
    s.bonds[selected][i] > 15
      ? (['Союз', 'Ally'] as const)
      : s.bonds[selected][i] < -15
        ? (['Конфликт', 'Tension'] as const)
        : (['Нейтрально', 'Neutral'] as const)
  return (
    <MissionFrame
      {...props}
      id="shelter"
      run={s}
      replay={replay}
      saveError={saveError}
      clock={hours(lang, s.shift * 6, 72)}
      stats={[
        [['Люди', 'Residents'], s.people],
        [['Пайки', 'Rations'], s.food],
        [['Тепло', 'Warmth'], s.warmth],
        [['Помощь больным', 'Medical care'], s.care],
        [['Сплочённость', 'Cohesion'], s.unity],
        [['Переговоры на смену', 'Talks left this shift'], s.talks],
      ]}
    >
      {dispute && (
        <section className="mission-panel shelter-dispute">
          <h2>{local(lang, ['Конфликт', 'Dispute'])}</h2>
          <p>{local(lang, dispute.text)}</p>
          <div className="mission-buttons">
            {dispute.options.map((option, i) => (
              <button
                key={i}
                className={i === 0 ? 'primary' : 'outline'}
                disabled={i === 0 && !s.talks}
                data-testid={`shelter-dispute-${i}`}
                onClick={() => act(`dispute:${i}`)}
              >
                {local(lang, option)}
                {i === 0 && ` · ${local(lang, ['1 разговор', '1 talk'])}`}
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="mission-panel">
        <h2>{local(lang, ['Дежурные', 'Duty roster'])}</h2>
        <p className="quiet">
          {local(lang, [
            'Назначайте обязанности по навыкам. При доверии ниже 22 или напряжении от 86 человек пропустит смену. Отдых снижает напряжение.',
            'Assign jobs by skill. People sit out shifts below 22 trust or at 86 stress. Rest lowers stress.',
          ])}
        </p>
        <div className="resident-grid">
          {residents.map((r, i) => (
            <button
              className="resident"
              key={i}
              data-testid={`shelter-resident-${i}`}
              aria-pressed={i === selected}
              onClick={() => setSelected(i)}
            >
              <img
                src={`${import.meta.env.BASE_URL}media/missions/resident-${i}.webp`}
                alt=""
                loading="lazy"
              />
              <span>
                <strong>{local(lang, r.name)}</strong>
                <small>{local(lang, r.job)}</small>
                <small className={!canWork(s, i) ? 'danger' : 'warm'}>
                  {local(lang, duties[s.duty[i]])}
                </small>
              </span>
            </button>
          ))}
        </div>
        <div className="resident-details">
          <div>
            <h3>
              {local(lang, resident.name)} · {local(lang, resident.job)}
            </h3>
            <p>{local(lang, resident.concern)}</p>
            <p className="quiet">
              {local(lang, ['Навык', 'Skill'])} ·{' '}
              {local(lang, duties[resident.skill])} /{' '}
              {local(lang, ['Предпочитает', 'Prefers'])} ·{' '}
              {local(lang, policies[resident.policy])}
            </p>
            <div className="mission-fields">
              <label>
                {local(lang, ['Обязанность', 'Assignment'])}
                <select
                  value={s.duty[selected]}
                  data-testid="shelter-duty"
                  onChange={(event) =>
                    act(`duty:${selected}:${event.target.value}`)
                  }
                >
                  {duties.map((duty, i) => (
                    <option key={i} value={i}>
                      {local(lang, duty)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="outline"
                data-testid="shelter-talk"
                disabled={!s.talks || s.consulted.includes(selected)}
                onClick={() => act(`talk:${selected}`)}
              >
                {local(lang, ['Поговорить', 'Talk privately'])}
              </button>
            </div>
          </div>
          <div className="resident-metrics">
            <label>
              {local(lang, ['Доверие', 'Trust'])} · {s.trust[selected]}
              <meter min={0} max={100} value={s.trust[selected]} />
            </label>
            <label>
              {local(lang, ['Напряжение', 'Stress'])} · {s.stress[selected]}
              <meter min={0} max={100} value={s.stress[selected]} />
            </label>
            <ul>
              {residents.map(
                (r, i) =>
                  i !== selected &&
                  s.bonds[selected][i] !== 0 && (
                    <li key={i}>
                      {local(lang, r.name)} · {local(lang, bond(i))}
                    </li>
                  ),
              )}
            </ul>
          </div>
        </div>
      </section>
      <section className="mission-panel">
        <h2>{local(lang, ['Совет убежища', 'Shelter council'])}</h2>
        <p>
          {local(lang, ['Действующий паёк', 'Current ration'])} ·{' '}
          {local(lang, policies[s.policy])}
        </p>
        <p className="quiet">
          {local(lang, [
            'Для смены правил нужны четыре голоса. После разговора участник готов поддержать предложение.',
            'A ration change needs four votes. A private conversation can win a resident’s support.',
          ])}
        </p>
        <div className="mission-buttons">
          {policies.map((policy, i) => (
            <button
              className="outline"
              disabled={s.voted || s.policy === i}
              key={i}
              data-testid={`shelter-vote-${i}`}
              onClick={() => act(`vote:${i}`)}
            >
              {local(lang, policy)} · {voteCount(s, i)}/6
            </button>
          ))}
        </div>
      </section>
      <div className="mission-buttons">
        <button
          className="primary"
          disabled={!!dispute}
          data-testid="shelter-commit"
          onClick={() => act('commit')}
        >
          {local(lang, ['Провести смену · 6 ч', 'Run shift · 6 h'])}
        </button>
      </div>
    </MissionFrame>
  )
}
