import { chromium } from '@playwright/test'

const base = 'http://127.0.0.1:4173'
const output = 'public/media'

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [source, target] of [
  ['/onepager.html', 'blackout72-onepager-ru.pdf'],
  ['/onepager-en.html', 'blackout72-onepager-en.pdf'],
] as const) {
  await page.goto(`${base}${source}`, { waitUntil: 'networkidle' })
  await page.emulateMedia({ media: 'print' })
  await page.pdf({
    path: `${output}/${target}`,
    format: 'A4',
    printBackground: true,
    margin: { top: '0', right: '0', bottom: '0', left: '0' },
  })
  console.log('saved', target)
}
await browser.close()
