import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { makeIssue, game, release } from './review-fixture.mjs'
import { owner, fingerprint } from '../shared/owner.mjs'

export async function adminChecks(browser, base, dir) {
  const p = await browser.newPage()
  const problems = []
  p.setDefaultTimeout(9000)
  p.on('pageerror', (e) => problems.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text())
  })
  const live = JSON.parse(readFileSync('dist/catalog.json'))
  let user = { ...owner, id: 1 },
    issues = [],
    last
  const records = {}
  const headers = { 'Access-Control-Allow-Origin': '*' }
  const token = 'github_pat_browser_fixture'
  await p.route('https://prodthinkpm.github.io/**', (route) => {
    assert.equal(route.request().headers().authorization, undefined)
    return route.fulfill({ json: live, headers })
  })
  await p.route('https://api.github.com/**', (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname
    const reply = (json) => route.fulfill({ json, headers })
    if (path.includes('/releases/tags/')) {
      assert.equal(route.request().headers().authorization, undefined)
      return reply(release)
    }
    assert.equal(route.request().headers().authorization, 'Bearer ' + token)
    if (path === '/user') return reply(user)
    if (path.endsWith('moderation.json')) return reply(records)
    if (path.endsWith('/issues')) return reply(issues)
    if (path.endsWith('/dispatches')) {
      const { ref, inputs } = route.request().postDataJSON()
      assert.equal(ref, 'main')
      last = inputs
      if (inputs.operation === 'approve') {
        records[inputs.number] = {
          ...inputs,
          action: 'approve',
          run: '123',
          date: new Date().toISOString(),
          id: game.id,
          version: game.version,
        }
        live.games.push(game)
      }
      return reply({ workflow_run_id: 123 })
    }
    if (path.endsWith('/runs/123')) return reply({ status: 'completed', conclusion: 'success' })
    problems.push('unknown endpoint ' + path)
    return route.abort()
  })
  async function capture(name) {
    for (const width of [1360, 390]) {
      await p.setViewportSize({ width, height: width === 390 ? 844 : 900 })
      await p.evaluate(() => document.fonts.ready)
      const total = await p.evaluate(() => document.documentElement.scrollWidth)
      assert.ok(total <= width, 'admin overflow ' + total + ' vs ' + width)
      await p.screenshot({ path: dir + '/admin-' + name + '-' + width + '.png', fullPage: true })
    }
  }
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  async function login() {
    await p.locator('#key').fill(token)
    await click('验证 GitHub 身份')
  }
  await p.goto(base + 'admin/')
  await capture('login')
  await login()
  await p.getByRole('alert').waitFor()
  assert.equal(await p.locator('#key').inputValue(), '')
  assert.equal(await p.locator('.desk').count(), 0)
  user = owner
  await login()
  await p.getByText('暂时没有待审投稿').waitFor()
  assert.deepEqual(await p.evaluate(() => [localStorage.length, sessionStorage.length, location.hash]), [
    0,
    0,
    '',
  ])
  await capture('empty')
  const issue = makeIssue()
  issues = [
    issue,
    { ...issue, number: 32, title: '[投稿] 缺少资料', body: '<script>throw Error()</script>' },
    { ...issue, number: 33, pull_request: {} },
    { ...issue, number: 34, title: '[反馈] 不应展示', body: 'hello' },
  ]
  await click('刷新')
  await p.getByText('摘要与大小均匹配').waitFor()
  assert.equal(await p.locator('.inbox button').count(), 2)
  await capture('queue')
  await p.getByText('[投稿] 缺少资料', { exact: true }).click()
  assert.ok(await p.getByRole('button', { name: '通过并上架' }).isDisabled())
  await click('要求修改')
  await p.getByRole('dialog').getByText('公开审核意见').waitFor()
  await click('取消')
  await p.getByLabel('搜索投稿').fill('skyland')
  await p.getByText('摘要与大小均匹配').waitFor()
  await click('通过并上架')
  await p.locator('dialog textarea').fill('仅测试')
  await p.locator('dialog input').check()
  await click('确认通过并上架')
  await p.getByText('审核通过，目录已部署。').waitFor()
  assert.equal(last.operation, 'approve')
  assert.equal(last.snapshot, await fingerprint(issue))
  await p.locator('nav button').filter({ hasText: '已通过' }).click()
  await p.getByText('仅测试').waitFor()
  assert.equal(await p.getByRole('button', { name: '通过并上架' }).count(), 0)
  await click('退出')
  await p.locator('#key').waitFor()
  assert.equal(await p.locator('#key').inputValue(), '')
  assert.deepEqual(problems, [])
  await p.close()
  console.log('OK admin: owner, signed-out state, safe rendering, queue, approval, desktop and mobile')
}
