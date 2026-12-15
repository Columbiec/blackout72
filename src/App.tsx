import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { ACHIEVEMENTS, CHAPTERS, CRISES, DIFFICULTIES, UPGRADES } from './content'
import { balanceStep, STRATEGIES, type Strategy } from './balance'
import {
  commit, jumpToChapter, newGame, options, perform, predict, rating, requiresChoice, retryChapter, selectUpgrade, undo,
  type Difficulty, type Mode, type Op, type State,
} from './engine'
import { clearGame, exportAnalytics, exportGame, importGame, loadGame, readProfile, recordEvent, saveGame } from './storage'
import { DEMO, isScenario, scenarioOutcome, SCENARIO_STORIES, type ScenarioId } from './scenarios'
import { dispatchAudio, type AudioSettings, type Signal } from './ui/audio'
import type { Selection } from './ui/GridMap'
import { Icon, Logo } from './ui/Icons'
import { ChoiceEffects, IconButton, nodeName, Operation } from './ui/Operation'
import { t, type Key, type Language } from './ui/strings'
import { local, type MissionId } from './missions/core'
import { MissionCatalog } from './missions/shared'
import { CampaignView } from './campaigns/CampaignView'

import { begin } from './night/state'
import { Handover } from './night/Handover'
const Calls=lazy(()=>import('./night/Calls'))
const Night=lazy(()=>import('./night/Night'))
const missionViews = {
  christmas: lazy(() => import('./missions/ChristmasView')),
  power: lazy(() => import('./missions/PowerView')),
  whiteout: lazy(() => import('./missions/WhiteoutView')),
  signal: lazy(() => import('./missions/SignalView')),
  shelter: lazy(() => import('./missions/ShelterView')),
}

type ModalName = 'new'|'settings'|'help'|'achievements'|'about'|'choice'|'upgrade'|'result'|'delete'|'dev'
interface Preferences extends AudioSettings {
  language: Language
  motion: boolean
  contrast: boolean
  scale: number
}
const preferenceKey = 'blackout72.settings'
const keyArt = `${import.meta.env.BASE_URL}media/key-art.webp`
const dev = new URLSearchParams(location.search).has('dev')
const basePreferences: Preferences = {
  language: navigator.language.startsWith('ru') ? 'ru' : 'en',
  motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  contrast: false, scale: 100, music: 22, ambient: 35, effects: 60,
}

function readPreferences(): Preferences {
  try {
    const saved: Partial<Preferences> = JSON.parse(localStorage.getItem(preferenceKey) ?? '{}')
    const validAudio = (value: unknown, fallback: number) => typeof value === 'number' && value >= 0 && value <= 100 ? value : fallback
    return {
      language: saved.language === 'ru' || saved.language === 'en' ? saved.language : basePreferences.language,
      motion: typeof saved.motion === 'boolean' ? saved.motion : basePreferences.motion,
      contrast: saved.contrast === true,
      scale: typeof saved.scale === 'number' && saved.scale >= 90 && saved.scale <= 125 ? saved.scale : basePreferences.scale,
      music: validAudio(saved.music, basePreferences.music),
      ambient: validAudio(saved.ambient, basePreferences.ambient),
      effects: validAudio(saved.effects, basePreferences.effects),
    }
  } catch {
    return basePreferences
  }
}

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

function download(content: string, label: string) {
  const url = URL.createObjectURL(new Blob([content], {type:'application/json'}))
  const link = document.createElement('a')
  link.href = url
  link.download = label
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Modal({title, onClose, closeLabel, children, wide = false}: {
  title: string; onClose?: () => void; closeLabel: string; children: ReactNode; wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const current = dialog.current
    current?.showModal()
    return () => { if (current?.open) current.close() }
  }, [])
  return <dialog ref={dialog} className={`dialog ${wide ? 'wide' : ''}`} aria-labelledby="modal-heading"
    onCancel={event => {
      // A file picker can emit its own bubbling cancel event inside this dialog.
      if (event.target !== event.currentTarget) return
      event.preventDefault()
      onClose?.()
    }}>
    <div className="dialog-heading">
      <h2 id="modal-heading">{title}</h2>
      {onClose && <IconButton label={closeLabel} icon="close" onClick={onClose}/>}
    </div>
    <div className="dialog-body">{children}</div>
  </dialog>
}

function MainMenu({lang, hasSave, onOpen, onContinue, onLanguage, onDemo, onMissions}: {
  lang: Language; hasSave: boolean; onOpen: (page: ModalName) => void; onContinue: () => void; onLanguage: () => void; onDemo: () => void; onMissions: () => void
}) {
  const text = (key: Key) => t(lang,key)
  return <main className="title-screen" style={{backgroundImage:`url(${keyArt})`}}>
    <header className="title-bar"><div className="title-brand"><Logo/>{text('dispatch')}</div>
      <button type="button" className="outline language-button" onClick={onLanguage} aria-label={text('language')}><Icon name="globe"/>{lang === 'ru' ? 'RU' : 'EN'}</button>
    </header>
    <div className="title-content">
      <div className="title-wordmark"><strong>BLACKOUT</strong><strong>72</strong></div>
      <h1>{text('title')} · 72 {text('hour')}</h1>
      <p>{text('briefing')}</p>
      <div className="title-actions">
        {hasSave && <button className="primary" data-testid="continue" onClick={onContinue}>{text('continue')}<Icon name="next"/></button>}
        <button className={hasSave ? 'outline' : 'primary'} data-testid="new-game" onClick={() => onOpen('new')}>{text('newGame')}{!hasSave && <Icon name="next"/>}</button>
        <button className="outline" data-testid="missions" onClick={onMissions}>{local(lang,['Миссии','Missions'])}</button>
      </div>
      <button className="text-button" data-testid="start-demo" onClick={onDemo}>{DEMO.title[lang]} · {text('threeShifts')}</button>
    </div>
    <footer className="title-footer">
      <nav aria-label={text('menu')}>
        {(['settings','help','achievements','about'] as const).map(item =>
          <button type="button" key={item} className="text-button" onClick={() => onOpen(item)}>{text(item)}</button>)}
      </nav>
      <span>{text('lastLight')}</span>
    </footer>
  </main>
}

function NewOperation({lang, saved, fromCatalog, onStart}: {lang: Language; saved: boolean; fromCatalog: boolean; onStart: (mode: Mode, seed: number, difficulty: Difficulty, scenario?: ScenarioId) => void}) {
  const text = (key: Key) => t(lang,key)
  const [mode, setMode] = useState<Mode | 'scenario'>(fromCatalog ? 'scenario' : 'campaign')
  const [scenario, setScenario] = useState<ScenarioId>('hospital')
  const [seed, setSeed] = useState(() => String(randomSeed()))
  const [difficulty, setDifficulty] = useState<Difficulty>(saved ? 'normal' : 'easy')
  const valid = /^\d{1,10}$/.test(seed) && Number(seed) <= 4294967295
  return <form className="operation-form" onSubmit={event => {
    event.preventDefault()
    if (mode === 'scenario') onStart('campaign',72,difficulty,scenario)
    else if (mode === 'campaign' || valid) onStart(mode, mode === 'campaign' ? 72 : Number(seed), difficulty)
  }}>
    <fieldset><legend>{text('mode')}</legend>
      <div className="mode-options">
        {(['campaign','crisis','scenario'] as const).map(item => <label key={item} className={mode === item ? 'chosen' : ''}>
          <input type="radio" name="mode" value={item} checked={mode === item} onChange={() => setMode(item)}/>
          <strong>{text(item)}</strong><small>{text(item === 'campaign' ? 'campaignHint' : item === 'crisis' ? 'crisisHint' : 'scenarioHint')}</small>
        </label>)}
      </div>
    </fieldset>
    {mode==='scenario' && <Suspense fallback={<p>BLACKOUT 72…</p>}><Calls lang={lang} difficulty={difficulty} id={scenario} select={setScenario}/></Suspense>}
    {mode === 'crisis' && <label className="form-field"><span>{text('seed')}</span>
      <div><input inputMode="numeric" value={seed} onChange={event => setSeed(event.target.value)} aria-invalid={!valid}/><button type="button" className="outline" onClick={() => setSeed(String(randomSeed()))}>{text('roll')}</button></div>
    </label>}
    <label className="form-field"><span>{text('risk')}</span>
      <select value={difficulty} onChange={event => setDifficulty(event.target.value as Difficulty)}>
        {(Object.keys(DIFFICULTIES) as Difficulty[]).map(id => <option key={id} value={id}>{DIFFICULTIES[id].label[lang]}</option>)}
      </select>
    </label>
    <p className="difficulty-hint">{text(difficulty === 'easy' ? 'easyHint' : difficulty === 'normal' ? 'normalHint' : 'hardHint')}</p>
    {saved && <p className="replace-note">{text('replace')}</p>}
    <button className="primary" type="submit" data-testid={`new-${mode}`} disabled={mode==='crisis' && !valid}>{text('start')}<Icon name="next"/></button>
  </form>
}

function DevPanel({state, lang, forecast, setState}: {
  state: State; lang: Language; forecast: ReturnType<typeof predict>; setState: (state: State) => void
}) {
  const text = (key: Key) => t(lang,key)
  const [strategy, setStrategy] = useState<Strategy>('combined')
  return <div className="developer">
    <p>{text('seed')} <code>{state.seed}</code></p>
    <label>{text('risk')}<select value={state.difficulty} onChange={event => setState({...state, difficulty:event.target.value as Difficulty})}>
      {(Object.keys(DIFFICULTIES) as Difficulty[]).map(id => <option key={id} value={id}>{DIFFICULTIES[id].label[lang]}</option>)}
    </select></label>
    <label>{text('sector')}<select value={state.chapter} data-testid="dev-sector" onChange={event => setState(jumpToChapter(state,Number(event.target.value)))}>
      {CHAPTERS.map((entry,i) => <option key={entry.id} value={i}>{entry.title[lang]}</option>)}
    </select></label>
    <label>{text('incident')}<select value={state.crisis} onChange={event => setState({...state,crisis:event.target.value,choice:null,undoStack:[]})}>
      {Object.values(CRISES).map(crisis => <option key={crisis.id} value={crisis.id}>{crisis.title[lang]}</option>)}
    </select></label>
    <label>{lang === 'ru' ? 'Стратегия симуляции' : 'Simulation strategy'}<select value={strategy} onChange={event => setStrategy(event.target.value as Strategy)}>
      {STRATEGIES.map(id => <option key={id} value={id}>{id}</option>)}
    </select></label>
    <button className="outline" data-testid="dev-step" onClick={() => setState(balanceStep(state,strategy))}>{lang === 'ru' ? 'Симулировать ход' : 'Simulate turn'}</button>
    <button className="outline" onClick={() => download(JSON.stringify({forecast,state},null,2), 'blackout72-operation.json')}>{text('dump')}</button>
    <details><summary>{text('network')}</summary><pre>{JSON.stringify({nodes:state.nodes, lines:state.lines, forecast},null,2)}</pre></details>
  </div>
}

export default function App() {
  const [preferences, setPreferences] = useState(readPreferences)
  const lang = preferences.language
  const text = (key: Key) => t(lang,key)
  const [savedRun, setSavedRun] = useState(loadGame)
  const [demo, setDemo] = useState<State | null>(null)
  const state = demo ?? savedRun
  const setState = (next: State | null) => {
    if (next?.scenario === 'demo') setDemo(next)
    else {
      setDemo(null)
      setSavedRun(next)
    }
  }
  const [operationId,setOperationId]=useState(0)
  const [inGame, setInGame] = useState(false)
  const [missionPage,setMissionPage] = useState<{id:MissionId;restart:boolean;campaign?:boolean} | 'catalog' | null>(null)
  const activeMission = typeof missionPage === 'object' && missionPage ? missionPage.id : null
  const MissionView = activeMission ? missionViews[activeMission] : null
  useEffect(() => {
    if (!activeMission) return
    dispatchAudio.scene(activeMission)
    return () => dispatchAudio.scene(null)
  }, [activeMission])
  useEffect(() => {
    window.scrollTo(0,0)
  }, [missionPage])
  const [modal, setModal] = useState<ModalName | null>(null)
  const [toast, setToast] = useState('')
  const [selection, setSelection] = useState<Selection>()
  const [trial, setTrial] = useState<{op: Op; label: string}>()
  const [tutorial, setTutorial] = useState(false)
  const [profile, setProfile] = useState(readProfile)
  const fileInput = useRef<HTMLInputElement>(null)
  const sessionStarted = useRef(performance.now())
  const sessionStartedOn = useRef(Date.now())
  const chapterStarted = useRef(performance.now())
  const forecast = useMemo(() => state && predict(state), [state])
  const trialState = useMemo(() => state && trial ? perform(state,trial.op) : null, [state,trial])
  const trialForecast = useMemo(() => trialState && predict(trialState), [trialState])

  useEffect(() => {
    dispatchAudio.set(preferences)
    document.documentElement.lang = preferences.language
    document.documentElement.classList.toggle('reduce-motion', preferences.motion)
    document.documentElement.classList.toggle('high-contrast', preferences.contrast)
    document.documentElement.style.fontSize = `${preferences.scale}%`
    try { localStorage.setItem(preferenceKey,JSON.stringify(preferences)) } catch { /* Settings still apply this tab. */ }
  }, [preferences])

  useEffect(() => {
    const activate = () => dispatchAudio.start()
    // Click covers touch activation and capture starts audio before a button plays its signal.
    document.addEventListener('click', activate, {capture:true, once:true})
    document.addEventListener('keydown', activate, {capture:true, once:true})
    return () => {
      document.removeEventListener('click', activate, true)
      document.removeEventListener('keydown', activate, true)
    }
  }, [])

  useEffect(() => {
    if (!inGame || !state || state.scenario === 'demo') return
    const record = () => {
      recordEvent('session_duration',{seconds:Math.round((performance.now() - sessionStarted.current)/1000),startedOn:sessionStartedOn.current,turn:state.turn})
    }
    window.addEventListener('pagehide',record)
    return () => window.removeEventListener('pagehide',record)
  }, [inGame,state])

  useEffect(() => {
    dispatchAudio.storm(inGame && (state?.chapter === 1 || state?.chapter === 2))
  }, [inGame,state?.chapter])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(timer)
  },[toast])

  useEffect(() => {
    if (!inGame || modal) return
    const handle = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        undoOperation()
      }
    }
    window.addEventListener('keydown',handle)
    return () => window.removeEventListener('keydown',handle)
  })

  function changePreference<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setPreferences(previous => ({...previous, [key]:value}))
  }

  function store(next: State, manual = false) {
    if (next.scenario === 'demo') return true
    const saved = saveGame(next)
    if (!saved) setToast(text('storageError'))
    else if (manual) setToast(text('saved'))
    setProfile(readProfile())
    return saved
  }

  function updateOperation(next: State) {
    setTrial(undefined)
    setState(next)
    store(next)
  }

  function undoOperation() {
    if (!state) return
    const next = undo(state)
    if (next === state) return
    updateOperation(next)
    dispatchAudio.play('switch')
  }

  function dismissTutorial(next: State) {
    setTutorial(false)
    if (next.turn > 0) recordEvent('tutorial_completed')
    return { ...next, tutorialDismissed: true }
  }

  function openOperation(next: State) {
    if(next.night)setOperationId(id=>id+1)
    setState(next)
    setInGame(true)
    setSelection(undefined)
    setTrial(undefined)
    setTutorial(next.mode === 'campaign' && !next.scenario && next.turn < 2 && !next.tutorialDismissed)
    setModal(next.status === 'upgrade' ? 'upgrade' : next.status === 'won' || next.status === 'lost' ? 'result' : null)
  }

  function startDemo() {
    openOperation(newGame({mode:'campaign', seed:72, difficulty:'normal', scenario:'demo'}))
    dispatchAudio.play('start')
  }

  function start(mode: Mode, seed: number, difficulty: Difficulty, scenario?: ScenarioId) {
    const next = newGame({mode,seed,difficulty,scenario})
    if(scenario) next.night=begin()
    if (state) recordEvent('game_restarted',{mode,difficulty})
    sessionStarted.current = performance.now()
    sessionStartedOn.current = Date.now()
    chapterStarted.current = performance.now()
    recordEvent('game_started',{mode,difficulty,seed})
    recordEvent('chapter_started',{chapter:next.chapter,mode,difficulty,seed})
    if (mode === 'campaign' && !scenario) recordEvent('tutorial_started')
    openOperation(next)
    store(next)
    dispatchAudio.play('start')
  }

  function select(selection: Selection) {
    setSelection(selection)
    dispatchAudio.play('select')
  }

  const operationSignals: Partial<Record<Op['type'],Signal>> = {
    choice:'radio', start:'start', repair:'repair', crew:'repair', upgrade:'repair',
  }

  function apply(op: Op) {
    if (!state) return
    const next = perform(state,op)
    if (next === state) return
    updateOperation(next)
    dispatchAudio.play(operationSignals[op.type] ?? 'switch')
    if (op.type === 'choice') {
      if (state.scenario !== 'demo') recordEvent('event_choice_selected',{crisis:state.crisis,choice:op.index,turn:state.turn})
      setModal(null)
    }
  }

  function preview(op: Op, label: string) {
    setTrial({op,label})
    setModal(null)
  }

  function accessChoice() {
    setTrial(undefined)
    setModal('choice')
    dispatchAudio.play('radio')
  }

  function confirm() {
    if (!state || trial || state.status !== 'playing') return
    if (state.choice === null) {
      setModal('choice')
      dispatchAudio.play('radio')
      return
    }
    finalize(state)
  }

  function finalize(previous: State) {
    const committed = commit(previous)
    if (committed === previous) return
    const next = tutorial && committed.turn > 1 ? dismissTutorial(committed) : committed
    updateOperation(next)
    dispatchAudio.play(next.status === 'won' ? 'win' : next.status === 'lost' ? 'lose'
      : next.stats.accidents > previous.stats.accidents ? 'fault' : 'turn')
    if (next.scenario === 'demo') {
      if (next.status !== 'playing') setModal('result')
      return
    }
    recordEvent('turn_completed',{turn:next.turn,chapter:next.chapter,stability:next.stability})
    if (next.turn % 6 === 0 && next.status !== 'lost') recordEvent('chapter_completed',{
      chapter:next.chapter,seconds:Math.round((performance.now() - chapterStarted.current)/1000),
    })
    if (next.status === 'upgrade') setModal('upgrade')
    if (next.status === 'won' || next.status === 'lost') {
      recordEvent(next.status === 'won' ? 'game_completed' : 'player_failed',{
        turn:next.turn,seconds:Math.round((performance.now()-sessionStarted.current)/1000),reason:next.reason?.en ?? 'rescue',
      })
      setModal('result')
    }
  }

  function install(id: string) {
    if (!state) return
    const next = selectUpgrade(state,id)
    if (next === state) return
    recordEvent('upgrade_selected',{id,chapter:state.chapter})
    recordEvent('chapter_started',{chapter:next.chapter,mode:next.mode,difficulty:next.difficulty,seed:next.seed})
    chapterStarted.current = performance.now()
    openOperation(next)
    store(next)
    dispatchAudio.play('start')
  }

  function toMenu() {
    if (inGame && state && state.scenario !== 'demo') recordEvent('session_duration',{
      seconds:Math.round((performance.now() - sessionStarted.current)/1000),startedOn:sessionStartedOn.current,turn:state.turn,
    })
    setDemo(null)
    setTrial(undefined)
    setModal(null)
    setInGame(false)
  }

  function continueOperation() {
    if (!state) return
    sessionStarted.current = performance.now()
    sessionStartedOn.current = Date.now()
    chapterStarted.current = performance.now()
    openOperation(state)
    dispatchAudio.play('start')
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const loaded = file.size < 2_500_000 ? importGame(await file.text()) : null
      if (!loaded) {
        setToast(text('invalidSave'))
        return
      }
      openOperation(loaded)
      if (store(loaded)) setToast(text('imported'))
    } catch {
      setToast(text('invalidSave'))
    }
  }

  const titles: Record<ModalName,Key> = {
    new:'newGame', settings:'settings', help:'help', achievements:'achievements', about:'about',
    choice:'incident', upgrade:'sectorComplete', result:demo ? 'demoComplete' : state?.status === 'won' ? 'won' : 'lost', delete:'delete', dev:'dev',
  }
  const threat = state ? CRISES[state.crisis]?.threat : null
  const threatLine = state?.lines.find(line => line.id === threat?.target)
  const threatName = state && threat ? threatLine
    ? `${nodeName(state.nodes,threatLine.a,lang)} ↔ ${nodeName(state.nodes,threatLine.b,lang)}`
    : nodeName(state.nodes,threat.target,lang) : ''

  const View = state?.night ? Night : Operation
  return <>
    {inGame && state && forecast
      ? <Suspense fallback={<p>BLACKOUT 72…</p>}><View key={operationId} update={updateOperation} motion={preferences.motion} state={state} lang={lang} forecast={forecast} selection={selection} setSelection={select} onOp={apply}
        onCommit={confirm} onUndo={undoOperation} onSave={() => store(state,true)}
        onMenu={toMenu} onSettings={() => setModal('settings')} onManual={() => setModal('help')} onChoice={accessChoice}
        trial={trial && trialState && trialForecast && trialState !== state ? {
          ...trial, state:trialState, forecast:trialForecast,
        } : undefined} onPreview={preview} onCancelPreview={() => setTrial(undefined)}
        tutorial={tutorial} onTutorial={() => updateOperation(dismissTutorial(state))} onDev={() => setModal('dev')} devEnabled={dev}/></Suspense>
      : MissionView && missionPage && missionPage !== 'catalog'
        ? <Suspense fallback={<p role="status">{local(lang,['Загрузка миссии…','Loading mission…'])}</p>}>
          {missionPage.campaign
            ? <CampaignView key={missionPage.id} id={missionPage.id} lang={lang} restart={missionPage.restart}
                back={() => setMissionPage('catalog')} settings={() => setModal('settings')}
                operation={(campaign, restartCampaign) =>
                  <MissionView key={campaign.seed} lang={lang} restart={false} campaign={campaign}
                    restartCampaign={restartCampaign} back={() => setMissionPage('catalog')}
                    settings={() => setModal('settings')}/>}
              />
            : <MissionView key={missionPage.id} lang={lang} restart={missionPage.restart}
                back={() => setMissionPage('catalog')} settings={() => setModal('settings')}/>}
        </Suspense>
      : missionPage === 'catalog'
        ? <MissionCatalog lang={lang} back={() => setMissionPage(null)} scenarios={() => setModal('new')} open={(id,restart,campaign) => setMissionPage({id,restart,campaign})}/>
      : <MainMenu lang={lang} onMissions={() => setMissionPage('catalog')} hasSave={savedRun !== null} onDemo={startDemo} onOpen={setModal} onContinue={continueOperation}
        onLanguage={() => changePreference('language',lang==='ru'?'en':'ru')}/>}

    {modal && <Modal key={modal} title={text(titles[modal])} closeLabel={text('close')}
      wide={modal==='choice'||modal==='upgrade'||modal==='result'||modal==='achievements'}
      onClose={modal==='upgrade'||modal==='result' ? undefined : () => {
        setModal(null)
      }}>
      {modal==='new' && <NewOperation lang={lang} saved={savedRun !== null} fromCatalog={missionPage === 'catalog'} onStart={start}/>}
      {modal==='settings' && <div className="settings-form">
        <label className="form-field"><span>{text('language')}</span>
          <select data-testid="language" value={lang} onChange={event => changePreference('language',event.target.value as Language)}>
            <option value="en">English</option><option value="ru">Русский</option></select>
        </label>
        {(['music','ambient','effects','scale'] as const).map(key =>
          <label className="range-field" key={key}><span>{text(key==='scale'?'zoom':key)}</span>
            <input type="range" min={key==='scale'?90:0} max={key==='scale'?125:100} step={key==='scale'?5:1}
              value={preferences[key]} onChange={event => changePreference(key,Number(event.target.value))}/>
            <output>{preferences[key]}%</output>
          </label>)}
        {(['motion','contrast'] as const).map(key =>
          <label className="check-field" key={key}><input type="checkbox" checked={preferences[key]}
            onChange={event => changePreference(key,event.target.checked)}/>{text(key)}</label>)}
        {!activeMission && <div className="form-actions">
          <button className="outline" disabled={!savedRun} onClick={() => savedRun && download(exportGame(savedRun),`blackout72-${savedRun.seed}.json`)}>{text('export')}</button>
          <button className="outline" onClick={() => fileInput.current?.click()}>{text('import')}</button>
          <button className="outline" onClick={() => { download(exportAnalytics(), 'blackout72-analytics.json'); setToast(text('analyticsDone')) }}>{text('exportAnalytics')}</button>
          <button className="text-button danger" disabled={!savedRun} onClick={() => setModal('delete')}>{text('delete')}</button>
          <input type="file" accept=".json,application/json" hidden ref={fileInput} onChange={handleImport}/>
        </div>}
      </div>}
      {modal==='delete' && <div className="modal-copy">
        <p>{text('deletePrompt')}</p>
        <div className="form-actions"><button className="outline" onClick={() => setModal('settings')}>{text('back')}</button>
          <button className="primary" onClick={() => {clearGame();setState(null);toMenu();setToast(text('deleteDone'))}}>{text('delete')}</button></div>
      </div>}
      {modal==='help' && <div className="modal-copy manual-copy">
        {(['manual1','manual2','manual4','manual5','manual3','manual6'] as const).map(key => <p key={key}>{text(key)}</p>)}
        {inGame && state?.mode === 'campaign' && !state.scenario && state.turn === 0 && <button className="outline" onClick={() => {
          updateOperation({...state, tutorialDismissed: false})
          setTutorial(true)
          setModal(null)
        }}>{text('repeat')}</button>}
      </div>}
      {modal==='about' && <div className="modal-copy">
        <p>{text('authors')}</p>
        <a className="outline link-button" href={`${import.meta.env.BASE_URL}${lang === 'ru' ? 'onepager' : 'onepager-en'}.html`}>{text('press')}<Icon name="next"/></a>
      </div>}
      {modal==='achievements' && <div className="achievement-list">
        {ACHIEVEMENTS.map(item => {
          const earned = profile.achievements.includes(item.id)
          return <div className={earned ? 'earned' : ''} key={item.id}>
            <Icon name={earned ? 'check' : 'shelter'}/>
            <span><strong>{item.title[lang]}</strong><small>{item.description[lang]}</small></span><i>{text(earned?'gained':'locked')}</i>
          </div>
        })}
      </div>}
      {modal==='choice' && state && <div className="incident-dialog">
        <h3>{CRISES[state.crisis].title[lang]}</h3>
        <p>{CRISES[state.crisis].description[lang]}</p>
        {threat && <p className="threat-callout"><Icon name="alert"/>{threatName}</p>}
        <small>{text('resolveChoice')}</small>
        <div className="choice-list">
          {CRISES[state.crisis].choices.map((choice,index) => {
            const planned = perform(state,{type:'choice',index})
            const unavailable = state.choice !== index && planned === state
            return <div key={choice.label.en} className="order-row"><button className="choice-option"
              data-testid={`choice-${index}`} aria-pressed={state.choice===index} disabled={unavailable}
              onClick={() => {if (state.choice===index) setModal(null); else apply({type:'choice',index})}}>
              <span><strong>{choice.label[lang]}</strong>
                <ChoiceEffects choice={choice} state={state} planned={unavailable ? null : planned} lang={lang}/>
              </span>
            </button>
              <button type="button" className="outline order-preview" disabled={unavailable || state.choice===index}
                data-testid={`preview-choice-${index}`} onClick={() => preview({type:'choice',index},choice.label[lang])}>
                <Icon name="signal"/>{text('previewOrder')}
              </button>
            </div>
          })}
        </div>
        {state.choice === null && !requiresChoice(state) && <>
          <p>{text('noReplyHint')}</p>
          <button className="outline" onClick={() => {setModal(null);finalize(state)}}>{text('noReply')} · {text('confirmTurn')}</button>
        </>}
      </div>}
      {modal==='upgrade' && state && <div className="upgrade-dialog">
        <h3>{CHAPTERS[state.chapter].title[lang]}</h3>
        <div className="result-readings">
          <div><small>{text('stability')}</small><strong>{state.stability}%</strong></div>
          <div><small>{text('trust')}</small><strong>{state.trust}%</strong></div>
          <div><small>{text('accidents')}</small><strong>{state.sectorStats.accidents}</strong></div>
        </div>
        <Handover state={state} lang={lang}/>
        <p>{text('upgradeIntro')}</p>
        <div className="choice-list">{options(state).map(id => {
          const item = UPGRADES.find(entry => entry.id === id)!
          return <button type="button" className="choice-option" data-testid={`install-${id}`} onClick={() => install(id)} key={id}>
            <span><strong>{item.title[lang]}</strong><small>{item.description[lang]}</small></span><small>{text('install')} <Icon name="next"/></small>
          </button>
        })}</div>
        <button className="text-button" onClick={toMenu}>{text('menu')}</button>
      </div>}
      {modal==='result' && demo && <div className="result-dialog" data-testid="demo-result">
        {demo.reason && <p className="threat-callout">{demo.reason[lang]}</p>}
        <div className="result-readings">
          <div><small>{text('turn')}</small><strong>{demo.turn}/3</strong></div>
          <div><small>{text('parts')}</small><strong>{demo.parts}</strong></div>
          <div><small>{text('stability')}</small><strong>{demo.stability}%</strong></div>
        </div>
        <ul className="demo-services">{demo.nodes.filter(node => node.demand).map(node =>
          <li key={node.id}>{node.name[lang]} · {text(demo.lastPowered.includes(node.id) ? 'online' : 'offline')}</li>)}</ul>
        <p data-testid="demo-consequence">{text(demo.parts >= 2 ? 'demoMastReady' : 'demoMastShort')}</p>
        <details><summary>{text('journal')}</summary><ol>{demo.decisions.map((entry,i) => <li key={i}>{entry[lang]}</li>)}</ol></details>
        <div className="form-actions">
          <button type="button" className="primary" onClick={startDemo}>{text('demoReplay')}</button>
          <button type="button" className="outline" onClick={toMenu}>{text('menu')}</button>
        </div>
      </div>}
      {modal==='result' && state && !demo && <div className="result-dialog">
        <Handover state={state} lang={lang}/>
        {state.reason && <p className="threat-callout"><Icon name="alert"/>{state.reason[lang]}</p>}
        <div className="result-readings">
          <div><small>{text('ranking')}</small><strong>{rating(state)}</strong></div>
          <div><small>{text('elapsed')}</small><strong>{state.turn * 3}/72 {text('hour')}</strong></div>
          <div><small>{text('rescued')}</small><strong>{state.stats.served}</strong></div>
          <div><small>{text('accidents')}</small><strong>{state.stats.accidents}</strong></div>
          <div><small>{text('stability')}</small><strong>{state.stability}%</strong></div>
          <div><small>{text('trust')}</small><strong>{state.trust}%</strong></div>
          <div><small>{text('efficiency')}</small><strong>{state.stats.fuel ? (state.stats.energy/state.stats.fuel).toFixed(1) : '—'}</strong></div>
          <div><small>{text('best')} · {DIFFICULTIES[state.difficulty].label[lang]}</small><strong data-testid="difficulty-record">{profile.best[state.difficulty] || '—'}</strong></div>
        </div>
        {isScenario(state.scenario) && <section className="mission-panel">
          {state.status === 'won' && <h3>{scenarioOutcome(state.scenario, state.scenarioMilestones ?? 0)[lang]}</h3>}
          <ol className="campaign-list">{SCENARIO_STORIES[state.scenario].map((objective, chapter) => (
            <li key={objective.title.en}>{objective.title[lang]} · {
              (state.scenarioMilestones ?? 0) & (1 << chapter)
                ? local(lang, ['выполнено', 'complete'])
                : local(lang, ['не выполнено', 'incomplete'])}</li>
          ))}</ol>
        </section>}
        <details><summary>{text('journal')}</summary><ol>{state.decisions.map((entry,i) => <li key={i}>{entry[lang]}</li>)}</ol></details>
        <details><summary>{text('achievements')}</summary><ul>{state.achievements.map(id => <li key={id}>{ACHIEVEMENTS.find(item=>item.id===id)?.title[lang]}</li>)}</ul></details>
        <div className="form-actions">
          <button type="button" className="primary" onClick={() => {const next=retryChapter(state);openOperation(next);store(next);recordEvent('game_restarted',{chapter:next.chapter});}}>{text('retry')}</button>
          <button type="button" className="outline" onClick={() => start(state.mode,state.seed,state.difficulty,state.scenario === 'demo' ? undefined : state.scenario)}>{text('replaySeed')}</button>
          <button type="button" className="outline" onClick={toMenu}>{text('menu')}</button>
        </div>
      </div>}
      {modal==='dev' && state && forecast && <DevPanel state={state} forecast={forecast} lang={lang} setState={next => {
        setState(next)
        setSelection(undefined)
        if (next.status !== 'playing') {
          store(next)
          setModal(next.status === 'upgrade' ? 'upgrade' : 'result')
        }
      }}/>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </Modal>}
    {!modal && toast && <div className="toast" role="status">{toast}</div>}
  </>
}
