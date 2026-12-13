import { useState } from 'react'
import { art, local, type Ending, type MissionId } from '../missions/core'
import type { Language } from '../ui/strings'
import { campaigns, fieldArt, installations } from './data'
import { discoveries, preparation, type Expedition } from './expedition'
import { recordCampaign } from './records'

export function CampaignReport({
  id,
  lang,
  run,
  result,
}: {
  id: MissionId
  lang: Language
  run: Expedition
  result: Ending
}) {
  const data = campaigns[id]
  const prep = preparation(id, run)
  const finds = discoveries(data, run)
  const [recordError, setRecordError] = useState(false)
  const report = {
    seed: run.seed,
    title: result.title,
    success: result.success,
    difficulty: run.difficulty,
    visited: run.visited.length,
    finds: finds.length,
  }

  return (
    <section
      className="campaign-report"
      ref={(node) => {
        if (node) {
          const failed = !recordCampaign(id, report)
          if (failed !== recordError) setRecordError(failed)
        }
      }}
    >
      <img src={result.success ? fieldArt(id, 'relief') : art(id)} alt="" />
      <h3>{local(lang, ['Полевой отчёт', 'Field report'])}</h3>
      <p>
        {local(lang, ['В разведке', 'Time in the field'])} {run.hour}{' '}
        {local(lang, ['ч', 'h'])} · {local(lang, ['Посещено', 'Visited'])}{' '}
        {run.visited.length}/{data.places.length} ·{' '}
        {local(lang, ['Документы', 'Records'])} {prep.documents}
      </p>
      <p>
        {run.visited
          .map((place) => local(lang, data.places[place].title))
          .join(' / ')}
      </p>
      {prep.ally && result.success && <p>{local(lang, data.pact)}</p>}
      {prep.ally && !result.success && (
        <p>
          {local(lang, [
            'Переданные записи остались в штабе. Судьбу связного после операции подтвердить не удалось.',
            'Control has the records. The contact’s fate after the operation could not be confirmed.',
          ])}
        </p>
      )}
      {prep.stock && result.success && <p>{local(lang, data.cache)}</p>}
      {prep.installed && (
        <p>
          {local(lang, ['Подготовка убежища', 'Base preparation'])} ·{' '}
          {local(lang, installations[id])}
        </p>
      )}
      <p>
        {local(
          lang,
          result.success
            ? prep.ally && prep.documents >= 2
              ? ['Оценка · полный отчёт', 'Assessment · full report']
              : [
                  'Оценка · операция выполнена',
                  'Assessment · operation complete',
                ]
            : [
                'Оценка · операция прервана',
                'Assessment · operation interrupted',
              ],
        )}
      </p>
      {prep.shared && (
        <p>
          {local(lang, [
            'Запас передан местной группе перед операцией.',
            'The reserve went to the local group before the operation.',
          ])}
        </p>
      )}
      {run.visited.length === data.places.length && (
        <p>
          {local(lang, [
            'Достижение «Весь район»',
            'Achievement “Whole district”',
          ])}
        </p>
      )}
      {prep.documents >= 2 && (
        <p>
          {local(lang, [
            'Достижение «Два источника»',
            'Achievement “Two sources”',
          ])}
        </p>
      )}
      {recordError && (
        <p role="status" className="danger">
          {local(lang, [
            'Отчёт не сохранился.',
            'The report could not be saved.',
          ])}
        </p>
      )}
    </section>
  )
}
