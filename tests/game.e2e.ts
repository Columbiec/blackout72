import { expect, test, type Page } from '@playwright/test'
import { balanceStep, planTurn } from '../src/balance'
import { commit, newGame, perform, type Op, type State } from '../src/engine'

test.use({ locale: 'en-US', reducedMotion: 'reduce' })

async function start(page: Page) {
  await page.goto('./')
  await page.getByTestId('new-game').click()
  await page.getByRole('combobox').selectOption('normal')
  await page.getByTestId('new-campaign').click()
  await expect(page.getByTestId('commit')).toBeVisible()
}

async function operation(page: Page, state: State, op: Op) {
  if (op.type === 'choice') {
    await page.getByTestId('review-transmission').click()
    await page.getByTestId(`choice-${op.index}`).click()
    return
  }
  if (state.lines.some((line) => line.id === op.id)) {
    await page.getByTestId('tab-lines').click()
    await page.getByTestId(`cable-${op.id}`).click()
  } else {
    await page.getByTestId('tab-map').click()
    await page.getByTestId(`node-${op.id}`).click()
  }
  await page.getByTestId(`action-${op.type}`).click()
}

async function saved(page: Page) {
  return page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('blackout72.save') ?? '{}').state as
        State | undefined,
  )
}

test('teaches the first shift, updates its forecast, and restores progress in both languages', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await start(page)
  const initial = newGame({ mode: 'campaign', seed: 72, difficulty: 'normal' })
  await expect(page.getByTestId('tutorial')).toBeVisible()
  await expect(page.getByTestId('forecast')).toBeVisible()
  const fits = await page.locator('.map-viewport').evaluate(view =>
    view.scrollHeight <= view.clientHeight + 1 && view.scrollWidth <= view.clientWidth + 1)
  expect(fits).toBe(true)
  await page.getByRole('button',{name:'Zoom in',exact:true}).click()
  await expect(page.getByRole('button',{name:'Reset zoom'})).toHaveText('125%')
  await page.getByRole('button',{name:'Reset zoom'}).click()
  const originalPower = await page.getByTestId('resource-energy').textContent()
  await operation(page, initial, { type: 'start', id: 'generator' })
  await expect(page.getByTestId('resource-energy')).not.toHaveText(
    originalPower!,
  )
  await operation(page, initial, { type: 'toggle', id: 'gen-west' })
  await operation(page, initial, { type: 'priority', id: 'housing' })
  await operation(page, initial, { type: 'repair', id: 'west-housing' })
  await expect(page.getByTestId('resource-actions')).toHaveText('0')
  await page.getByTestId('undo').click()
  await expect(page.getByTestId('resource-actions')).toHaveText('1')
  await operation(page, initial, { type: 'repair', id: 'west-housing' })
  await page.getByTestId('commit').click()
  await page.getByTestId('choice-0').click()
  await expect(page.getByTestId('review-transmission')).toHaveText('Revise response')
  expect((await saved(page))?.turn).toBe(0)
  await page.getByTestId('commit').click()
  await expect.poll(async () => (await saved(page))?.turn).toBe(1)
  await page
    .getByTestId('tutorial')
    .getByRole('button', { name: 'Finish tutorial' })
    .click()
  await expect(page.getByTestId('tutorial')).toHaveCount(0)
  await page.reload()
  await page.getByTestId('continue').click()
  await expect(page.getByTestId('commit')).toBeVisible()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByTestId('language').selectOption('ru')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
  await page.getByRole('checkbox').first().uncheck()
  await expect(page.getByRole('checkbox').first()).not.toBeChecked()
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await expect(page.getByTestId('commit')).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 2,
    ),
  ).toBe(true)
  expect(errors).toEqual([])
})

test('reaches hour 72 through player commands in the production interface', async ({
  page,
}) => {
  test.setTimeout(150_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await start(page)
  let state = newGame({ mode: 'campaign', seed: 72, difficulty: 'normal' })
  while (state.status === 'playing' || state.status === 'upgrade') {
    if (state.status === 'upgrade') {
      const next = balanceStep(state, 'combined')
      await page.getByTestId(`install-${next.upgrades.at(-1)}`).click()
      state = next
      continue
    }
    for (const op of planTurn(state, 'combined')) {
      await operation(page, state, op)
      state = perform(state, op)
    }
    await page.getByTestId('commit').click()
    if (
      state.choice === null &&
      (await page.getByTestId('choice-0').isVisible())
    ) {
      const choices = page
        .getByRole('dialog')
        .getByRole('button', { name: /./ })
      const button = choices.filter({ has: page.locator('strong') }).and(page.locator(':enabled')).first()
      const index = Number(
        (await button.getAttribute('data-testid'))?.replace('choice-', ''),
      )
      await button.click()
      state = perform(state, { type: 'choice', index })
      await page.getByTestId('commit').click()
    }
    state = commit(state)
    await expect.poll(async () => (await saved(page))?.turn).toBe(state.turn)
  }
  const actual = await saved(page)
  expect(actual?.turn).toBe(24)
  expect(actual?.status).toBe('won')
  expect(actual?.lastPowered).toEqual(
    expect.arrayContaining(['hospital', 'water', 'radio']),
  )
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(errors).toEqual([])
})

test('guides a first-time Russian player through the first four orders on relief difficulty', async ({page}) => {
  await page.goto('./')
  await page.getByRole('button',{name:'Language',exact:true}).click()
  await page.getByRole('button',{name:'Новая операция',exact:true}).click()
  await expect(page.getByRole('combobox')).toHaveValue('easy')
  await page.getByTestId('new-campaign').click()
  await expect(page.getByTestId('resource-actions')).toHaveText('4')
  const guide = page.getByTestId('tutorial')
  for (const action of ['start','toggle','repair']) {
    await guide.getByRole('button',{name:'Открыть на пульте'}).click()
    await page.getByTestId('action-' + action).click()
  }
  await guide.getByRole('button',{name:'Ответить по радио'}).click()
  await expect(page.getByTestId('choice-0')).toContainText('По вашему плану питание есть')
  await page.getByTestId('choice-0').click()
  await expect(guide).toContainText('завершите смену')
  await expect(page.getByTestId('resource-actions')).toHaveText('1')
  await page.getByTestId('commit').click()
  await expect.poll(async () => (await saved(page))?.turn).toBe(1)
})

test('warns about the hospital before a defeat and restores the sector for another attempt', async ({page}) => {
  await start(page)
  for (let turn = 0; turn < 3; turn++) {
    await page.getByTestId('review-transmission').click()
    await page.getByTestId('choice-0').click()
    if (turn === 2) await expect(page.locator('.fatal-forecast')).toContainText('nine hours')
    await page.getByTestId('commit').click()
  }
  await expect(page.getByRole('dialog')).toContainText('nine hours')
  await page.getByRole('button',{name:'Replay sector',exact:true}).click()
  await expect.poll(async () => (await saved(page))?.turn).toBe(0)
  await expect(page.getByTestId('resource-actions')).toHaveText('3')
})
