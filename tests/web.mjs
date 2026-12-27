import { checkArcade } from './arcade-web.mjs'
import { chromium } from 'playwright'
import { adminChecks } from './admin-web.mjs'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 4278 } })
const browser = await chromium.launch(process.env.CI ? {} : { channel: 'chrome' })
const errors = []
try {
  const dir = '.work/browser'
  await mkdir(dir, { recursive: true })
  const p = await browser.newPage()
  p.setDefaultTimeout(6500)
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const base = server.resolvedUrls.local[0]
  await adminChecks(browser, base, dir)
  for (const w of [1440, 1024, 390]) {
    await p.setViewportSize({ width: w, height: w === 390 ? 844 : 930 })
    for (const path of [
      'discover',
      'all',
      'game/community-luanti',
      'game/studio-wind',
      'developer',
      'sources',
      'settings',
      'downloads',
      'library',
    ]) {
      await p.goto(base + '#/' + path)
      await p.waitForSelector('.contents > :not(p)')
      await p.evaluate(() => document.fonts.ready)
      await p.waitForTimeout(120)
      const width = await p.evaluate(() => document.documentElement.scrollWidth)
      assert.ok(width <= w, path + ' overflow ' + width + ' / ' + w)
      if (w !== 1024 || path === 'discover')
        await p.screenshot({ path: dir + '/' + w + '-' + path.replace('/', '-') + '.png' })
    }
  }
  await p.goto(base + '#/discover')
  await p.getByRole('button', { name: '下载客户端', exact: true }).click()
  const links = await p.locator('.clientLinks a.listRow').evaluateAll((nodes) => nodes.map((a) => a.href))
  assert.equal(links.length, 3)
  assert.ok(
    links.every((url) => url.startsWith('https://github.com/') && url.includes('/releases/download/v')),
  )
  await p.getByLabel('关闭').click()
  await p.getByText('查看详情').click()
  await p.getByText('获取游戏').click()
  const [download] = await Promise.all([
    p.waitForEvent('download'),
    p.locator('dialog a[download]').click(),
  ])
  assert.equal(download.suggestedFilename(), 'wind-1.1.0.zip')
  await p.getByLabel('关闭').click()
  await p.getByLabel('搜索游戏').fill('沙盒')
  await p.getByText('Luanti', { exact: true }).click()
  await p.getByText('发行信息').waitFor()
  await checkArcade(p, base, dir)
  assert.deepEqual(errors, [])
  console.log('OK production site: 27 desktop/mobile routes, download and search')
} finally {
  await browser.close()
  await server.close()
}
