import { realpath } from 'node:fs/promises'
import { _electron as electron } from 'playwright'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
const tmp = await mkdtemp(join(tmpdir(), 'opengame-pack-'))
const executablePath = resolve(process.argv[2] || 'release/mac-arm64/OpenGame.app/Contents/MacOS/OpenGame')
const app = await electron.launch({ executablePath, args: ['--user-data-dir=' + tmp], timeout: 90000 })
try {
  const win = await app.firstWindow({ timeout: 60000 })
  win.setDefaultTimeout(35000)
  const actual = await app.evaluate(({ app }) => [app.isPackaged, app.getPath('userData')])
  assert.ok(actual[0])
  assert.equal(await realpath(actual[1]), await realpath(tmp))
  await win.getByText('免费安装', { exact: true }).waitFor()
  await win.evaluate(() => document.fonts.ready)
  await mkdir('.work/packaged', { recursive: true })
  await win.screenshot({ path: '.work/packaged/home.png', scale: 'css' })
  await win.getByText('免费安装', { exact: true }).click()
  await win.getByText('确认安装').click()
  const gal = app.waitForEvent('window', { timeout: 45000 })
  await win.getByText('开始游戏', { exact: true }).click()
  const play = await gal
  await play.getByText('开始游戏').click({ timeout: 30000 })
  await play.keyboard.press('Space')
  await play.waitForTimeout(200)
  await play.keyboard.press('Escape')
  await play.getByText('暂停中').waitFor()
  await play.close()
  console.log('OK packaged application, clean profile, bundled game install and launch')
} finally {
  await app.close()
  await rm(tmp, { recursive: true, force: true })
}
