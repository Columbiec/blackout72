import type { ReactNode } from 'react'
import { CampaignReport } from '../campaigns/CampaignReport'
import { campaigns } from '../campaigns/data'
import { outcome, type Expedition } from '../campaigns/expedition'
import { campaignHistory, savedCampaign } from '../campaigns/records'
import { Logo } from '../ui/Icons'
import type { Language } from '../ui/strings'
import {
  art,
  local,
  missionIds,
  missions,
  type Copy,
  type MissionId,
  type Run,
} from './core'
import { hasMissionSave } from './session'

export interface MissionProps {
  lang: Language
  back: () => void
  settings: () => void
  restart: boolean
  campaign?: Expedition
  restartCampaign?: () => void
}

export function MissionCatalog({
  lang,
  back,
  open,
  scenarios,
}: {
  lang: Language
  back: () => void
  open: (id: MissionId, restart: boolean, campaign?: boolean) => void
  scenarios: () => void
}) {
  return (
    <main className="mission-screen mission-catalog">
      <MissionNav
        lang={lang}
        back={back}
        label={['Главное меню', 'Main menu']}
      />
      <div className="mission-catalog-content">
        <header className="campaign-catalog-heading">
          <h1>{local(lang, ['Кампании', 'Campaigns'])}</h1>
          <button
            className="outline"
            type="button"
            onClick={scenarios}
            data-testid="grid-scenarios"
          >
            {local(lang, ['Сценарии энергосети', 'Grid scenarios'])}
          </button>
        </header>
        <div className="mission-cards">
          {missionIds.map((id) => {
            const saved = hasMissionSave(id)
            const mission = missions[id]
            const campaign = savedCampaign(id)
            const history = campaignHistory(id)
            const endings = [
              ...new Set(history.map((result) => local(lang, result.title))),
            ]
            const completed =
              campaign &&
              history.some((result) => result.seed === campaign.seed)
            return (
              <article className={`mission-card mission-theme-${id}`} key={id}>
                <img
                  src={
                    id === 'christmas' || id === 'power'
                      ? `${import.meta.env.BASE_URL}media/missions/${id}-cover.webp`
                      : art(id)
                  }
                  alt=""
                />
                <div className="mission-card-copy">
                  <small>{local(lang, campaigns[id].setting)}</small>
                  <h2>{local(lang, mission.title)}</h2>
                  <p>{local(lang, mission.brief)}</p>
                  <p className="campaign-catalog-detail">
                    {local(lang, campaigns[id].threat)} ·{' '}
                    {local(lang, ['3 уровня сложности', '3 difficulty levels'])}
                  </p>
                  {campaign && (
                    <p className="campaign-catalog-detail">
                      {local(
                        lang,
                        completed
                          ? ['Кампания завершена', 'Campaign complete']
                          : campaign.phase === 'operation'
                            ? ['Основная операция', 'Main operation']
                            : campaign.phase === 'field'
                              ? ['Разведка', 'Scouting']
                              : ['Брифинг', 'Briefing'],
                      )}
                      {' · '}
                      {campaign.visited.length}/{campaigns[id].places.length}
                    </p>
                  )}
                  {endings.length > 0 && (
                    <p className="campaign-catalog-detail">
                      {local(lang, ['Открытые концовки', 'Unlocked endings'])} ·{' '}
                      {endings.join(' / ')}
                    </p>
                  )}
                  <div className="mission-buttons campaign-entry">
                    <button
                      className="primary"
                      data-testid={`campaign-${id}`}
                      onClick={() => open(id, false, true)}
                    >
                      {local(
                        lang,
                        completed
                          ? ['Итог кампании', 'View campaign result']
                          : campaign
                            ? ['Продолжить кампанию', 'Continue campaign']
                            : ['Начать кампанию', 'Start campaign'],
                      )}
                    </button>
                    {campaign && !completed && (
                      <button
                        className="outline"
                        onClick={() => {
                          if (
                            window.confirm(
                              local(lang, [
                                'Начать кампанию заново?',
                                'Restart this campaign?',
                              ]),
                            )
                          )
                            open(id, true, true)
                        }}
                      >
                        {local(lang, ['Начать заново', 'Restart campaign'])}
                      </button>
                    )}
                  </div>
                  <div className="mission-buttons">
                    <button
                      className="outline"
                      aria-label={local(lang, [
                        'Открыть исходную миссию',
                        'Open original mission',
                      ])}
                      data-testid={`mission-${id}`}
                      onClick={() => open(id, false)}
                    >
                      {saved
                        ? local(lang, ['Продолжить', 'Continue'])
                        : local(lang, ['Исходная миссия', 'Original mission'])}
                    </button>
                    {saved && (
                      <button
                        className="outline"
                        onClick={() => {
                          if (
                            window.confirm(
                              local(lang, [
                                'Начать заново и заменить сохранение этой миссии?',
                                'Start over and replace this mission save?',
                              ]),
                            )
                          )
                            open(id, true)
                        }}
                      >
                        {local(lang, ['Заново', 'Restart'])}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </main>
  )
}

export function MissionNav({
  lang,
  back,
  label,
  settings,
}: {
  lang: Language
  back: () => void
  label: Copy
  settings?: () => void
}) {
  return (
    <nav className="mission-nav">
      <button
        className="dispatch-brand"
        onClick={back}
        aria-label={`BLACKOUT 72 · ${local(lang, label)}`}
      >
        <Logo />
        <span>
          BLACKOUT<b>72</b>
        </span>
      </button>
      <div className="mission-buttons">
        <button className="outline" onClick={back}>
          {local(lang, label)}
        </button>
        {settings && (
          <button className="outline" onClick={settings}>
            {local(lang, ['Настройки', 'Settings'])}
          </button>
        )}
      </div>
    </nav>
  )
}

export function MissionFrame({
  id,
  lang,
  back,
  settings,
  run,
  replay,
  clock,
  stats,
  children,
  saveError,
  campaign,
  restartCampaign,
}: {
  id: MissionId
  lang: Language
  back: () => void
  settings: () => void
  run: Run
  replay: () => void
  clock: string
  stats: [Copy, ReactNode][]
  children: ReactNode
  saveError: boolean
  campaign?: Expedition
  restartCampaign?: () => void
}) {
  const result =
    run.ending && campaign ? outcome(id, campaign, run.ending) : run.ending
  return (
    <main className={`mission-screen mission-theme-${id}`}>
      <MissionNav
        lang={lang}
        back={back}
        label={['К миссиям', 'Missions']}
        settings={settings}
      />
      <div
        className="mission-banner"
        style={{
          backgroundImage: `linear-gradient(90deg, #0d1616f5, #0d161683 60%, #0d161620),url(${art(id)})`,
        }}
      >
        <div>
          <small>
            {local(
              lang,
              campaign
                ? ['Основная операция', 'Main operation']
                : missions[id].genre,
            )}
          </small>
          <h1>{local(lang, missions[id].title)}</h1>
          <p>{local(lang, missions[id].brief)}</p>
        </div>
        <output className="mission-clock" data-testid="mission-clock">
          {clock}
        </output>
      </div>
      <div className="mission-inner">
        <dl className="mission-stats">
          {stats.map(([label, value]) => (
            <div key={label[1]}>
              <dt>{local(lang, label)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {saveError && (
          <p role="status" className="danger">
            {local(lang, [
              'Браузер не смог сохранить эту партию.',
              'The browser could not save this run.',
            ])}
          </p>
        )}
        <div className="mission-layout">
          <div className="mission-workspace">
            {result && run.ending ? (
              <section
                className="mission-panel mission-result"
                tabIndex={-1}
                ref={(node) => node?.focus()}
                data-testid="mission-result"
              >
                <small>
                  {local(
                    lang,
                    run.ending.success
                      ? ['Миссия завершена', 'Mission complete']
                      : ['Миссия прервана', 'Mission failed'],
                  )}
                </small>
                <h2>{local(lang, result.title)}</h2>
                {result.title !== run.ending.title && (
                  <p className="quiet">{local(lang, run.ending.title)}</p>
                )}
                <p>{local(lang, run.ending.report)}</p>
                {campaign && (
                  <CampaignReport
                    id={id}
                    lang={lang}
                    run={campaign}
                    result={result}
                  />
                )}
                <button className="primary" onClick={restartCampaign ?? replay}>
                  {local(lang, ['Сыграть заново', 'Play again'])}
                </button>
              </section>
            ) : (
              children
            )}
          </div>
          <aside className="mission-panel mission-history">
            <h2>{local(lang, ['Журнал', 'Log'])}</h2>
            <ul aria-live="polite">
              {run.log
                .slice(-6)
                .reverse()
                .map((entry, i) => (
                  <li key={run.log.length - i}>{local(lang, entry)}</li>
                ))}
            </ul>
          </aside>
        </div>
      </div>
    </main>
  )
}

export const hours = (lang: Language, n: number, limit: number) =>
  `${n} / ${limit} ${local(lang, ['ч', 'h'])}`

export function MissionAction({
  label,
  hint,
  onClick,
  disabled,
  id,
}: {
  label: string
  hint: string
  onClick: () => void
  disabled?: boolean
  id: string
}) {
  return (
    <button
      type="button"
      className="mission-action"
      data-testid={id}
      onClick={onClick}
      disabled={disabled}
    >
      <strong>{label}</strong>
      <span>{hint}</span>
    </button>
  )
}
