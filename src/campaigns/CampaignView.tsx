import { useState, type ReactNode } from 'react'
import {
  art,
  local,
  missions,
  type Copy,
  type MissionId,
} from '../missions/core'
import {
  MissionAction,
  MissionNav,
  type MissionProps,
} from '../missions/shared'
import { dispatchAudio } from '../ui/audio'
import { Icon } from '../ui/Icons'
import type { Language } from '../ui/strings'
import {
  campaigns,
  equipment,
  fieldArt,
  inspectionPoints,
  installations,
} from './data'
import {
  difficulties,
  discoveries,
  expeditionStep,
  findKey,
  freshExpedition,
  localHour,
  night,
  preparation,
  severe,
  travelOptions,
  windowHours,
  type Expedition,
} from './expedition'
import { FieldMap } from './FieldMap'
import { campaignHistory, saveCampaign, savedCampaign } from './records'

export const difficultyLabels = {
  easy: ['Щадящая', 'Forgiving'],
  normal: ['Обычная', 'Standard'],
  hard: ['Тяжёлая', 'Severe'],
} satisfies Record<Expedition['difficulty'], Copy>

const sections = {
  field: ['Карта и локация', 'Map & location'],
  journal: ['Задания', 'Objectives'],
  kit: ['Снаряжение', 'Kit'],
  people: ['Люди', 'People'],
  archive: ['Архив и эфир', 'Archive & radio'],
} satisfies Record<string, Copy>
type Section = keyof typeof sections

const unit = (lang: Language) => local(lang, ['ч', 'h'])
const stat = (lang: Language, value: boolean) =>
  local(lang, value ? ['Выполнено', 'Complete'] : ['Открыто', 'Open'])
type Dispatch = (action: Parameters<typeof expeditionStep>[2]) => void

export function CampaignView({
  id,
  lang,
  back,
  settings,
  restart,
  operation,
}: MissionProps & {
  id: MissionId
  operation: (run: Expedition, restartCampaign: () => void) => ReactNode
}) {
  const data = campaigns[id]
  const [run, setRun] = useState(
    () => (restart ? undefined : savedCampaign(id)) ?? freshExpedition(),
  )
  const [difficulty, setDifficulty] = useState(run.difficulty)
  const [section, setSection] = useState<Section>('field')
  const [selected, setSelected] = useState(run.place)
  const [error, setError] = useState(false)
  const history = campaignHistory(id)

  function update(action: Parameters<typeof expeditionStep>[2]) {
    const next = expeditionStep(data, run, action)
    if (run === next) return
    setRun(next)
    setError(!saveCampaign(id, next))
    dispatchAudio.play(
      action.type === 'radio'
        ? 'radio'
        : action.type === 'deploy' || action.type === 'handoff'
          ? 'start'
          : severe(next) && !severe(run)
            ? 'warning'
            : 'select',
    )
    if (action.type === 'handoff') window.scrollTo(0, 0)
  }

  function replay() {
    let next = freshExpedition()
    if (id === 'signal' && next.seed % 2 === run.seed % 2) {
      next = freshExpedition((next.seed ^ 1) >>> 0)
    }
    setRun(next)
    setSelected(0)
    setSection('field')
    setError(!saveCampaign(id, next))
    window.scrollTo(0, 0)
  }

  const warning = error && (
    <p className="danger" role="status">
      {local(lang, [
        'Браузер не смог сохранить кампанию.',
        'The browser could not save this campaign.',
      ])}
    </p>
  )

  if (run.phase === 'operation') {
    return (
      <>
        {warning}
        {operation(run, replay)}
      </>
    )
  }

  const prep = preparation(id, run)
  const left = windowHours[run.difficulty] - run.hour
  const p = (pair: Copy) => local(lang, pair)
  const finds = discoveries(data, run)

  return (
    <main className={`mission-screen mission-theme-${id} campaign-screen`}>
      <MissionNav
        lang={lang}
        back={back}
        settings={settings}
        label={['К миссиям', 'Missions']}
      />
      <header
        className="mission-banner campaign-banner"
        style={{
          backgroundImage: `linear-gradient(90deg, #0d1616f5, #0d161683 60%, #0d161620),url(${art(id)})`,
        }}
      >
        <div>
          <small>{p(data.setting)}</small>
          <h1>{p(missions[id].title)}</h1>
          <p>{p(run.phase === 'briefing' ? data.opening : data.handoff)}</p>
        </div>
        {run.phase === 'field' && (
          <output className="mission-clock" data-testid="field-clock">
            {left} {unit(lang)} {p(['до операции', 'to operation'])}
          </output>
        )}
      </header>
      <div className="mission-inner">
        {warning}
        {run.phase === 'briefing' ? (
          <div className="campaign-brief">
            <section className="mission-panel">
              <h2>{p(['Брифинг', 'Briefing'])}</h2>
              <p>{p(missions[id].brief)}</p>
              <p className="quiet">{p(data.threat)}</p>
              <p>{p(data.bonus)}</p>
              <p>
                {p([
                  'Разведка заканчивается с началом операции. Можно уйти раньше. Штаб организует возвращение с любой открытой точки.',
                  'Scouting ends when the operation begins. You can hand off early. Control will bring you back from any open location.',
                ])}
              </p>
              <div className="mission-fields">
                <label>
                  {p(['Сложность', 'Difficulty'])}
                  <select
                    value={difficulty}
                    onChange={(event) => {
                      const value = difficulties.find(
                        (level) => level === event.target.value,
                      )
                      if (value) setDifficulty(value)
                    }}
                  >
                    {difficulties.map((level) => (
                      <option key={level} value={level}>
                        {p(difficultyLabels[level])} · {windowHours[level]}{' '}
                        {unit(lang)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="primary"
                  data-testid="field-deploy"
                  onClick={() => update({ type: 'deploy', difficulty })}
                >
                  {p(['Начать разведку', 'Begin scouting'])}
                </button>
              </div>
            </section>
            <section className="mission-panel">
              <Contact id={id} lang={lang} />
              <h2>{p(['История кампании', 'Campaign history'])}</h2>
              <p className="quiet">
                {history.length === 0 &&
                  p(['Итоговых отчётов пока нет.', 'No final reports yet.'])}
              </p>
              {history.length > 0 && (
                <ol className="campaign-list">
                  {history.slice(0, 8).map((result) => (
                    <li key={result.seed}>
                      <strong>{p(result.title)}</strong> ·{' '}
                      {p(difficultyLabels[result.difficulty])} ·{' '}
                      {result.visited}/{data.places.length}{' '}
                      {p(['локаций', 'locations'])}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        ) : (
          <>
            <dl className="mission-stats">
              <div>
                <dt>{p(['Местное время', 'Local time'])}</dt>
                <dd>{String(localHour(run)).padStart(2, '0')}:00</dd>
              </div>
              <div>
                <dt>{p(['Нагрузка в пути', 'Travel strain'])}</dt>
                <dd>{run.exposure} / 5</dd>
              </div>
              <div>
                <dt>{p(['Состояние', 'Visibility & access'])}</dt>
                <dd>
                  {p(
                    severe(run)
                      ? ['Перекрытия', 'Road closures']
                      : ['Проходы открыты', 'Ways open'],
                  )}
                </dd>
              </div>
              <div>
                <dt>{p(['Запас', 'Reserve cargo'])}</dt>
                <dd>
                  {p(
                    prep.shared
                      ? ['Передан', 'Shared']
                      : prep.stock
                        ? ['В сумке', 'In kit']
                        : prep.installed
                          ? ['Использован', 'Used']
                          : ['Нет', 'Empty'],
                  )}
                </dd>
              </div>
            </dl>
            {severe(run) && (
              <p className="campaign-notice" role="status">
                <Icon name="alert" /> {p(data.crisis)}
              </p>
            )}
            {prep.strain && (
              <p className="campaign-notice">
                <Icon name="stability" />
                {p([
                  'Истощение добавляет час к каждому переходу и ухудшает старт операции.',
                  'Strain adds one hour to each crossing and makes the operation start harder.',
                ])}
              </p>
            )}
            <nav
              className="campaign-sections"
              aria-label={p(['Полевые записи', 'Field notes'])}
            >
              {(Object.keys(sections) as Section[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className="outline"
                  aria-pressed={section === tab}
                  onClick={() => setSection(tab)}
                >
                  {p(sections[tab])}
                </button>
              ))}
            </nav>
            {section === 'field' && (
              <div className="campaign-field">
                <FieldMap
                  id={id}
                  lang={lang}
                  run={run}
                  selected={selected}
                  select={setSelected}
                />
                <Location
                  id={id}
                  lang={lang}
                  run={run}
                  selected={selected}
                  update={update}
                />
              </div>
            )}
            {section === 'journal' && <Journal id={id} lang={lang} run={run} />}
            {section === 'kit' && (
              <section className="mission-panel">
                <h2>{p(['Полевой комплект', 'Field kit'])}</h2>
                <p>
                  {p([
                    'Карман для инструмента и одно место под запас. Документы хранятся отдельно.',
                    'One tool pocket and one cargo slot. Documents are stored separately.',
                  ])}
                </p>
                <ul className="campaign-list">
                  <li>
                    <Icon name="parts" />{' '}
                    {p(
                      finds.some((d) => d.reward === 'tool')
                        ? equipment[id].tool
                        : ['Инструмент не взят', 'Tool not collected'],
                    )}
                  </li>
                  <li>
                    <Icon
                      name={
                        id === 'signal'
                          ? 'battery'
                          : id === 'power'
                            ? 'parts'
                            : id === 'shelter'
                              ? 'warehouse'
                              : 'fuel'
                      }
                    />{' '}
                    {p(
                      run.decision === 'share'
                        ? ['Запас отдан', 'Reserve allocated']
                        : prep.stock
                          ? equipment[id].reserve
                          : ['Место под запас свободно', 'Cargo slot empty'],
                    )}
                  </li>
                </ul>
                <p className="quiet">{p(data.bonus)}</p>
                {prep.stock && prep.stockBonus > 0 && (
                  <p>
                    {p([
                      'В коробке нашлась дополнительная единица запаса.',
                      'The crate contained one extra unit.',
                    ])}
                  </p>
                )}
                {run.decision === 'install' && (
                  <p role="status">
                    {p(['Подготовка выполнена.', 'Preparation complete.'])}{' '}
                    {p(installations[id])}
                  </p>
                )}
                {prep.stock && !run.decision && (
                  <MissionAction
                    id="field-install"
                    label={p(installations[id])}
                    hint={p(
                      run.place === 0
                        ? [
                            '1 ч. Расходует весь запас.',
                            '1 h. Uses the entire reserve.',
                          ]
                        : [
                            'Вернитесь на исходную точку с запасом.',
                            'Bring the reserve back to the starting point.',
                          ],
                    )}
                    disabled={run.place !== 0 || !left}
                    onClick={() =>
                      update({ type: 'decide', decision: 'install' })
                    }
                  />
                )}
              </section>
            )}
            {section === 'people' && (
              <section className="mission-panel">
                <Contact id={id} lang={lang} />
                <p>
                  {p(
                    prep.ally
                      ? ['Договорённость подтверждена.', 'Agreement confirmed.']
                      : severe(run)
                        ? [
                            'Покинул место встречи.',
                            'Has left the meeting point.',
                          ]
                        : [
                            'Ждёт на месте встречи.',
                            'Waiting at the meeting point.',
                          ],
                  )}
                </p>
                {prep.ally && prep.stock && !run.decision && (
                  <>
                    <p>
                      {p([
                        'Запас можно передать людям на месте или оставить своей смене. Передача усиливает поддержку, но расходует весь найденный запас.',
                        'You can give the reserve to the people here or keep it for your shift. Sharing builds support but uses the entire reserve.',
                      ])}
                    </p>
                    <div className="mission-buttons">
                      <button
                        className="outline"
                        data-testid="field-share"
                        onClick={() =>
                          update({ type: 'decide', decision: 'share' })
                        }
                      >
                        {p(['Передать запас', 'Share the reserve'])}
                      </button>
                      <button
                        className="outline"
                        onClick={() =>
                          update({ type: 'decide', decision: 'retain' })
                        }
                      >
                        {p(['Оставить своей смене', 'Keep for the shift'])}
                      </button>
                    </div>
                  </>
                )}
                {run.decision && (
                  <p role="status">
                    {p(
                      prep.shared
                        ? ['Запас передан.', 'Reserve shared.']
                        : [
                            'Запас оставлен своей смене.',
                            'Reserve kept for your shift.',
                          ],
                    )}
                  </p>
                )}
              </section>
            )}
            {section === 'archive' && (
              <section className="mission-panel">
                <h2>{p(['Эфир', 'Radio'])}</h2>
                {run.radio ? (
                  <p>{p(data.radio)}</p>
                ) : (
                  <MissionAction
                    id="field-radio"
                    label={p(['Прослушать частоту', 'Listen to the frequency'])}
                    hint={p([
                      '1 ч. Координаты склада.',
                      '1 h. Locate the reserve.',
                    ])}
                    disabled={!left}
                    onClick={() => update({ type: 'radio' })}
                  />
                )}
                <h2>{p(['Найденные документы', 'Recovered records'])}</h2>
                {finds
                  .filter((doc) => doc.reward === 'evidence')
                  .map((doc) => (
                    <article key={doc.title[1]} className="evidence-doc">
                      <h3>{p(doc.title)}</h3>
                      <p>{p(doc.text)}</p>
                    </article>
                  ))}
                {!prep.documents && (
                  <p className="quiet">
                    {p([
                      'Документы ещё не найдены.',
                      'No records recovered yet.',
                    ])}
                  </p>
                )}
              </section>
            )}
            <footer className="campaign-handoff mission-panel">
              <div>
                <h2>{p(data.handoff)}</h2>
                <p className="quiet">
                  {p(
                    left
                      ? [
                          'Завершить разведку и перейти к основной операции.',
                          'End scouting and start the main operation.',
                        ]
                      : [
                          'Окно разведки закрыто. Штаб готов к операции.',
                          'The scouting window has closed. Control is ready for the operation.',
                        ],
                  )}
                </p>
              </div>
              <button
                className="primary"
                data-testid="field-handoff"
                onClick={() => update({ type: 'handoff' })}
              >
                {p(['Начать операцию', 'Start the operation'])}
              </button>
            </footer>
          </>
        )}
      </div>
    </main>
  )
}

function Contact({ id, lang }: { id: MissionId; lang: Language }) {
  const data = campaigns[id]
  return (
    <div className="campaign-contact">
      <img
        alt=""
        width="56"
        height="66"
        src={
          data.portrait === undefined
            ? fieldArt(id, 'contact')
            : `${import.meta.env.BASE_URL}media/missions/resident-${data.portrait}.webp`
        }
      />
      <div>
        <h2>{local(lang, data.contact)}</h2>
        <p>{local(lang, data.role)}</p>
      </div>
    </div>
  )
}

function Location({
  id,
  lang,
  run,
  selected,
  update,
}: {
  id: MissionId
  lang: Language
  run: Expedition
  selected: number
  update: Dispatch
}) {
  const data = campaigns[id]
  const place = data.places[selected]
  const road = travelOptions(data, run, selected)[0]
  const here = run.place === selected
  const timeLeft = windowHours[run.difficulty] - run.hour
  const tool = discoveries(data, run).some((item) => item.reward === 'tool')
  const [result, setResult] = useState<string>()
  const p = (pair: Copy) => local(lang, pair)
  return (
    <section className="mission-panel campaign-location">
      <div className="campaign-location-scene">
        <img
          className={`campaign-location-art ${night(run) ? 'night' : ''}`}
          src={fieldArt(id, String(selected))}
          alt=""
          width="620"
          height="412"
          fetchPriority="high"
        />
        {here &&
          place.zones.map((zone, i) => {
            const [x, y] = inspectionPoints[id][selected][i]
            const key = findKey(selected, i)
            return (
              <a
                key={key}
                href={`#inspection-${key}`}
                style={{ left: `${x}%`, top: `${y}%` }}
                className="campaign-inspection"
                aria-label={p(zone.title)}
              >
                <Icon
                  name={
                    run.finds.includes(key)
                      ? 'check'
                      : zone.reward === 'contact'
                        ? 'trust'
                        : zone.reward === 'evidence'
                          ? 'book'
                          : 'parts'
                  }
                />
              </a>
            )
          })}
      </div>
      <h2>{p(place.title)}</h2>
      <p>{p(place.detail)}</p>
      {!here && road && (
        <MissionAction
          id="field-travel"
          label={p(
            road.blocked
              ? ['Маршрут перекрыт', 'Route closed']
              : ['Идти сюда', 'Travel here'],
          )}
          hint={`${road.distance} ${p(['м', 'm'])} · ${road.hours} ${unit(lang)} · ${p(['риск', 'risk'])} ${road.risk}/2`}
          disabled={road.blocked || road.hours > timeLeft}
          onClick={() => {
            setResult(undefined)
            update({ type: 'travel', to: selected })
          }}
        />
      )}
      {!here && !road && (
        <p className="quiet">
          {p([
            'Прямого перехода отсюда нет.',
            'There is no direct route from here.',
          ])}
        </p>
      )}
      {here &&
        place.zones.map((zone, i) => {
          const key = findKey(selected, i)
          const found = run.finds.includes(key)
          const hint: Copy = found
            ? ['Осмотрено', 'Examined']
            : zone.reward === 'contact' && severe(run)
              ? ['Время встречи прошло.', 'The meeting window has closed.']
              : zone.reward === 'supply' && !tool
                ? [
                    'Нужен инструмент с исходной точки.',
                    'Requires the tool from your starting point.',
                  ]
                : [`${zone.hours} ч`, `${zone.hours} h`]
          const disabled =
            found ||
            (zone.hours ?? 1) > timeLeft ||
            (zone.reward === 'contact' && severe(run)) ||
            (zone.reward === 'supply' && !tool)
          return (
            <div
              key={key}
              id={`inspection-${key}`}
              className="campaign-zone"
              tabIndex={-1}
            >
              <MissionAction
                id={`field-search-${i}`}
                label={p(zone.title)}
                hint={p(hint)}
                disabled={disabled}
                onClick={() => {
                  update({ type: 'search', zone: i })
                  setResult(key)
                }}
              />
              {found && (
                <p
                  className="quiet"
                  role={result === key ? 'status' : undefined}
                >
                  {p(zone.text)}
                </p>
              )}
            </div>
          )
        })}
      {here && selected === 0 && run.exposure > 0 && !run.rest && (
        <MissionAction
          id="field-rest"
          label={p(['Передохнуть', 'Catch your breath'])}
          hint={p([
            '2 ч. Снимает до 4 единиц нагрузки.',
            '2 h. Removes up to four strain.',
          ])}
          disabled={timeLeft < 2}
          onClick={() => update({ type: 'rest' })}
        />
      )}
    </section>
  )
}

function Journal({
  id,
  lang,
  run,
}: {
  id: MissionId
  lang: Language
  run: Expedition
}) {
  const data = campaigns[id]
  const prep = preparation(id, run)
  const p = (pair: Copy) => local(lang, pair)
  const ready =
    prep.ally ||
    prep.stock ||
    prep.shared ||
    prep.installed ||
    prep.documents > 0
  const rows: { category: Copy; description: Copy; status: string }[] = [
    {
      category: ['Основное', 'Main'],
      description: data.handoff,
      status: stat(lang, false),
    },
    {
      category: ['Срочное', 'Urgent'],
      description: [
        'Встретиться до закрытия проходов.',
        'Meet your contact before roads close.',
      ],
      status: prep.ally
        ? stat(lang, true)
        : severe(run)
          ? p(['Просрочено', 'Missed'])
          : stat(lang, false),
    },
    {
      category: ['Личное', 'Personal'],
      description: data.role,
      status: stat(lang, prep.ally),
    },
    {
      category: ['Дополнительное', 'Optional'],
      description: [
        'Найти инструмент и вскрыть резерв. Склад раскрывает эфир или документ.',
        'Recover a tool and open the reserve. Radio or a document reveals its location.',
      ],
      status: stat(lang, prep.stock || prep.shared || prep.installed),
    },
    {
      category: ['Исследование', 'Exploration'],
      description: [
        'Проверить все доступные участки на карте.',
        'Survey every available location on the map.',
      ],
      status: `${run.visited.length}/${data.places.length}`,
    },
    {
      category: ['Выживание', 'Survival'],
      description: [
        'Подготовить операцию. Запас, документы или поддержка позволяют уйти с результатом.',
        'Prepare the operation. Leave with supplies, records or support.',
      ],
      status: stat(lang, ready),
    },
  ]
  if (prep.documents)
    rows.push({
      category: ['Скрытое', 'Hidden'],
      description: [
        'Найти дополнительные записи для итогового доклада.',
        'Recover additional records for the final report.',
      ],
      status: `${prep.documents}/2`,
    })
  return (
    <section className="mission-panel">
      <h2>{p(sections.journal)}</h2>
      <dl className="campaign-objectives">
        {rows.map((entry) => (
          <div key={entry.category[1]}>
            <dt>
              {p(entry.category)} <small>{entry.status}</small>
            </dt>
            <dd>{p(entry.description)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
