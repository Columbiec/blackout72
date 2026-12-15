import { expect, type Page } from '@playwright/test'
import type { ScenarioId } from '../src/scenarios'
export const strokes = {
  hospital: ['2213', '1233', '112', '1233'],
  water: ['1223', '1123', '122333', '121312'],
  radio: ['112223', '312', '3111223', '312121'],
}
export async function restore(page: Page, id: ScenarioId, ch: number) {
  const n = (x: string) => page.getByTestId('n-' + x).click()
  for (const step of [
    'mapcall',
    'enter',
    'drawer',
    'part',
    'archive',
    'pin',
    'bag',
    'build',
    'use',
    'install',
  ])
    await n(step)
  for (const i of strokes[id][ch]) await n('dial' + (Number(i) - 1))
  await n('finish')
  await expect(page.getByTestId('n-commit')).toBeVisible()
  await n('city')
}
