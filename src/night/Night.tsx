import { useEffect, useRef, useState } from 'react'
import { CRISES } from '../content'
import { availableSupplies, lossReason, type State } from '../engine'
import { SCENARIO_STORIES, SCENARIOS, type ScenarioId } from '../scenarios'
import { dispatchAudio as sound } from '../ui/audio'
import {
  Inspect,
  ForecastComparison,
  compareForecast,
  lineName,
  type OperationProps,
} from '../ui/Operation'
import type { Selection } from '../ui/GridMap'
import { t } from '../ui/strings'
import { stations } from './Calls'
import { Scene } from './Scene'
import { plans, ready, sequence } from './puzzles'
import { interact, type Act } from './state'
import { Messages, Photo } from './Messages'
import './night.css'

type Props = OperationProps & { motion: boolean; update: (next: State) => void }
export default function Night(props: Props) {
  const {
    state,
    lang,
    forecast: f,
    trial,
    onOp,
    onCommit,
    onSettings,
    onMenu,
    onChoice,
    onUndo,
    update,
    motion,
  } = props
  const night = state.night!,
    id = state.scenario as ScenarioId,
    ch = state.chapter,
    s = night.stages[ch]
  const story = SCENARIO_STORIES[id],
    objective = story[ch],
    site = objective.site,
    p = plans[id][ch]
  const ru = lang === 'ru',
    tr = (a: string, b: string) => (ru ? a : b)
  const [view, setView] = useState(
    s.installed && !s.done ? 'panel' : s.done ? 'city' : 'desk',
  )
  const [pane, setPane] = useState(s.read ? '' : 'chat'),
    [focus, setFocus] = useState(''),
    [msg, say] = useState('')
  const [quality, setQuality] = useState(() => {
    try {
      return Math.min(
        2,
        Math.max(
          0,
          parseInt(localStorage.getItem('b72.quality') ?? '1', 10) || 0,
        ),
      )
    } catch {
      return 1
    }
  })
  const [channel, setChannel] = useState('site')
  const [picked, pick] = useState('')
  const [tour, visit] = useState<ScenarioId>(site)
  const [back, remember] = useState('room')
  const [tab, setTab] = useState('nodes')

  const power = f.powered.includes(site),
    sup = availableSupplies(state),
    count = state.sectorStats[site],
    remaining = (ch + 1) * 6 - state.turn,
    need = Math.max(0, 5 - count)
  const node = (key: string) =>
    state.nodes.find((n) => n.id === key)?.name[lang] ?? key
  const unread = state.turn - night.seen + Number(!s.read)
  const city = view === 'city',
    desk = view === 'desk',
    item = view.startsWith('item'),
    panel = view === 'panel'
  const annex = view === 'annex',
    yard = {
      hospital: tr('Больничный двор', 'Hospital yard'),
      water: tr('Пульт резервуаров', 'Reservoir control'),
      radio: tr('Площадка мачты', 'Mast deck'),
    }[site]
  const archive = view === 'archive',
    room = view === 'room',
    found = s.part && s.pin
  const location =
    view === 'tour'
      ? node(tour)
      : annex
        ? yard
        : desk
          ? tr('Диспетчерская', 'Dispatch')
          : city
            ? tr('Город', 'City')
            : item
              ? tr('Верстак', 'Workbench')
              : panel
                ? p.name[lang]
                : archive
                  ? tr('Мастерская и архив', 'Workshop & archive')
                  : p.room[lang]
  const pin = tr('Штифт', 'Pin'),
    kit = tr('Узел в сборе', 'Assembly'),
    part = p.part[lang]
  const done = ready(p, s.values)
  const steps = 'steps' in p ? p.steps : undefined
  const labels: Record<string, string> = {}
  const controls = p.labels.map((name, i) => {
    const v = s.values[i]
    if (steps) return name
    if (p.kind === 'dish')
      return i === 0 ? 'NESW'[v] : i === 2 ? (v ? '○' : '⊗') : '↑ ' + v
    if (p.kind === 'gears') return name + ' ' + ['—', '↻', '↺'][v]
    if (p.kind === 'pipes')
      return [
        ['│', '─', '│', '─'],
        ['┬', '┤', '┴', '├'],
        ['└', '┌', '┐', '┘'],
      ][i][v]
    if (['piston', 'pressure'].includes(p.kind)) return name
    return name + ' · ' + v
  })
  if (desk || room || archive)
    Object.assign(labels, {
      lamp: s.lamp ? tr('Погасить', 'Lamp off') : tr('Лампа', 'Lamp'),
      drawer: s.drawer ? tr('Задвинуть', 'Close drawer') : tr('Ящик', 'Drawer'),
      note: tr('Записка', 'Note'),
    })
  if (desk)
    Object.assign(labels, {
      chat: tr('Терминал', 'Terminal'),
      radioSet: tr('Приёмник', 'Receiver'),
      clock: tr('Часы', 'Clock'),
      key0: 'I',
      key1: 'II',
      key2: 'III',
    })
  if (room || archive) {
    if (room)
      Object.assign(labels, {
        annex: yard,
        machine: p.name[lang],
        archive: tr('Мастерская', 'Workshop'),
      })
    if (s.drawer && !s.part) labels.part = part
    if (archive && !s.pin) labels.pin = pin
  }
  if (annex && s.relay !== 7)
    for (let i = 0; i < 3; i++)
      labels['lever' + i] =
        ['I', 'II', 'III'][i] + (s.relay & (1 << i) ? ' ●' : ' ○')
  if (panel) {
    if (!s.installed) labels.install = tr('Гнездо', 'Socket')
    else if (!s.done) {
      controls.forEach((v, i) => (labels['dial' + i] = v))
      labels.finish = tr('Пуск', 'Engage')
    }
  }
  if (view === 'tour')
    Object.assign(labels, {
      lamp: tr('Лампа', 'Lamp'),
      machine: tr('Проверить сеть', 'Check grid'),
    })
  if (city) {
    state.nodes.forEach((n) => (labels[n.id] = n.name[lang]))
    state.lines.forEach((l) => (labels[l.id] = lineName(l, state.nodes, lang)))
  }
  function act(a: Act) {
    const next = interact(state, a)
    if (next !== state) update(next)
    return next
  }
  function go(to: string, panel = '') {
    setView(to)
    setPane(panel)
    setFocus('')
    say('')
    sound.mechanical(124)
  }
  function open(name: string) {
    if (name === 'chat' && s.read && unread) {
      setChannel('log')
      act('seen')
    }
    setPane(name === pane ? '' : name)
    say('')
    sound.play('select')
  }
  function locate(a: Selection) {
    setFocus(a.id)
    setView('city')
    setPane('inspect')
    props.setSelection(a)
    say('')
  }
  function target() {
    act('read')
    go('city')
    setFocus(site)
  }
  function previous() {
    if (trial) {
      props.onCancelPreview()
      return
    }
    if (pane && !item) {
      setPane('')
      return
    }
    if (item) {
      go(back)
      return
    }
    if (focus) {
      setFocus('')
      return
    }
    go(
      panel || archive || annex
        ? 'room'
        : room || view === 'tour'
          ? 'city'
          : 'desk',
    )
  }
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]'))
        previous()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  })
  useEffect(() => {
    sound.scene(
      city
        ? 'whiteout'
        : desk
          ? 'signal'
          : site === 'hospital'
            ? 'shelter'
            : site === 'radio'
              ? 'signal'
              : 'power',
    )
    const timer = setInterval(
      () => {
        if (!document.hidden && !city && !desk)
          sound.mechanical(
            site === 'water' ? 790 : power ? 97 : 330,
            Math.sin(performance.now() / 710) * 0.67,
            0.31,
            true,
          )
      },
      site === 'water' ? 1830 : 3200,
    )
    return () => {
      clearInterval(timer)
      sound.scene(null)
    }
  }, [view, site, power, city, desk])
  const previousSound = useRef({ unread, power })
  useEffect(() => {
    const before = previousSound.current
    if (unread > before.unread) sound.play('radio')
    if (before.power !== power) {
      sound.mechanical(
        power ? 68 : 159,
        site === 'water' ? -0.42 : 0.4,
        0.92,
        true,
      )
      sound.play(power ? 'repair' : 'fault')
    }
    previousSound.current = { unread, power }
  }, [power, site, unread])
  useEffect(() => {
    if (msg) {
      const handle = setTimeout(() => say(''), 4200)
      return () => clearTimeout(handle)
    }
  }, [msg])
  function choose(key: string) {
    sound.mechanical(
      key === 'drawer' ? 119 : key === 'part' || key === 'pin' ? 604 : 184,
      key === 'drawer' ? -0.6 : key === 'pin' ? 0.6 : 0,
      key === 'drawer' ? 0.44 : 0.15,
    )
    if (city) {
      const line = state.lines.some((l) => l.id === key)
      if (!s.read) act('read')
      if (key === site && focus === key) {
        go('room')
        return
      }
      if (!s.done) {
        setFocus(key)
        setPane('')
        return
      }
      locate({ type: line ? 'line' : 'node', id: key })
      return
    }
    if (key === 'chat') {
      open('chat')
      return
    }
    if (key === 'radioSet' || key === 'clock') {
      setFocus(key === focus ? '' : key)
      sound.play('radio')
      say(
        key === 'clock'
          ? state.turn * 3 + ' / 72'
          : tr('Дежурный канал · 72', 'Duty channel · 72'),
      )
      return
    }
    if (key === 'note') {
      act('note')
      setPane('note')
      return
    }
    if (key === 'machine') {
      if (view === 'tour') {
        go('city')
        setFocus(tour)
      } else go('panel')
      return
    }
    if (key === 'annex') {
      go('annex')
      return
    }
    if (key.startsWith('lever')) {
      const next = act(6 + Number(key.at(-1)))
      if (next.night!.stages[ch].relay === 7) sound.play('repair')
      return
    }
    if (key === 'archive') {
      go('archive')
      return
    }
    if (key === 'pin' || key === 'part') {
      act(key)
      say('+ ' + labels[key])
      sound.play('repair')
      return
    }
    if (key === 'lamp' || key === 'drawer') {
      act(key)
      return
    }
    if (key.startsWith('key')) {
      if (!s.lamp) {
        say(tr('Под лампой есть надпись.', 'Look under the lamp.'))
        return
      }
      const result = act(3 + Number(key.at(-1)))
      if (result.night!.stages[ch].secret === 3)
        say(tr('Запас найден. Откройте сумку.', 'Spare found. Open your bag.'))
      return
    }
    if (key === 'install') {
      if (!s.built || picked !== 'kit') {
        say(
          tr(
            'Нужен узел в сборе. Выберите его в сумке.',
            'Select the complete assembly in your bag.',
          ),
        )
        return
      }
      act('install')
      pick('')
      sound.play('repair')
      return
    }
    if (key.startsWith('dial')) {
      const i = Number(key.at(-1)),
        next = act(i)
      sound.mechanical(
        [375, 211, 630][i],
        (i - 1) * 0.65,
        p.kind === 'code' && i === 1 ? 0.54 : 0.17,
      )
      if (steps && !next.night!.stages[ch].values[0])
        say(
          tr(
            'Защёлка вернулась в начало. Проверьте порядок.',
            'Latch reset. Check the order.',
          ),
        )
      else if (p.kind === 'dish' && !s.values[2] && i !== 2)
        say(tr('Тормоз зажат.', 'Brake engaged.'))
      else say('')
      return
    }
    if (key === 'finish') {
      if (!done) {
        say(
          tr(
            'Стопор не входит. Сверьте показания со схемой.',
            'Pin blocked. Compare the readings with the diagram.',
          ),
        )
        sound.play('fault')
        return
      }
      act('finish')
      sound.play('start')
      say(tr('Фиксатор встал на место.', 'Latch engaged.'))
    }
  }
  const names: Record<string, string> = {
    settings: t(lang, 'settings'),
    quality: tr('Графика и управление', 'Graphics and controls'),
    undo: tr('Отменить приказ', 'Undo order'),
    back: tr('Назад', 'Back'),
  }
  const btn = (
    key: string,
    label: string,
    fn = () => choose(key),
    accent = false,
    disabled = false,
  ) => (
    <button
      title={names[key]}
      aria-label={names[key]}
      type="button"
      className={accent ? 'primary' : 'n-button'}
      data-testid={'n-' + key}
      key={key}
      onClick={fn}
      disabled={disabled}
    >
      {label}
    </button>
  )
  const link = (key: string, label: string) => btn(key, label, () => open(key))
  const progress = (
    <div data-testid="scenario-objective">
      {node(site)} · {Math.min(count, 5)}/5 ·{' '}
      {tr('осталось смен', 'shifts left')} {remaining}
      {need > remaining ? (
        <p className="danger">
          {tr(
            'Квота недостижима. Сохраните город до следующего этапа.',
            'Quota missed. Keep the city running.',
          )}
        </p>
      ) : need === remaining && need > 0 ? (
        <p>
          {tr(
            'Нужна каждая оставшаяся смена.',
            'Every remaining shift counts.',
          )}
        </p>
      ) : null}
    </div>
  )
  const clue = (
    <>
      <h3>{p.name[lang]}</h3>
      <div className="n-blueprint">{p.marks}</div>
      <p>{p.clue[lang]}</p>
    </>
  )
  const advice = annex
    ? tr('Отсек с запасным крепежом.', 'Spare fastener bay.')
    : !s.read
      ? tr(
          'Откройте связь и отметьте вызов на карте.',
          'Open messages and locate the call.',
        )
      : s.done
        ? power
          ? tr(
              'Питание в прогнозе. Подтвердите смену для зачёта.',
              'Power forecast. End shift to count it.',
            )
          : tr(
              'Механизм готов. Проверьте сеть и подайте питание.',
              'Mechanism ready. Check the grid and supply power.',
            )
        : desk
          ? tr('Перейдите в город.', 'Open the city.')
          : city
            ? tr(
                'Выберите здание цели и войдите внутрь.',
                'Select and enter the target.',
              )
            : !s.part
              ? tr(
                  'Осмотрите ящик под верстаком.',
                  'Check the drawer under the bench.',
                )
              : !s.pin
                ? tr(
                    'В мастерской есть запасной крепёж.',
                    'Look for a fastener in the workshop.',
                  )
                : !s.built
                  ? tr(
                      'Соедините находки в сумке.',
                      'Combine the parts in your bag.',
                    )
                  : !s.installed
                    ? tr(
                        'Выберите узел в сумке и нажмите на гнездо.',
                        'Select the assembly and use the socket.',
                      )
                    : tr('Сверьте прибор со схемой.', 'Match the diagram.')
  const inspect = (key: string) => {
    if (!item) remember(view)
    go(key === 'pin' ? 'itemPin' : 'itemPart', 'bag')
    pick(key)
  }
  const crisis = CRISES[state.crisis]
  const issue = lossReason(state, f)
  const hints = [
    tr('Взгляните на записку около лампы.', 'Look by the lamp.'),
    p.clue[lang],
    p.hint[lang],
    tr(
      'После сброса нажмите по порядку (слева направо, 1–3) ',
      'After reset press in order (left to right, 1–3) ',
    ) +
      sequence(p)
        .map((i) => i + 1)
        .join(' → '),
  ]
  const heading = tr('Задача', 'Objective')
  return (
    <main className="night">
      <header>
        <b>B–72</b>
        <span>
          {state.turn * 3}/72 {tr('ч', 'h')} · {ch + 1}/4
        </span>
        <span>
          ⚡{' '}
          <b data-testid="resource-energy">
            {f.supplied} / {f.demand}
          </b>
        </span>
        <span>
          {t(lang, 'fuel')} {sup.fuel} → {f.fuel}
        </span>
        <span>
          {t(lang, 'parts')} {sup.parts}
        </span>
        <span>
          {t(lang, 'actions')} {sup.actions}
        </span>
        <span>
          {t(lang, 'stability')}{' '}
          <b data-testid="resource-stability">{state.stability}%</b>
        </span>
        {btn('settings', '⚙', onSettings)}
        {btn('menu', t(lang, 'menu'), onMenu)}
      </header>
      <div className="n-stage">
        <section className="n-world">
          <Scene
            state={state}
            lang={lang}
            site={view === 'tour' ? tour : site}
            stage={s}
            puzzle={p}
            forecast={f}
            view={view}
            motion={motion}
            focus={focus}
            labels={labels}
            choose={choose}
            quality={quality}
          />
          <div className="n-place">{location}</div>
          <div className="n-actions">
            {view === 'tour' && (
              <span>
                {node(tour)} ·{' '}
                {f.powered.includes(tour)
                  ? t(lang, 'online')
                  : t(lang, 'offline')}
              </span>
            )}
            {msg && <p role="status">{msg}</p>}
            {city && focus && (
              <div>
                {btn('overview', '← ' + tr('Общий вид', 'Overview'), () => {
                  setFocus('')
                  setPane('')
                })}
                {focus === site ? (
                  btn(
                    'enter',
                    tr('Войти · ', 'Enter · ') + p.room[lang],
                    () => go('room'),
                    true,
                  )
                ) : ['water', 'hospital', 'radio'].includes(focus) ? (
                  btn(
                    'visit',
                    tr('Осмотреть · ', 'Explore · ') + node(focus),
                    () => {
                      visit(focus as ScenarioId)
                      go('tour')
                    },
                    true,
                  )
                ) : (
                  <span>{labels[focus]}</span>
                )}
              </div>
            )}
            {city && !focus && (
              <div>
                {btn('target', '⌖ ' + node(site), target, true)}
                {link('list', tr('Объекты и линии', 'Sites & lines'))}
              </div>
            )}
            {!city && !item && (
              <div>
                {!desk &&
                  btn('back', '←', () =>
                    go(panel || archive || annex ? 'room' : 'city'),
                  )}
                {Object.entries(labels).map(([key, label]) =>
                  btn(
                    key,
                    label,
                    undefined,
                    ['machine', 'part', 'pin', 'finish', 'install'].includes(
                      key,
                    ),
                  ),
                )}
                {desk && s.lamp && (
                  <span>
                    {'●'.repeat(s.secret)}
                    {'○'.repeat(3 - s.secret)}
                  </span>
                )}
                {panel &&
                  s.done &&
                  btn(
                    'result',
                    tr('К оборудованию', 'View equipment'),
                    () => go('room'),
                    true,
                  )}
              </div>
            )}
          </div>
        </section>
        <aside className="n-side" key={trial ? 'trial' : pane || view}>
          {pane === 'chat' && <div>{progress}</div>}
          {pane && !trial && (
            <button
              className="n-close"
              aria-label={t(lang, 'close')}
              onClick={previous}
            >
              ×
            </button>
          )}
          {trial ? (
            <ForecastComparison
              trial={trial}
              state={state}
              forecast={f}
              lang={lang}
              changes={compareForecast(state, f, trial)}
              locate={(a) => {
                props.onCancelPreview()
                locate(a)
              }}
              apply={() => onOp(trial.op)}
              close={props.onCancelPreview}
            />
          ) : pane === 'chat' ? (
            <Messages
              {...{ state, lang, channel, setChannel, act, target, clue, site }}
            />
          ) : pane === 'journal' ? (
            <>
              <h3>{t(lang, 'journal')}</h3>
              <small>
                {72 - 3 * state.turn} {tr('ч до помощи', 'h until rescue')} ·{' '}
                {night.stages.filter((x) => x.done).length}/4
              </small>
              {story.map((o, i) => (
                <details key={i} open={i === ch}>
                  <summary>
                    {i < ch
                      ? state.scenarioMilestones! & (1 << i)
                        ? '✓'
                        : '×'
                      : i === ch
                        ? '◉'
                        : '○'}{' '}
                    {o.title[lang]}
                  </summary>
                  {i <= ch && (
                    <>
                      <p>{o.brief[lang]}</p>
                      <Photo site={o.site} ru={ru} />
                      <p>{plans[id][i].call[lang]}</p>
                      {night.stages[i].done && (
                        <p>
                          {tr('Положение при пуске', 'At start')} ·{' '}
                          {'steps' in plans[id][i]
                            ? sequence(plans[id][i])
                                .map((x) => plans[id][i].labels[x])
                                .join(' → ')
                            : night.stages[i].values.join(' / ')}
                        </p>
                      )}
                      {(night.stages[i].note || night.stages[i].pinned) && (
                        <>
                          <div className="n-blueprint">
                            {plans[id][i].marks}
                          </div>
                          <p>{plans[id][i].clue[lang]}</p>
                        </>
                      )}
                      <p>
                        {plans[id][i].name[lang]} ·{' '}
                        {night.stages[i].done ? '✓' : '○'} ·{' '}
                        {night.history
                          .slice(i * 6, i * 6 + 6)
                          .map((row) => (row.includes(o.site) ? '●' : '○'))
                          .join(' ')}
                      </p>
                    </>
                  )}
                </details>
              ))}
              {progress}
              <p>{advice}</p>
              {[
                s.read,
                s.part,
                s.pin,
                s.built,
                s.installed,
                s.done,
                power,
                count >= 5,
              ].map((ok, i) => (
                <span key={i}>
                  {ok ? '✓' : '○'}{' '}
                  {
                    [
                      tr('Вызов', 'Call'),
                      part,
                      pin,
                      kit,
                      tr('Монтаж', 'Install'),
                      p.name[lang],
                      tr('Прогноз питания', 'Power forecast'),
                      '5/6',
                    ][i]
                  }
                </span>
              ))}
              {state.decisions.concat(state.log).map((x, i) => (
                <p key={i}>{x[lang]}</p>
              ))}
            </>
          ) : pane === 'note' ? (
            <>
              {clue}
              <p>
                {tr(
                  'На обороте — «Три клавиши на столе диспетчера. Включи лампу».',
                  'On the back — “Three dispatch keys. Switch on the lamp.”',
                )}
              </p>
              {s.lamp && <b>III · I · II</b>}
            </>
          ) : pane === 'bag' ? (
            <>
              <h3>{tr('Ящик инструментов', 'Toolbox')}</h3>
              <p>
                {tr(
                  'Выберите предмет. Вращайте и приближайте его.',
                  'Select an item. Drag to rotate and zoom in.',
                )}
              </p>
              {!s.pin && !s.part && <p>{advice}</p>}
              {s.installed ? (
                <p>
                  ✓ {kit} · {p.name[lang]}
                </p>
              ) : s.built ? (
                btn('kit', kit, () => inspect('kit'), true)
              ) : (
                <>
                  {s.part && btn('bagpart', part, () => inspect('part'))}
                  {s.pin && btn('bagpin', pin, () => inspect('pin'))}
                  {found &&
                    btn(
                      'build',
                      part + ' + ' + pin,
                      () => {
                        act('build')
                        inspect('kit')
                      },
                      true,
                    )}
                </>
              )}
              {item && picked && (
                <>
                  <small>
                    {picked === 'pin' ? pin : picked === 'kit' ? kit : part} ·
                    B–72
                  </small>
                  {btn(
                    'use',
                    tr('К гнезду', 'To socket'),
                    () => {
                      if (picked !== 'kit')
                        say(
                          tr(
                            'Отдельно не крепится. Соедините со второй деталью.',
                            'Loose fit. Combine with the other part.',
                          ),
                        )
                      else go('panel')
                    },
                    true,
                  )}
                </>
              )}
              {s.secret === 3 &&
                (s.gift ? (
                  <p>✓ +1 {t(lang, 'parts')}</p>
                ) : state.undoStack.length ? (
                  <p>
                    {tr(
                      'Передайте запас в начале смены.',
                      'Hand over at shift start.',
                    )}
                  </p>
                ) : (
                  btn(
                    'gift',
                    tr(
                      'Передать бригаде · +1 деталь',
                      'Give to crew · +1 part',
                    ),
                    () => act('gift'),
                  )
                ))}
            </>
          ) : pane === 'list' ? (
            <>
              <h3>{tr('Сеть', 'Grid')}</h3>
              <div className="n-row">
                {btn('nodes', tr('Узлы', 'Sites'), () => setTab('nodes'))}
                {btn('lines', tr('Линии', 'Lines'), () => setTab('lines'))}
              </div>
              {(tab === 'nodes' ? state.nodes : state.lines).map((n) =>
                btn(
                  'select-' + n.id,
                  (n.damaged
                    ? '× '
                    : 'enabled' in n
                      ? n.enabled
                        ? '● '
                        : '○ '
                      : f.powered.includes(n.id)
                        ? '⚡ '
                        : '') + labels[n.id],
                  () =>
                    s.done
                      ? locate({
                          type: 'kind' in n ? 'node' : 'line',
                          id: n.id,
                        })
                      : choose(n.id),
                ),
              )}
            </>
          ) : pane === 'inspect' && s.done ? (
            <>
              {link('list', tr('Другой объект', 'Other site'))}
              <Inspect {...props} locate={locate} />
            </>
          ) : pane === 'quality' ? (
            <>
              <h3>{tr('Графика', 'Graphics')}</h3>
              {[
                tr('Низкое', 'Low'),
                tr('Среднее', 'Medium'),
                tr('Высокое', 'High'),
              ].map((x, i) =>
                btn('quality' + i, (quality === i ? '✓ ' : '') + x, () => {
                  setQuality(i)
                  try {
                    localStorage.setItem('b72.quality', String(i))
                  } catch {
                    /* session only */
                  }
                }),
              )}
              <p>
                {tr(
                  'На карте перетаскивайте для сдвига, с Shift для поворота. Колесо или щипок меняет масштаб. ◎ показывает объекты.',
                  'Drag to pan the map. Shift-drag to rotate. Wheel or pinch to zoom. ◎ reveals objects.',
                )}
              </p>
            </>
          ) : (
            <>
              <div className="n-task">
                <small>
                  {heading} · 0{ch + 1} / 04
                </small>
                <h2>{objective.title[lang]}</h2>
                {progress}
              </div>
              <p>{advice}</p>
              {annex ? (
                <>
                  <h3>{yard}</h3>
                  <div className="n-blueprint">
                    {[1, 2, 4]
                      .map((bit) => (s.relay & bit ? '●' : '○'))
                      .join('   ')}
                  </div>
                  {s.relay === 7 ? (
                    <p>
                      ✓{' '}
                      {tr(
                        'Три реле замкнуты. Штифт у вас.',
                        'All three relays closed. You have the pin.',
                      )}
                    </p>
                  ) : (
                    <p>
                      {tr(
                        'Включите три лампы. Первый рычаг меняет левую пару, второй — правую, третий — только середину. В отсеке лежит штифт.',
                        'Light all lamps to release the pin. First lever flips the left pair, second the right pair, third the middle alone.',
                      )}
                    </p>
                  )}
                </>
              ) : panel && !s.done ? (
                <>
                  <h3>{p.name[lang]}</h3>
                  <div className="n-blueprint">
                    {steps
                      ? s.values[0] + ' / ' + steps.length
                      : p.kind === 'pressure'
                        ? 'A ' + s.values[0] + '  B ' + s.values[1]
                        : p.kind === 'piston'
                          ? '↑ ' + s.values[0]
                          : controls.join('   ')}
                  </div>
                  {!s.installed &&
                    s.built &&
                    picked !== 'kit' &&
                    btn(
                      'fetch',
                      tr('Взять узел из сумки', 'Take assembly from bag'),
                      () => pick('kit'),
                      true,
                    )}
                  {s.installed && (
                    <>
                      {done && (
                        <b>✓ {tr('Можно запускать', 'Ready to engage')}</b>
                      )}
                      {btn(
                        'reset',
                        tr('Сбросить механизм', 'Reset mechanism'),
                        () => act('reset'),
                      )}
                      {s.reply > 0 && (
                        <small>
                          {tr('При пуске приоритет 4', 'On start priority 4')} ·{' '}
                          {node(s.reply === 1 ? site : 'housing')}
                        </small>
                      )}
                    </>
                  )}
                  {(s.note || s.pinned) && clue}
                  {s.installed &&
                    s.hint < 4 &&
                    btn(
                      'hint',
                      tr('Подсказка', 'Hint') + ' ' + (s.hint + 1) + '/4',
                      () => act('hint'),
                    )}
                  {hints.slice(0, s.hint).map((x) => (
                    <p key={x}>{x}</p>
                  ))}
                </>
              ) : s.done ? (
                <>
                  <strong>✓ {p.name[lang]}</strong>
                  <p>
                    {'end' in p && p.end ? p.end[lang] : objective.brief[lang]}
                  </p>
                  {btn(
                    'network',
                    tr('Управление сетью', 'Grid controls'),
                    () => go('city', 'list'),
                    true,
                  )}
                  <h3>{crisis.title[lang]}</h3>
                  <p>{crisis.description[lang]}</p>
                  {btn(
                    'choice',
                    state.choice === null
                      ? tr('Ответить', 'Reply')
                      : crisis.choices[state.choice].label[lang],
                    onChoice,
                  )}
                  {issue && <p className="danger">{issue[lang]}</p>}
                  <Inspect {...props} selection={undefined} locate={locate} />
                </>
              ) : (
                <>
                  <p>{p.call[lang]}</p>
                  <small>{stations[site][+!ru]}</small>
                  {desk &&
                    btn(
                      'locate',
                      tr('Найти на карте', 'Locate on map'),
                      target,
                      true,
                    )}
                  {(room || desk) && (
                    <small>
                      {tr('Запасные отсеки', 'Spare compartments')} · {yard}{' '}
                      {s.relay === 7 ? '✓' : '○'} · {tr('Стол', 'Desk')}{' '}
                      {s.secret === 3 ? '✓' : '○'}
                    </small>
                  )}
                  {s.secret === 3 && !s.gift && (
                    <p>
                      {tr(
                        'В сумке запас для бригады.',
                        'Crew spare in your bag.',
                      )}
                    </p>
                  )}
                  <p>
                    {tr(
                      'Время стоит до конца смены. ◎ покажет активные предметы.',
                      'Time only advances at shift end. ◎ reveals interactive objects.',
                    )}
                  </p>
                </>
              )}
            </>
          )}
        </aside>
      </div>
      <footer>
        <h1>{SCENARIOS[id].title[lang]}</h1>
        {btn('desk', tr('Стол', 'Desk'), () => go('desk'))}
        {btn('city', tr('Город', 'City'), () => go('city'))}
        {link('chat', tr('Связь', 'Radio') + (unread ? ' • ' + unread : ''))}
        {btn('bag', tr('Сумка', 'Bag') + (picked ? ' ●' : ''), () =>
          item ? previous() : open('bag'),
        )}
        {link('journal', t(lang, 'journal'))}
        {link('quality', '◩')}
        {s.done && (
          <>
            {btn('undo', '↶', onUndo, false, !state.undoStack.length)}
            {btn('incident', tr('Сводка', 'Incident'), onChoice)}
            {btn(
              'commit',
              tr('Смена +3 ч', 'Shift +3 h'),
              onCommit,
              true,
              !!trial,
            )}
          </>
        )}
      </footer>
    </main>
  )
}
