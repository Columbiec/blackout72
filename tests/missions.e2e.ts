import { expect, test, type Page } from '@playwright/test'
import type { MissionId } from '../src/missions/core'

test.use({ locale: 'en-US', reducedMotion: 'reduce' })

class Missions {
  constructor(readonly page: Page) {}
  get(id: string) {
    return this.page.getByTestId(id)
  }
  async open(id: MissionId) {
    await this.page.goto('./')
    await this.get('missions').click()
    await this.get(`mission-${id}`).click()
    await expect(this.get('mission-clock')).toBeVisible()
  }
  async finish(title: RegExp) {
    await expect(this.get('mission-result')).toContainText(title)
  }
  async move(sector: number) {
    await this.get(`rescue-sector-${sector}`).click()
    const move = this.get('rescue-move')
    while (/Clear road/.test(await move.innerText())) await move.click()
    await move.click()
  }
}

test('Christmas: survive all three days and restore the run independently of the campaign', async ({
  page,
}) => {
  const m = new Missions(page)
  await page.goto('./')
  await m.get('new-game').click()
  await m.get('new-campaign').click()
  await expect(m.get('commit')).toBeVisible()
  await page.getByRole('button', { name: 'Main menu', exact: true }).click()
  await m.get('missions').click()
  await m.get('mission-christmas').click()
  await m.get('christmas-seal').click()
  await page.reload()
  await m.get('missions').click()
  await expect(m.get('mission-christmas')).toHaveText('Continue')
  await m.get('mission-christmas').click()
  await expect(m.get('mission-clock')).toHaveText('3 / 72 h')
  const actions = [
    'seal',
    'shop',
    'heat',
    'help',
    'rest',
    'heat',
    'help',
    'shop',
    'heat',
    'rest',
    'heat',
    'rest',
    'heat',
    'shop',
    'rest',
    'heat',
    'rest',
  ]
  for (const action of actions) {
    if (await m.get('mission-result').isVisible()) break
    await m.get(`christmas-${action}`).click()
  }
  await m.finish(/The building held together/)
  await expect(m.get('mission-clock')).toHaveText('72 / 72 h')
  await page.getByRole('button', { name: 'Missions', exact: true }).click()
  await page.getByRole('button', { name: 'Main menu', exact: true }).click()
  await m.get('continue').click()
  await expect(m.get('commit')).toBeVisible()
})

type Approach = 'original' | 'contact' | 'supplies'

async function openOperation(m: Missions, id: MissionId, approach: Approach) {
  if (approach === 'original') return m.open(id)
  await m.page.goto('./')
  await m.get('missions').click()
  await m.get(`campaign-${id}`).click()
  if (approach === 'supplies')
    await m.page.getByLabel('Difficulty').selectOption('hard')
  await m.get('field-deploy').click()
  if (approach === 'supplies') await m.get('field-search-0').click()
  await m.get('field-place-1').click()
  await m.get('field-travel').click()
  if (approach === 'contact') await m.get('field-search-0').click()
  await m.get('field-search-1').click()
  if (approach === 'supplies') {
    await m.get('field-place-3').click()
    await m.get('field-travel').click()
    await m.get('field-search-0').click()
  }
  await m.get('field-handoff').click()
  await expect(m.get('mission-clock')).toBeVisible()
}

async function checkReport(m: Missions, id: MissionId, approach: Approach) {
  if (approach === 'original') return
  await expect(
    m.page.getByRole('heading', { name: 'Field report' }),
  ).toBeVisible()
  await m.page.getByRole('button', { name: 'Missions', exact: true }).click()
  await expect(m.get(`campaign-${id}`)).toHaveText('View campaign result')
  await m.get(`campaign-${id}`).click()
  await expect(m.get('mission-result')).toBeVisible()
}

for (const approach of ['contact', 'supplies'] as const) {
  test(`Christmas campaign: ${approach}`, async ({ page }) => {
    const m = new Missions(page)
    await openOperation(m, 'christmas', approach)
    const actions = [
      'seal',
      'seal',
      'shop',
      'heat',
      approach === 'contact' ? 'help' : 'radio',
      'rest',
      'heat',
      approach === 'contact' ? 'help' : 'trade',
      'shop',
      'heat',
      'rest',
      'heat',
      'rest',
      'heat',
      'shop',
      'rest',
      'heat',
      'rest',
    ]
    for (const action of actions) {
      if (await m.get('mission-result').isVisible()) break
      if (
        approach === 'supplies' &&
        (await m.get('christmas-evacuate').isEnabled())
      ) {
        await m.get('christmas-evacuate').click()
        break
      }
      await m.get(`christmas-${action}`).click()
    }
    await m.finish(
      approach === 'contact' ? /The building held together/ : /evacuat|bus/i,
    )
    await checkReport(m, 'christmas', approach)
  })
}

for (const approach of ['original', 'contact', 'supplies'] as const) {
  test.describe(approach, () => {
    test('Power: reroute housing on the schematic and stabilize the city', async ({
      page,
    }) => {
      const m = new Missions(page)
      await openOperation(m, 'power', approach)
      await m.get('power-site-6').click()
      await m.get('power-route').selectOption('0')
      await m.get('power-site-2').click()
      await m
        .get('power-route')
        .selectOption(approach === 'supplies' ? '0' : '2')
      await m.get('power-site-7').click()
      await m.get('power-route').selectOption('2')
      for (let shift = 0; shift < 12; shift++) {
        for (const site of [0, 1, 2, 3, 7]) {
          await m.get(`power-site-${site}`).click()
          if (await m.get('power-repair').isEnabled())
            await m.get('power-repair').click()
        }
        const repairLine = m.get('power-line-1')
        if (await repairLine.isEnabled()) await repairLine.click()
        await m.get('power-commit').click()
      }
      await m.finish(
        approach === 'supplies' ? /Critical services held/ : /City stabilized/,
      )
      await checkReport(m, 'power', approach)
    })

    test('Whiteout: follow the map, pick people up and deliver them to base', async ({
      page,
    }) => {
      const m = new Missions(page)
      await openOperation(m, 'whiteout', approach)
      await expect(m.get('rescue-sector-11')).toContainText('Unscouted')
      await m
        .get('rescue-vehicle')
        .selectOption(approach === 'supplies' ? 'van' : 'scout')
      await m.move(1)
      await m.get('rescue-search').click()
      await m.move(0)
      await m.move(4)
      await m.get('rescue-search').click()
      await m.move(0)
      await expect(
        page.getByText('Total survivors delivered to base: 3'),
      ).toBeVisible()
      const finish = m.get('rescue-finish')
      while (!(await finish.isEnabled())) await m.get('rescue-wait').click()
      await finish.click()
      await m.finish(/Partial evacuation/)
      await checkReport(m, 'whiteout', approach)
    })

    test('Dead Signal: solve and transmit each alternate case using archive evidence', async ({
      page,
    }) => {
      const m = new Missions(page)
      await openOperation(m, 'signal', approach)
      const seen = new Set<number>()
      const attempts = approach === 'original' ? 2 : 1
      for (let i = 0; i < attempts; i++) {
        const answer = /backup/i.test(await m.get('signal-open-3').innerText())
          ? 1
          : 2
        seen.add(answer)
        if (approach === 'supplies') {
          for (const doc of [3, 4, 5]) {
            await m.get(`signal-open-${doc}`).click()
            await m.get('signal-pin').click()
          }
          await m.get(`signal-theory-${answer}`).check()
          await m.get('signal-submit').click()
          await m.finish(/Partial account/)
          break
        }
        for (const open of [3, 4, 5, 0, 1]) {
          await m.get(`signal-open-${open}`).click()
          if (open !== 0) await m.get('signal-pin').click()
          if (open !== 1) await m.get('signal-time').click()
        }
        await m.get('signal-offset').selectOption('-6')
        for (const [a, b] of [
          [0, 5],
          [1, 4],
          [4, 5],
        ]) {
          await m.get(`signal-open-${a}`).click()
          await m.get('signal-partner').selectOption(String(b))
          await m.get('signal-link').click()
        }
        await m.get(`signal-theory-${answer}`).check()
        await m.get('signal-submit').click()
        await m.finish(/Case solved/)
        if (i + 1 < attempts)
          await page.getByRole('button', { name: 'Play again' }).click()
      }
      expect(seen.size).toBe(attempts)
      await checkReport(m, 'signal', approach)
    })

    test('Shelter: win a vote, mediate disputes and keep the residents together', async ({
      page,
    }) => {
      const m = new Missions(page)
      await openOperation(m, 'shelter', approach)
      await m.get('shelter-resident-0').click()
      await m.get('shelter-talk').click()
      if (approach === 'supplies') {
        await m.get('shelter-resident-1').click()
        await m.get('shelter-talk').click()
        await m.get('shelter-vote-2').click()
      } else {
        await m.get('shelter-vote-1').click()
        await expect(
          page.getByText('The ration proposal received 4 of 6 votes.'),
        ).toBeVisible()
      }
      for (let shift = 0; shift < 12; shift++) {
        if (await m.get('shelter-dispute-0').isVisible())
          await m.get('shelter-dispute-0').click()
        if (shift === 1 && approach !== 'supplies') {
          await m.get('shelter-resident-0').click()
          await m.get('shelter-talk').click()
          await m.get('shelter-resident-1').click()
          await m.get('shelter-talk').click()
          await m.get('shelter-vote-0').click()
        }
        if (shift >= 4 && shift % 2 === 0) {
          await m.get('shelter-resident-3').click()
          await m.get('shelter-talk').click()
        }
        if (shift === 6) {
          await m.get('shelter-resident-5').click()
          await m.get('shelter-duty').selectOption('0')
          await m.get('shelter-resident-4').click()
          await m.get('shelter-duty').selectOption('5')
        }
        await m.get('shelter-commit').click()
      }
      await m.finish(/Everyone made it|Shelter held/)
      await checkReport(m, 'shelter', approach)
    })
  })
}
test('Russian catalog and separate saved runs', async ({ page }) => {
  const m = new Missions(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('./')
  await page.getByRole('button', { name: 'Language', exact: true }).click()
  await m.get('missions').click()
  await expect(
    page.getByRole('heading', { name: 'Кампании', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Мёртвый сигнал' }),
  ).toBeVisible()
  await m.get('mission-christmas').click()
  await m.get('christmas-seal').click()
  await page.getByRole('button', { name: 'К миссиям', exact: true }).click()
  await m.get('mission-power').click()
  await m.get('power-commit').click()
  await page.getByRole('button', { name: 'К миссиям', exact: true }).click()
  await m.get('mission-christmas').click()
  await expect(m.get('mission-clock')).toHaveText('3 / 72 ч')
  expect(errors).toEqual([])
})

test('campaign reconnaissance saves fog, discoveries, and the final branching decision', async ({
  page,
}) => {
  const m = new Missions(page)
  const open = async () => {
    await m.get('missions').click()
    await m.get('campaign-signal').click()
  }
  await page.goto('./')
  await open()
  await page.getByLabel('Difficulty').selectOption('easy')
  await m.get('field-deploy').click()
  await expect(m.get('field-place-3')).toBeDisabled()
  await m.get('field-search-0').click()
  await m.get('field-place-1').click()
  await m.get('field-travel').click()
  await m.get('field-search-0').click()
  await m.get('field-search-1').click()
  await page.reload()
  await open()
  await expect(m.get('field-place-3')).toBeEnabled()
  await m.get('field-place-3').click()
  await m.get('field-travel').click()
  await m.get('field-search-0').click()
  await m.get('field-place-1').click()
  await m.get('field-travel').click()
  await m.get('field-place-0').click()
  await m.get('field-travel').click()
  await m.get('field-place-2').click()
  await m.get('field-travel').click()
  await m.get('field-search-0').click()
  await page.getByRole('button', { name: 'People', exact: true }).click()
  await m.get('field-share').click()
  await expect(m.get('field-share')).toHaveCount(0)
  await page.getByRole('button', { name: 'Objectives', exact: true }).click()
  await expect(page.getByText('2/2', { exact: true })).toBeVisible()
  await m.get('field-handoff').click()
  const answer = /backup/i.test(await m.get('signal-open-3').innerText())
    ? 1
    : 2
  for (const open of [3, 4, 5]) {
    await m.get(`signal-open-${open}`).click()
    await m.get('signal-pin').click()
  }
  await m.get(`signal-theory-${answer}`).check()
  await m.get('signal-submit').click()
  await m.finish(/Passed to the next shift/)
  await checkReport(m, 'signal', 'contact')
})

test('the mobile field map uses the full panel, and installing supplies changes the operation', async ({
  page,
}) => {
  const m = new Missions(page)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`)
  })
  await page.goto('./')
  await m.get('missions').click()
  await m.get('campaign-signal').click()
  await m.get('field-deploy').click()
  const map = page.getByRole('region', { name: 'Scroll map' })
  const panel = page
    .getByRole('heading', { name: 'Field map' })
    .locator('..')
    .locator('..')
  const mapWidth = await map.evaluate((node) => node.clientWidth)
  const panelWidth = await panel.evaluate((node) => node.clientWidth)
  expect(mapWidth).toBeGreaterThan(panelWidth * 0.8)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  expect(await map.evaluate((node) => node.scrollWidth)).toBeGreaterThan(
    mapWidth,
  )
  await page.getByRole('button', { name: 'Zoom out' }).click()
  await m.get('field-search-0').click()
  await m.get('field-place-1').click()
  await m.get('field-travel').click()
  await m.get('field-search-1').click()
  await m.get('field-place-3').click()
  await m.get('field-travel').click()
  await m.get('field-search-0').click()
  await m.get('field-place-1').click()
  await m.get('field-travel').click()
  await m.get('field-place-0').click()
  await m.get('field-travel').click()
  await page.getByRole('button', { name: 'Kit', exact: true }).click()
  await m.get('field-install').click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Preparation complete' }),
  ).toBeVisible()
  await m.get('field-handoff').click()
  await expect(m.get('signal-open-0')).toContainText('Opened')
  await expect(m.get('signal-open-1')).toContainText('Opened')
  await expect(errors).toEqual([])
})
