import { chromium, devices } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { planTurn } from '../src/balance'
import { commit, newGame, perform, type Op, type State } from '../src/engine'

const base = 'http://127.0.0.1:4173/'
const output = 'public/media/screenshots'
mkdirSync(output, { recursive: true })

const browser = await chromium.launch()
const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: 'ru-RU',
  reducedMotion: 'reduce',
  colorScheme: 'dark',
})
const page = await desktop.newPage()
const wait = (ms = 450) => page.waitForTimeout(ms)
const shot = async (name: string) => {
  await wait()
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: false })
  console.log('saved', name)
}

await page.goto(base)
await page.evaluate(() => localStorage.clear())
await page.reload()
await page.getByTestId('new-game').waitFor()
await shot('01-title')

await page.getByTestId('new-game').click()
await page.getByTestId('new-campaign').click()
await page.getByTestId('commit').waitFor()
await shot('02-first-shift')

await page.getByTestId('review-transmission').click()
await page.getByTestId('choice-0').waitFor()
await shot('03-crisis')
await page.keyboard.press('Escape')
await wait()

const operation = async (state: State, op: Op) => {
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

let state = newGame({ mode: 'campaign', seed: 72, difficulty: 'normal' })
let capturedForecast = false
while (state.status === 'playing') {
  if (state.turn === 2 && !capturedForecast) {
    await shot('04-forecast')
    capturedForecast = true
  }
  for (const op of planTurn(state, 'combined')) {
    await operation(state, op)
    state = perform(state, op)
  }
  await page.getByTestId('commit').click()
  if (
    state.choice === null &&
    (await page.getByTestId('choice-0').isVisible().catch(() => false))
  ) {
    await page.getByTestId('choice-0').click()
    state = perform(state, { type: 'choice', index: 0 })
  }
  state = commit(state)
  await wait(120)
}

if (state.status === 'upgrade') {
  await page.getByTestId('install-efficiency').waitFor()
  await shot('05-upgrade')
}

const mobile = await browser.newContext({
  ...devices['iPhone 13'],
  locale: 'ru-RU',
  reducedMotion: 'reduce',
  colorScheme: 'dark',
})
const mobilePage = await mobile.newPage()
await mobilePage.goto(base)
await mobilePage.evaluate(() => localStorage.clear())
await mobilePage.reload()
await mobilePage.getByTestId('new-game').click()
await mobilePage.getByTestId('new-campaign').click()
await mobilePage.getByTestId('commit').waitFor()
await mobilePage.waitForTimeout(500)
await mobilePage.evaluate(() => {
  const map = document.querySelector('.map-viewport')
  if (map) window.scrollTo(0, map.getBoundingClientRect().top + window.scrollY - 8)
})
await mobilePage.waitForTimeout(400)
await mobilePage.screenshot({ path: `${output}/06-mobile.png`, fullPage: false })
console.log('saved 06-mobile')

await browser.close()
