import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { extractZip } from '../desktop/transfer.mjs'
import assert from 'node:assert/strict'
import { arcade } from '../shared/arcade.mjs'

async function checkLunarReactor(p) {
  await p.click('#pause')
  const lang = () => p.locator('html').getAttribute('lang')
  const before = await lang()
  assert.ok(['zh-CN', 'en'].includes(before))
  const toggle = p.locator('[data-act="language"]')
  await toggle.click()
  assert.equal(await lang(), before === 'en' ? 'zh-CN' : 'en')
  await toggle.click()
  assert.equal(await lang(), before)
  await p.click('[data-act="leave"]')
}

export async function checkArcade(p, base, dir) {
  await p.setViewportSize({ width: 1280, height: 720 })
  await p.goto(base + '#/arcade')
  await p.locator('.arcade').waitFor()
  await p.screenshot({ path: dir + '/arcade.png', fullPage: true })
  assert.equal(await p.locator('.arcade article').count(), arcade.length)
  for (const entry of arcade) {
    await p.getByLabel('试玩' + entry.title).click()
    if (entry.id === 'lunar-reactor') {
      await checkLunarReactor(p)
      await p.locator('.arcade').waitFor()
      await p.goto(base + '#/game/studio-lunar-reactor')
      await p.getByRole('button', { name: '直接试玩', exact: true }).click()
      await p.waitForSelector('#pause')
      await p.goto(base + '#/arcade')
      continue
    }
    await p.getByText('开始游戏', { exact: true }).waitFor()
    assert.equal(await p.title(), entry.title)
    if (entry.id === 'wind') await p.screenshot({ path: dir + '/start.png' })
    await p.click('#start')
    await p.waitForSelector('#pause')
    await p.waitForTimeout(entry.id === 'neon' ? 1600 : 350)
    await p.screenshot({ path: dir + '/arcade-' + entry.id + '.png' })
    await p.keyboard.press('Escape')
    await p.getByText('暂停中').waitFor()
    await p.click('#start')
    await p.click('#pause')
    await p.click('#restart')
    assert.ok(await p.locator('section').isHidden())
    await p.click('#pause')
    await p.click('#back')
    await p.locator('.arcade').waitFor()
    const key = entry.related ? 'community-' + entry.art : 'studio-' + entry.id
    await p.goto(base + '#/game/' + key)
    const quick = p.getByRole('button', {
      name: entry.related ? '试玩同类原创《' + entry.title + '》' : '直接试玩',
      exact: true,
    })
    await quick.waitFor()
    await quick.click()
    await p.waitForSelector('#start')
    assert.equal(await p.title(), entry.title)
    await p.goto(base + '#/arcade')
  }
  const tmp = await mkdtemp(join(tmpdir(), 'opengame-arcade-'))
  try {
    const zip = join(tmp, 'collection.zip')
    const [download] = await Promise.all([p.waitForEvent('download'), p.getByText('下载离线合集').click()])
    await download.saveAs(zip)
    await extractZip(zip, tmp, AbortSignal.timeout(15000))
    await p.goto(pathToFileURL(join(tmp, 'index.html')).href)
    assert.equal(await p.locator('section a').count(), arcade.length)
    await p.screenshot({ path: dir + '/collection.png', fullPage: true })
    for (const { title, id } of arcade) {
      await p.locator('section a').filter({ hasText: title }).click()
      if (id === 'lunar-reactor') {
        await checkLunarReactor(p)
        await p.locator('section a').first().waitFor()
        continue
      }
      await p.getByText('开始游戏', { exact: true }).waitFor()
      if (id === 'isles') {
        await p.setViewportSize({ width: 390, height: 844 })
        await p.click('#extra')
        const box = await p.locator('canvas').boundingBox()
        const tap = (x, y) =>
          p.mouse.click(box.x + (1 - y / 720) * box.width, box.y + (x / 1280) * box.height)
        await tap(1040, 475)
        await p.waitForTimeout(120)
        await tap(457, 412)
        await p.waitForFunction(() => JSON.parse(localStorage.getItem('isles-creative-1'))?.[40]?.[0] === 4)
        await p.screenshot({ path: dir + '/arcade-portrait.png' })
        await p.setViewportSize({ width: 1280, height: 720 })
      } else await p.click('#start')
      await p.click('#pause')
      await p.click('#back')
      await p.locator('section a').first().waitFor()
    }
    await p.goto('about:blank')
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }
  console.log('OK extracted offline collection, file launches and rotated canvas input')
  console.log('OK', arcade.length, 'playable games: gallery, details, controls and navigation')
}
