import { useState } from 'react'
import { local } from './core'
import {
  clockOffsets,
  evidence,
  formatTime,
  hypotheses,
  signal,
} from './signal'
import { MissionFrame, type MissionProps } from './shared'
import { useMission } from './session'

export default function SignalView(props: MissionProps) {
  const { lang, restart } = props
  const {
    state: s,
    seed,
    act,
    replay,
    saveError,
  } = useMission('signal', signal, restart, props.campaign)
  const [selected, setSelected] = useState<number>()
  const [partner, setPartner] = useState<number>()
  const clues = evidence(seed)
  const clue = selected === undefined ? undefined : clues[selected]
  const canAdjust = s.opened.some((i) => clues[i].recorder)
  return (
    <MissionFrame
      {...props}
      id="signal"
      run={s}
      replay={() => {
        replay()
        setSelected(undefined)
        setPartner(undefined)
      }}
      saveError={saveError}
      clock={`${local(lang, ['Связь', 'Radio'])} ${s.remaining}/11`}
      stats={[
        [
          ['Открытые документы', 'Open files'],
          `${s.opened.length}/${clues.length}`,
        ],
        [
          ['Приложения к докладу', 'Report attachments'],
          `${s.pinned.length}/4`,
        ],
        [['Записей в хронологии', 'Timeline entries'], s.timeline.length],
      ]}
    >
      <section className="mission-panel">
        <h2>{local(lang, ['Архив', 'Archive'])}</h2>
        <p className="quiet">
          {local(lang, [
            'Новый документ или сверка со связистом расходуют 1 деление связи. Чтение и работа с доской расхода не требуют.',
            'Opening a file or cross-checking it by radio costs one signal unit. Reading and working on the board are free.',
          ])}
        </p>
        <div className="evidence-grid">
          {clues.map((item, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={i === selected}
              className="evidence-file"
              data-testid={`signal-open-${i}`}
              onClick={() => {
                act(`open:${i}`)
                setSelected(i)
                setPartner(undefined)
              }}
            >
              <strong>{local(lang, item.title)}</strong>
              <small>
                {s.opened.includes(i)
                  ? local(lang, ['Просмотрено', 'Opened'])
                  : local(lang, ['Закрыто', 'Unopened'])}
              </small>
            </button>
          ))}
        </div>
        {clue && selected !== undefined && s.opened.includes(selected) && (
          <article className="evidence-doc">
            <h3>{local(lang, clue.title)}</h3>
            <p>{local(lang, clue.body)}</p>
            <div className="mission-buttons">
              <button
                className="outline"
                data-testid="signal-pin"
                aria-pressed={s.pinned.includes(selected)}
                disabled={!s.pinned.includes(selected) && s.pinned.length >= 4}
                onClick={() => act(`pin:${selected}`)}
              >
                {s.pinned.includes(selected)
                  ? local(lang, ['Убрать из доклада', 'Remove from report'])
                  : local(lang, ['Приложить к докладу', 'Attach to report'])}
              </button>
              {clue.time !== undefined && (
                <button
                  className="outline"
                  data-testid="signal-time"
                  aria-pressed={s.timeline.includes(selected)}
                  onClick={() => act(`time:${selected}`)}
                >
                  {s.timeline.includes(selected)
                    ? local(lang, [
                        'Убрать из хронологии',
                        'Remove from timeline',
                      ])
                    : local(lang, ['Добавить в хронологию', 'Add to timeline'])}
                </button>
              )}
            </div>
          </article>
        )}
      </section>
      <section className="mission-panel">
        <h2>{local(lang, ['Доска расследования', 'Investigation board'])}</h2>
        <div className="mission-fields">
          <label>
            {local(lang, [
              'Поправка к часам регистратора',
              'Recorder clock correction',
            ])}
            <select
              data-testid="signal-offset"
              disabled={!canAdjust}
              value={s.offset ?? ''}
              onChange={(event) => act(`offset:${event.target.value}`)}
            >
              <option value="" disabled>
                {local(lang, ['Выберите поправку', 'Set correction'])}
              </option>
              {clockOffsets.map((offset) => (
                <option key={offset} value={offset}>
                  {offset > 0 ? '+' : ''}
                  {offset} {local(lang, ['мин', 'min'])}
                </option>
              ))}
            </select>
          </label>
        </div>
        {selected !== undefined &&
          s.opened.includes(selected) &&
          s.opened.length > 1 && (
            <div className="mission-fields">
              <label>
                {local(lang, [
                  'Связать выбранный документ с другим',
                  'Link selected file to another',
                ])}
                <select
                  data-testid="signal-partner"
                  value={partner ?? ''}
                  onChange={(event) => setPartner(Number(event.target.value))}
                >
                  <option value="" disabled>
                    {local(lang, ['Выберите документ', 'Select a file'])}
                  </option>
                  {s.opened
                    .filter((i) => i !== selected)
                    .map((i) => (
                      <option key={i} value={i}>
                        {local(lang, clues[i].title)}
                      </option>
                    ))}
                </select>
              </label>
              <button
                className="outline"
                data-testid="signal-link"
                disabled={partner === undefined}
                onClick={() => act(`link:${selected}:${partner}`)}
              >
                {local(lang, [
                  'Добавить или убрать связь',
                  'Toggle connection',
                ])}
              </button>
            </div>
          )}
        <p className="quiet">
          {local(lang, [
            'Подкрепите три вывода связями между файлами. Уточните часы журнала, сопоставьте журнал с осциллограммой и определите, что произошло раньше пожара.',
            'Link files to support three findings. Establish the log clock, cross-check the log against the trace, and establish what happened before the fire.',
          ])}
        </p>
        {!!s.links.length && (
          <ul className="evidence-links">
            {s.links.map((link) => {
              const [a, b] = link.split(':').map(Number)
              return (
                <li key={link}>
                  {local(lang, clues[a].title)} ↔ {local(lang, clues[b].title)}
                </li>
              )
            })}
          </ul>
        )}
        <div className="evidence-board">
          <div>
            <h3>{local(lang, ['Хронология событий', 'Sequence of events'])}</h3>
            <ol>
              {s.timeline.map((i, order) => {
                const item = clues[i]
                return (
                  <li key={i}>
                    <span>
                      {formatTime(
                        item.time! + (item.recorder ? (s.offset ?? 0) : 0),
                      )}{' '}
                      · {local(lang, item.title)}
                    </span>
                    <button
                      type="button"
                      className="text-button"
                      disabled={!order}
                      data-testid={`signal-up-${i}`}
                      onClick={() => act(`up:${i}`)}
                    >
                      {local(lang, ['Раньше', 'Move earlier'])}
                    </button>
                  </li>
                )
              })}
            </ol>
            {!s.timeline.length && (
              <p className="quiet">
                {local(lang, [
                  'Добавьте записи с отметками времени.',
                  'Add timestamped records.',
                ])}
              </p>
            )}
          </div>
          <div>
            <h3>
              {local(lang, ['Материалы к докладу', 'Report attachments'])}
            </h3>
            <ul>
              {s.pinned.map((i) => (
                <li key={i}>{local(lang, clues[i].title)}</li>
              ))}
            </ul>
            {!s.pinned.length && (
              <p className="quiet">
                {local(lang, [
                  'Приложите до четырёх документов.',
                  'Attach up to four files.',
                ])}
              </p>
            )}
          </div>
        </div>
      </section>
      <section className="mission-panel">
        <h2>{local(lang, ['Доклад штабу', 'Report to command'])}</h2>
        <fieldset className="theory-options">
          <legend>
            {local(lang, ['Версия отключения', 'Outage hypothesis'])}
          </legend>
          {hypotheses.map((item, i) => (
            <label key={i}>
              <input
                type="radio"
                name="mission-theory"
                value={i}
                checked={s.hypothesis === i}
                data-testid={`signal-theory-${i}`}
                onChange={() => act(`theory:${i}`)}
              />
              {local(lang, item)}
            </label>
          ))}
        </fieldset>
        <div className="mission-buttons">
          <button
            className="outline"
            disabled={s.hypothesis === null || s.opened.length < 2}
            onClick={() => act(`check:${s.hypothesis}`)}
          >
            {local(lang, ['Сверить версию по радио', 'Cross-check by radio'])}
          </button>
          <button
            className="primary"
            data-testid="signal-submit"
            disabled={s.hypothesis === null}
            onClick={() => act('submit')}
          >
            {local(lang, ['Передать доклад', 'Transmit report'])}
          </button>
        </div>
      </section>
    </MissionFrame>
  )
}
