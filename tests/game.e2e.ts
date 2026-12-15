import {restore} from './night-path'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { balanceStep, planTurn } from '../src/balance'
import { commit, newGame, perform, predict, selectUpgrade, type Difficulty, type Op, type State } from '../src/engine'

test.use({ locale: 'en-US', reducedMotion: 'reduce' })

test.beforeEach(({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('requestfailed', request => errors.push(`${request.url()} ${request.failure()?.errorText}`))
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`) })
  monitoredErrors.set(page, errors)
})

const monitoredErrors = new WeakMap<Page, string[]>()
test.afterEach(({ page }) => expect(monitoredErrors.get(page)).toEqual([]))

class Console {
  constructor(readonly page: Page) {}

  async start(difficulty: Difficulty = 'normal', seed?: number) {
    await this.page.goto('./')
    await this.page.getByTestId('new-game').click()
    await this.page.getByRole('combobox').selectOption(difficulty)
    if (seed !== undefined) {
      await this.page.getByRole('radio', { name: /New Crisis/i }).check()
      await this.page.getByRole('textbox').fill(String(seed))
    }
    await this.page.getByTestId(seed === undefined ? 'new-campaign' : 'new-crisis').click()
    await expect(this.page.getByTestId('commit')).toBeVisible()
    await expect(this.page.getByRole('button', { name: 'Developer console' })).toHaveCount(0)
  }

  async order(op: Op, state?: State) {
    const p = this.page
    if (state?.scenario && state.scenario !== 'demo') {
      if(op.type==='choice'){
        await p.getByTestId('n-incident').click()
        await p.getByTestId('choice-'+op.index).click()
      }else{
        await p.getByTestId('n-city').click()
        await p.getByTestId('n-list').click()
        await p.getByTestId(state.lines.some(l=>l.id===op.id)?'n-lines':'n-nodes').click()
        await p.getByTestId('n-select-'+op.id).click()
        await p.getByTestId('action-'+op.type).click()
      }
      return
    }
    if (op.type === 'choice') {
      await p.getByTestId('review-transmission').click()
      await p.getByTestId(`choice-${op.index}`).click()
      return
    }
    const isCable = state?.lines.some(line => line.id === op.id) ?? op.id.includes('-')
    await p.getByTestId(isCable ? 'tab-lines' : 'tab-map').click()
    await p.getByTestId(`${isCable ? 'cable' : 'node'}-${op.id}`).click()
    await p.getByTestId(`action-${op.type}`).click()
  }

  async resume() {
    await this.page.reload()
    await this.page.getByTestId('continue').click()
  }

  async settings() {
    await this.page.getByRole('button', { name: 'Settings', exact: true }).click()
  }

  async exportFile(name: string) {
    const pending = this.page.waitForEvent('download')
    await this.page.getByRole('button', { name, exact: true }).click()
    const file = await pending
    return { contents: await readFile((await file.path())!, 'utf8'), name: file.suggestedFilename() }
  }

  async endShift(state: State, warning?: string) {
    const f = predict(state)
    await expect(this.page.getByTestId('resource-energy')).toHaveText(`${f.supplied} / ${f.demand}`)
    if (warning) await expect(this.page.getByRole('status')).toContainText(warning)
    await this.page.getByTestId(state.scenario && state.scenario !== 'demo'?'n-commit':'commit').click()
    if (state.choice === null) await this.page.getByRole('button', { name: /Leave unanswered/i }).click()
    const after = commit(state)
    await expect(this.page.getByTestId('resource-stability')).toHaveText(`${after.stability}%`)
    return after
  }

  async play(state: State, stopAt: number, upgrades: string[] = []) {
    while (state.turn < stopAt && (state.status === 'playing' || state.status === 'upgrade')) {
      if (state.status === 'upgrade') {
        const id = upgrades[state.chapter] ?? balanceStep(state, 'combined').upgrades.at(-1)!
        await this.page.getByTestId(`install-${id}`).click()
        state = selectUpgrade(state, id)
      } else {
        if(state.scenario && state.scenario !== 'demo' && state.turn%6===0)await restore(this.page,state.scenario,state.chapter)
        for (const op of winningPlan(state)) {
          await this.order(op, state)
          state = perform(state, op)
        }
        state = await this.endShift(state)
      }
    }
    return state
  }
}

// The planner produces button sequences outside the browser. The browser only
// receives player input and assertions read the rendered UI or an exported file.
const winningPlan = (state: State) => planTurn(state, 'combined')
const campaign = (difficulty: Difficulty) => newGame({ mode: 'campaign', seed: 72, difficulty })
const choose = (index: number): Op => ({ type: 'choice', index })

test('restores equipment, reply, reservations and both forms of undo after reload', async ({ page }) => {
  const desk = new Console(page)
  await desk.start()
  const actions = page.getByTestId('resource-actions')
  const parts = page.getByTestId('resource-parts')
  const fuel = page.getByTestId('resource-fuel')
  const incident = page.getByTestId('review-transmission')
  const originalParts = Number(await parts.textContent())
  const originalFuel = Number(await fuel.textContent())
  await desk.order({ type: 'start', id: 'generator' })
  await desk.order({ type: 'toggle', id: 'gen-west' })
  await desk.order({ type: 'repair', id: 'west-housing' })
  await desk.order(choose(1))
  await desk.resume()
  await expect(actions).toHaveText('0')
  await expect(parts).toHaveText(String(originalParts - 2))
  await expect(fuel).toHaveText(String(originalFuel - 1))
  await expect(incident).toHaveText('Revise response')
  await page.getByTestId('undo').click()
  await desk.resume()
  await expect(fuel).toHaveText(String(originalFuel))
  await expect(incident).not.toHaveText('Revise response')
  await page.keyboard.press('Control+z')
  await desk.resume()
  await expect(actions).toHaveText('1')
  await expect(parts).toHaveText(String(originalParts))
  await desk.order({ type: 'repair', id: 'west-housing' })
  await desk.order(choose(0))
  await page.getByTestId('commit').click()
  await expect(page.getByTestId('tutorial')).toContainText('Three hours')
  await desk.resume()
  await expect(page.getByTestId('tutorial')).toContainText('Three hours')
  await desk.order(choose(1))
  await page.getByTestId('commit').click()
  await expect(page.getByTestId('tutorial')).toHaveCount(0)
  await desk.settings()
  const file = await desk.exportFile('Export analytics')
  const events: { name: string }[] = JSON.parse(file.contents)
  expect(events.filter(event => event.name === 'tutorial_completed')).toHaveLength(1)
  expect(events.filter(event => event.name === 'turn_completed')).toHaveLength(2)
})

test('exports and imports a genuine unfinished save, rejects a bad file and preserves the draft', async ({ page, isMobile }) => {
  const desk = new Console(page)
  await desk.start()
  await desk.order({ type: 'crew', id: 'west-housing' })
  await desk.order(choose(1))
  if (isMobile) {
    await expect(page.getByTestId('manual-save')).toBeHidden()
    await desk.resume()
    await expect(page.getByTestId('review-transmission')).toHaveText('Revise response')
  } else {
    await page.getByTestId('manual-save').click()
    await expect(page.getByText('Operation saved', { exact: true })).toBeVisible()
  }
  await desk.settings()
  const file = await desk.exportFile('Export save')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByTestId('undo').click()
  await page.getByTestId('undo').click()
  await desk.settings()
  const importFile = async (contents: string) => {
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Import save', exact: true }).click()
    await (await chooser).setFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(contents) })
  }
  await importFile('invalid JSON')
  await expect(page.getByRole('dialog').getByText('The save is damaged or incompatible')).toBeVisible()
  await importFile(file.contents)
  await expect(page.getByText('Operation loaded', { exact: true })).toBeVisible()
  await expect(page.getByTestId('resource-actions')).toHaveText('2')
  await expect(page.getByTestId('review-transmission')).toHaveText('Revise response')
  await desk.settings()
  expect((await desk.exportFile('Export save')).contents).toBe(file.contents)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByTestId('undo').click()
  await page.getByTestId('undo').click()
  await expect(page.getByTestId('undo')).toBeDisabled()
})

for (const difficulty of ['easy', 'normal', 'hard'] as const) {
  test(`wins all 24 shifts on ${difficulty} and 72 hours survive reload`, async ({ page }) => {
    test.setTimeout(180_000)
    const desk = new Console(page)
    await desk.start(difficulty)
    const result = await desk.play(campaign(difficulty), 24)
    expect(result.status).toBe('won')
    expect(result.lastPowered).toEqual(expect.arrayContaining(['hospital', 'water', 'radio']))
    const resultDialog = page.getByRole('dialog', { name: 'Rescue has arrived' })
    await expect(resultDialog).toContainText('72/72')
    await expect(page.getByTestId('difficulty-record')).toHaveText(/^\d+$/)
    await resultDialog.getByText('Achievements', { exact: true }).click()
    await expect(resultDialog.getByText('First Light', { exact: true })).toBeVisible()
    await expect(resultDialog.getByText('72 Hours', { exact: true })).toBeVisible()
    const record = await page.getByTestId('difficulty-record').textContent()
    await desk.resume()
    await expect(resultDialog).toBeVisible()
    await expect(page.getByTestId('difficulty-record')).toHaveText(record!)

    // Starting another difficulty in the same profile must not inherit the win.
    await resultDialog.getByRole('button', { name: 'Main menu', exact: true }).click()
    await page.getByRole('button', { name: 'Achievements', exact: true }).click()
    await expect(page.getByRole('dialog').getByText('First Light', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    await desk.start(difficulty === 'easy' ? 'normal' : 'easy')
    for (let turn = 0; turn < 3; turn++) {
      await desk.order(choose(0))
      if (turn === 2) await expect(page.getByRole('status')).toContainText('nine hours')
      await page.getByTestId('commit').click()
    }
    const lost = page.getByRole('dialog', { name: 'Operation lost' })
    await expect(lost).toContainText('nine hours')
    await expect(page.getByTestId('difficulty-record')).toHaveText('—')
    await lost.getByRole('button', { name: 'Replay sector', exact: true }).click()
    await expect(page.getByTestId('resource-actions')).toHaveText(difficulty === 'easy' ? '3' : '4')
    await expect(page.getByTestId('undo')).toBeDisabled()
    await expect(page.getByTestId('review-transmission')).not.toHaveText('Revise response')
  })
}

test('explains radio silence and the final defeat if a required service loses power', async ({ page }) => {
  test.setTimeout(180_000)
  const desk = new Console(page)
  await desk.start('normal')
  const setup = await desk.play(campaign('normal'), 20, ['efficiency', 'warehouse', 'radio'])
  expect(setup.crisis).toBe('frequency')
  await page.getByTestId('review-transmission').click()
  await expect(page.getByTestId('choice-2')).toContainText('offline for this shift on your orders')
  await page.getByTestId('choice-2').click()
  await page.getByTestId('tab-map').click()
  await page.getByTestId('node-radio').click()
  await expect(page.getByText('The transmitter is offline for this shift on your orders.', {exact:true})).toBeVisible()
  const stable = await desk.endShift(perform(setup, choose(2)))
  const final = await desk.play(stable, 23)
  expect(final.turn).toBe(23)
  let planned = final
  // Shut down all live generation and hold the battery so final services go dark.
  for (const id of ['generator', 'reserve']) {
    if (!planned.nodes.find(node => node.id === id)?.active) continue
    const op: Op = { type: 'start', id }
    await desk.order(op, planned)
    planned = perform(planned, op)
  }
  while (planned.nodes.find(node => node.id === 'battery')?.batteryMode !== 'hold') {
    const op: Op = { type: 'battery', id: 'battery' }
    await desk.order(op, planned)
    planned = perform(planned, op)
  }
  const reply = choose(1)
  await desk.order(reply)
  planned = perform(planned, reply)
  await expect(page.getByRole('status')).toContainText('Without power at rescue')
  const result = await desk.endShift(planned)
  expect(result.status).toBe('lost')
  await expect(page.getByRole('dialog', { name: 'Operation lost' })).toContainText('Without power at rescue')
  await expect(page.getByRole('dialog')).toContainText('72/72')
  await page.getByRole('button', { name: 'Replay this scenario', exact: true }).click()
  await expect(page.getByTestId('resource-actions')).toHaveText('3')
  await expect(page.getByTestId('tutorial')).toBeVisible()
})

test('shows the forecast breakdown, tutorial, responsive map and audio controls in both languages', async ({ page }) => {
  const desk = new Console(page)
  await desk.start('easy')
  const explanation = page.getByTestId('stability-breakdown')
  await explanation.getByText('Why stability changes').click()
  await expect(explanation.getByText('Shift pressure')).toBeVisible()
  await expect(explanation.getByText('Hospital without power')).toBeVisible()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Reset zoom' })).toHaveText('125%')
  await page.getByRole('button', { name: 'Reset zoom' }).click()
  await desk.settings()
  for (const label of [/Music/, /Effects/]) {
    const control = page.getByRole('slider', { name: label })
    await control.focus()
    await control.press('Home')
    await expect(control).toHaveValue('0')
    await control.press('End')
    await expect(control).toHaveValue('100')
  }
  await page.getByTestId('language').selectOption('ru')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
  const guide = page.getByTestId('tutorial')
  for (const action of ['start', 'toggle', 'repair']) {
    await guide.getByRole('button', { name: 'Открыть на пульте' }).click()
    await page.getByTestId('action-' + action).click()
  }
  await guide.getByRole('button', { name: 'Ответить по радио' }).click()
  await expect(page.getByTestId('choice-0')).toContainText('По вашему плану питание есть')
  await page.getByTestId('choice-0').click()
  await expect(explanation).toContainText('Давление смены')
  await expect(page.getByTestId('resource-actions')).toHaveText('1')
  await page.getByTestId('commit').click()
  expect(await page.locator('html').evaluate(node => node.scrollWidth <= node.clientWidth + 2)).toBe(true)
  await desk.resume()
  await page.getByRole('button', { name: 'Настройки', exact: true }).click()
  await expect(page.getByRole('slider', { name: /Музыка/ })).toHaveValue('100')
  await expect(page.getByRole('slider', { name: /Эффекты/ })).toHaveValue('100')
})

test('connects music and effects to live Web Audio output in Chromium', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Browser audio graph inspection uses Chromium DevTools Protocol')
  const cdp = await context.newCDPSession(page)
  const oscillators: string[] = []
  const contexts: string[] = []
  const connections: string[] = []
  cdp.on('WebAudio.contextCreated', ({ context }) => contexts.push(context.contextId))
  cdp.on('WebAudio.audioNodeCreated', ({ node }) => { if (node.nodeType === 'Oscillator') oscillators.push(node.nodeId) })
  cdp.on('WebAudio.nodesConnected', ({ destinationId }) => connections.push(destinationId))
  await cdp.send('WebAudio.enable')
  const desk = new Console(page)
  await desk.start()
  await expect.poll(() => contexts.length).toBe(1)
  await expect.poll(async () => (await cdp.send('WebAudio.getRealtimeData', { contextId: contexts[0] })).realtimeData.currentTime)
    .toBeGreaterThan(0)
  // Two music tones, a background hum, and the three start tones.
  await expect.poll(() => oscillators.length).toBeGreaterThanOrEqual(6)
  const before = oscillators.length
  await desk.order({ type: 'start', id: 'generator' })
  await expect.poll(() => oscillators.length).toBeGreaterThanOrEqual(before + 3)
  expect(connections.length).toBeGreaterThan(10)
})

test('warns and loses at zero stability while the hospital remains powered', async ({ page }) => {
  test.setTimeout(180_000)
  const desk = new Console(page)
  await desk.start('hard')
  let state = await desk.play(campaign('hard'), 18)
  await page.getByTestId('install-radio').click()
  state = selectUpgrade(state, 'radio')
  const sectorOpeningStability = state.stability
  for (const id of ['gen-west', 'gen-east', null]) {
    const orders: Op[] = id ? [{ type: 'toggle', id }, choose(0)] : [choose(0)]
    for (const op of orders) {
      await desk.order(op, state)
      state = perform(state, op)
    }
    expect(predict(state).powered).toContain('hospital')
    state = await desk.endShift(state, id === null ? 'City stability is at zero' : undefined)
  }
  expect(state.status).toBe('lost')
  await expect(page.getByRole('dialog', { name: 'Operation lost' })).toContainText('City stability is at zero')
  await expect(page.getByRole('dialog')).toContainText('63/72')
  await page.getByRole('button', { name: 'Replay sector', exact: true }).click()
  await expect(page.getByTestId('resource-stability')).toHaveText(`${sectorOpeningStability}%`)
  await expect(page.getByTestId('undo')).toBeDisabled()
})

const upgradeRoutes = [
  { seed: 0, ids: ['reinforcement', 'reserve', 'cables'] },
  { seed: 0, ids: ['recovery', 'fuse', 'dispatch'] },
  { seed: 1, ids: ['fuel', 'battery', 'cooling'] },
  { seed: 3, ids: ['lighting', 'substation', 'radar'] },
  { seed: 3, ids: ['fuel', 'substation', 'mobile'] },
]

for (const { seed, ids } of upgradeRoutes) {
  test(`installs ${ids.join(', ')} through seeded sector handovers`, async ({ page }) => {
    test.setTimeout(180_000)
    const desk = new Console(page)
    await desk.start('easy', seed)
    const state = await desk.play(newGame({ mode: 'crisis', seed, difficulty: 'easy' }), 19, ids)
    expect(state.turn).toBe(19)
    await desk.settings()
    const file = await desk.exportFile('Export save')
    expect(JSON.parse(file.contents).state.upgrades).toEqual(ids)
  })
}

test('uses the menu, manuals, map controls and save deletion with the visible controls', async ({ page }) => {
  const desk = new Console(page)
  await page.goto('./')
  await page.getByRole('button', { name: 'About', exact: true }).click()
  await page.getByRole('link', { name: 'Game fact sheet' }).click()
  await expect(page).toHaveURL(/onepager-en\.html$/)
  await desk.start()
  await page.getByRole('button', { name: 'Hide sector briefing' }).click()
  await expect(page.getByTestId('review-transmission')).toBeHidden()
  await page.getByRole('button', { name: 'Show sector briefing' }).click()
  await page.getByTestId('commit').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByTestId('choice-0')).toBeEnabled()
  await expect(page.getByRole('button', { name: /Leave unanswered/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByTestId('tutorial').getByRole('button', { name: 'Skip tutorial' }).click()
  await desk.resume()
  await expect(page.getByTestId('tutorial')).toHaveCount(0)
  await page.getByRole('button', { name: 'Field manual' }).click()
  await page.getByRole('button', { name: 'Restart tutorial' }).click()
  await expect(page.getByTestId('tutorial')).toBeVisible()
  await page.getByRole('button', { name: 'Objects', exact: true }).click()
  await page.getByRole('button', { name: /^Diesel station/ }).click()
  await expect(page.getByTestId('action-start')).toBeEnabled()
  await desk.settings()
  await page.getByRole('button', { name: 'Delete saved operation' }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Delete saved operation' }).click()
  await page.getByRole('button', { name: 'Delete saved operation' }).click()
  await page.reload()
  await expect(page.getByTestId('continue')).toHaveCount(0)
  await page.getByTestId('new-game').click()
  await page.getByRole('radio', { name: /New Crisis/i }).check()
  const seed = page.getByRole('textbox')
  await seed.fill('4294967296')
  await expect(page.getByTestId('new-crisis')).toBeDisabled()
  await page.getByRole('button', { name: /Random/i }).click()
  await expect(seed).toHaveValue(/^\d{1,10}$/)
  await expect(page.getByTestId('new-crisis')).toBeEnabled()
})

test('compares a trial order on the map in English without saving or creating undo history', async ({page}) => {
  const desk = new Console(page)
  await desk.start()
  const fuel = page.getByTestId('resource-fuel')
  const originalFuel = await fuel.textContent()
  await page.getByTestId('node-generator').click()
  await page.getByTestId('preview-start').click()
  const comparison = page.getByTestId('forecast-comparison')
  await expect(comparison).toContainText('Hospital · Unpowered → Powered')
  await expect(comparison).toContainText('Fuel after shift')
  await expect(page.getByTestId('node-hospital')).toHaveClass(/map-change/)
  await expect(page.getByTestId('line-hospital-feed').locator('..')).toHaveClass(/map-change/)
  await expect(page.getByTestId('node-water')).not.toHaveClass(/map-change/)
  await expect(fuel).toHaveText(originalFuel!)
  await expect(page.getByTestId('undo')).toBeDisabled()
  await desk.resume()
  await expect(comparison).toHaveCount(0)
  await expect(page.getByTestId('node-hospital')).toHaveClass(/state-offline/)
  await page.getByTestId('node-generator').click()
  await page.getByTestId('preview-start').click()
  const remaining = (await page.getByTestId('preview-fuel').textContent())!.split(' → ')[1]
  await comparison.getByRole('button',{name:'Apply order'}).click()
  await expect(page.getByTestId('fuel-remaining')).toHaveText(remaining)
  await page.getByTestId('undo').click()
  await expect(page.getByTestId('node-hospital')).toHaveClass(/state-offline/)
})

test('plays both training forks in Russian and preserves an existing draft', async ({page}) => {
  const desk = new Console(page)
  await desk.start()
  await desk.order({type:'start', id:'generator'})
  await desk.order(choose(0))
  const actions = (await page.getByTestId('resource-actions').textContent())!
  await page.getByRole('button',{name:'Main menu',exact:true}).click()
  await page.getByRole('button',{name:'Language',exact:true}).click()
  await page.getByTestId('start-demo').click()
  for (const index of [0,1]) {
    await expect(page.getByTestId('commit')).toBeDisabled()
    await desk.order({type:'start', id:'generator'})
    await desk.order({type:'toggle', id:'gen-west'})
    await desk.order(choose(0))
    await page.getByTestId('commit').click()
    await page.getByTestId('review-transmission').click()
    await page.getByTestId('preview-choice-0').click()
    const comparison = page.getByTestId('forecast-comparison')
    await expect(comparison).toContainText('Топливо после смены')
    await expect(comparison).toContainText('Насосная станция · Без питания → Под питанием')
    await comparison.getByRole('button',{name:'Применить распоряжение'}).click()
    await page.getByTestId('commit').click()
    await desk.order(choose(index))
    await page.getByTestId('commit').click()
    const result = page.getByTestId('demo-result')
    await expect(result).toContainText('3/3')
    await expect(result).toContainText(index === 0 ? 'Насосная станция · Под питанием' : 'Насосная станция · Без питания')
    await expect(page.getByTestId('demo-consequence')).toContainText(index === 0 ? 'не хватает деталей' : 'Две детали есть')
    if (index === 0) await result.getByRole('button',{name:'Повторить демосмену'}).click()
  }
  await page.getByTestId('demo-result').getByRole('button',{name:'Главное меню'}).click()
  await desk.resume()
  await expect(page.getByTestId('resource-actions')).toHaveText(actions)
  await expect(page.getByTestId('review-transmission')).toHaveText('Изменить решение')
  await expect(page.getByTestId('node-hospital')).toHaveClass(/state-powered/)
})

for (const [scenario, opening, finale] of [
  ['hospital', 'Hospital on Backup', 'Handover to the medical teams'],
  ['water', 'City Without Water', 'Water returned to the district'],
  ['radio', 'Night Without Radio', 'Command made contact'],
] as const) {
  test(`plays the ${scenario} grid scenario through all four sector objectives`, async ({ page }) => {
    test.setTimeout(180_000)
    const desk = new Console(page)
    await page.goto('./')
    await page.getByTestId('missions').click()
    await page.getByTestId('grid-scenarios').click()
    await page.getByTestId('call-'+scenario).click()
    await page.getByRole('combobox').last().selectOption('normal')
    await page.getByTestId('new-scenario').click()
    await expect(page.getByRole('heading', { name: opening, exact: true })).toBeVisible()
    await expect(page.getByTestId('scenario-objective')).toContainText('0/5')
    const initial = newGame({ mode: 'campaign', seed: 72, difficulty: 'normal', scenario })
    const result = await desk.play(initial, 24)
    expect(result.status).toBe('won')
    const dialog = page.getByRole('dialog', { name: 'Rescue has arrived' })
    await expect(dialog).toContainText(finale)
    await desk.resume()
    await expect(dialog).toContainText(finale)
  })
}

test('keeps an unfinished latch, attachment and language change across reload',async({page})=>{
  await page.goto('./')
  const n=(name:string)=>page.getByTestId('n-'+name).click()
  await page.getByTestId('new-game').click()
  await page.locator('input[value=scenario]').check()
  await page.getByTestId('call-hospital').click()
  await page.getByTestId('new-scenario').click()
  await page.getByText('Attachment · diagram',{exact:false}).click()
  await page.getByText('File in journal').click()
  for(const action of ['mapcall','enter','drawer','part','annex','lever0','lever1','lever2','bag','build','use','install','dial1','finish'])await n(action)
  await expect(page.getByTestId('n-commit')).toHaveCount(0)
  await n('settings')
  await page.getByTestId('language').selectOption('ru')
  await new Console(page).resume()
  await expect(page.locator('.n-side')).toContainText('1 / 4')
  await expect(page.locator('.n-side')).toContainText('царапины')
  for(const action of ['dial1','dial0','dial2','finish'])await n(action)
  await expect(page.getByTestId('n-commit')).toBeVisible()
})
