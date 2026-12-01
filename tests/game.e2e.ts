import { expect, test, type Page } from '@playwright/test'
import { balanceStep, planTurn } from '../src/balance'
import { commit, newGame, perform, type Op, type State } from '../src/engine'

test.use({ locale: 'en-US', reducedMotion: 'reduce' })

async function start(page: Page) {
  await page.goto('./')
  await page.getByTestId('new-game').click()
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
  await operation(page, initial, { type: 'choice', index: 0 })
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
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'chromium',
    'The complete replay runs on Chromium.',
  )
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
      const button = choices.filter({ has: page.locator('strong') }).first()
      const index = Number(
        (await button.getAttribute('data-testid'))?.replace('choice-', ''),
      )
      await button.click()
      state = perform(state, { type: 'choice', index })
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
