import { arcade } from '../shared/arcade.mjs'
import { _electron as electron } from 'playwright'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
const home = await mkdtemp(join(tmpdir(), 'opengame-ui-'))
const screenshots = resolve('.work/smoke')
await mkdir(screenshots, { recursive: true })
const env = { ...process.env, OPENGAME_TEST_HOME: home }
const app = await electron.launch({ args: ['.'], env, timeout: 50000 })
const errors = []
try {
  const p = await app.firstWindow()
  p.setDefaultTimeout(30000)
  const handle = (page) => {
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 180))
    })
  }
  handle(p)
  const btn = (name, parent = p) => parent.getByRole('button', { name, exact: true }).first()
  const dialog = () => p.getByRole('dialog')
  const snap = async (name) => p.screenshot({ path: join(screenshots, name + '.png') })
  await btn('免费安装').waitFor()
  await p.evaluate(() => document.fonts.ready)
  await snap('home')
  await btn('下一款').click()
  await p.locator('h1').getByText('霓虹疾驰').waitFor()
  await btn('上一款').click()
  await btn('加入心愿单', p.locator('.hero')).click()
  await p.locator('.nav').filter({ hasText: '心愿单' }).click()
  assert.equal(await p.locator('.card').count(), 1)
  await p.reload()
  await p.locator('.cardTitle').filter({ hasText: '风屿行者' }).click()
  await btn('移出心愿单').click()
  console.log('OK carousel, wishlist, persistence, details')
  for (const [i, title] of ['风屿行者', '霓虹疾驰', '麦田小筑', '墨影江湖', '孤星远航'].entries()) {
    if (i) {
      await p.getByRole('textbox', { name: '搜索游戏' }).fill(title)
      await p.locator('.cardTitle').filter({ hasText: title }).click()
    }
    await btn('免费安装').click()
    if (!i) await snap('confirm')
    await btn('确认安装').click()
    await p.locator('.listRow').filter({ hasText: title }).waitFor()
    const willOpen = app.waitForEvent('window', { timeout: 45000 })
    await btn('开始游戏', p.locator('.listRow').filter({ hasText: title })).click()
    const game = await willOpen
    handle(game)
    await game.locator('body').waitFor({ timeout: 30000 })
    await game.getByText('开始游戏', { exact: false }).click({ timeout: 30000 })
    await game.keyboard.press('Space')
    await game.waitForTimeout(280)
    assert.equal(await game.evaluate(() => typeof window.openGame), 'undefined')
    assert.ok(await game.locator('section').isHidden())
    await game.screenshot({ path: join(screenshots, 'play-' + i + '.png') })
    await game.keyboard.press('Escape')
    await game.getByText('暂停中').waitFor()
    await game.close()
    console.log('OK installed and played', title)
  }
  await snap('downloads')
  await btn('即点即玩').click()
  const refused = await p.evaluate(() => window.openGame.invoke('arcade', '../admin'))
  assert.match(refused.error, /未知试玩/)
  for (const { title, id } of arcade) {
    const opening = app.waitForEvent('window', { timeout: 30000 })
    await btn('试玩' + title).click()
    const game = await opening
    handle(game)
    if (id === 'lunar-reactor') {
      await game.click('#pause')
      await game.click('[data-act="language"]')
      assert.equal(await game.evaluate(() => typeof window.openGame), 'undefined')
      await game.close()
      console.log('OK instant play', title)
      continue
    }
    await game.click('#start')
    await game.waitForTimeout(170)
    assert.equal(await game.title(), title)
    assert.equal(await game.evaluate(() => typeof window.openGame), 'undefined')
    await game.keyboard.press('Escape')
    await game.getByText('暂停中').waitFor()
    await game.close()
    console.log('OK instant play', title)
  }
  await p.locator('.nav').filter({ hasText: '我的游戏库' }).click()
  await p.locator('.cardTitle').filter({ hasText: '风屿行者' }).click()
  await snap('details')
  await btn('卸载').click()
  await btn('确认卸载').click()
  await btn('免费安装').waitFor()
  await btn('发布游戏').click()
  await p.getByPlaceholder('owner/repo').waitFor()
  await snap('developer')
  if (process.env.LIVE) {
    await p.getByPlaceholder('owner/repo').fill('luanti-org/luanti')
    await p.getByPlaceholder('默认读取最新版本').fill('5.18.0')
    await btn('读取版本').click()
    await p.locator('.target').waitFor({ timeout: 40000 })
    const asset = p.locator('.target select').first()
    const opts = await asset.locator('option').allTextContents()
    const idx = opts.findIndex((s) => s.includes('arm64.zip'))
    assert.ok(idx >= 0)
    await asset.selectOption(String(idx))
    await p.getByPlaceholder('MyGame.app 或 bin/game.exe').fill('luanti.app')
    await p.locator('[name=tags]').fill('沙盒')
    await p.locator('[name=ai]').fill('未声明')
    await p.locator('[name=summary]').fill('本机测试')
    await btn('加入个人目录').click()
    await btn('免费安装').click()
    await btn('确认安装').click()
    await btn('暂停').click()
    await btn('继续').click()
    await p.locator('.listRow').filter({ hasText: 'luanti' }).first().waitFor({ timeout: 180000 })
    await btn('检查更新').click()
    await btn('更新').waitFor({ timeout: 30000 })
    await snap('updates')
    await btn('更新').click()
    await btn('确认更新').click()
    await p
      .locator('.listRow')
      .filter({ hasText: 'luanti' })
      .filter({ hasNotText: '5.18.0' })
      .first()
      .waitFor({ timeout: 180000 })
    await p.locator('.listRow').filter({ hasText: 'luanti' }).first().locator('.listInfo').click()
    await btn('切换至 v5.18.0').click()
    await btn('确认切换').click()
    await p.getByText('已安装 v5.18.0').waitFor()
    await snap('rollback')
    await btn('卸载').click()
    await btn('确认卸载').click()
    console.log('OK live personal import, pause, resume, update, rollback, uninstall')
  }
  await btn('设置').click()
  await p.getByRole('checkbox').uncheck()
  assert.equal(await p.getByRole('checkbox').isChecked(), false)
  await p.reload()
  await p.getByRole('checkbox').waitFor()
  assert.equal(await p.getByRole('checkbox').isChecked(), false)
  assert.deepEqual(errors, [])
  console.log('OK uninstall, preferences and zero renderer errors')
} catch (e) {
  console.error(errors)
  const p = app.windows()[0]
  if (p) {
    console.log((await p.locator('body').innerText()).slice(-650))
    await p.screenshot({ path: join(screenshots, 'error.png') })
  }
  throw e
} finally {
  await app.close()
  await rm(home, { recursive: true, force: true })
}
