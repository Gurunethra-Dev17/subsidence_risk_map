import { expect, test } from '@playwright/test'

test('premium overview keeps the map, rankings, data status and compact layout readable', async ({ page }, testInfo) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort())
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Delhi inspection atlas/i })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Inspection priority map' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ward rankings' })).toBeVisible()
  await expect(page.getByText('Inspection priority · 0–100')).toBeVisible()
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('premium-overview.png'), fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('premium-overview-mobile.png'), fullPage: true })
})

test('ward movement scenario uses signed measured rates and the redesigned brief stays compact', async ({ page }, testInfo) => {
  await page.route('https://tiles.openfreemap.org/**', (route) => route.abort())
  await page.goto('/')
  await page.getByRole('button', { name: 'Demo North' }).click()
  await page.getByRole('link', { name: 'Ward Inspector', exact: true }).click()

  const scenario = page.getByRole('region', { name: 'Vertical movement scenario' })
  await expect(scenario).toContainText('Source rate')
  await expect(scenario).toContainText('-6 mm/yr')
  const timeline = scenario.getByRole('slider', { name: 'Scenario timeline in years' })
  await timeline.fill('5')
  await expect(scenario).toContainText('-30.0 mm')
  await expect(scenario).toContainText('Downward movement')
  await expect(scenario).toContainText('not a forecast')
  await page.screenshot({ path: testInfo.outputPath('premium-ward-scenario.png'), fullPage: true })

  await page.getByRole('link', { name: 'Inspection Brief', exact: true }).click()
  const brief = page.getByRole('region', { name: 'Ward inspection brief' })
  await expect(brief.getByRole('img', { name: 'Demo North ward boundary outline' })).toBeVisible()
  await expect(brief.getByRole('heading', { name: 'Priority grid cells' })).toBeVisible()
  await expect(brief).toContainText('Top 10 shown by default')
  await expect(brief.getByRole('rowheader', { name: 'cell-001' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('premium-inspection-brief.png'), fullPage: true })
})
