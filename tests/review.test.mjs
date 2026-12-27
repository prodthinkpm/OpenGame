import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { requestFor } from '../shared/admin-api.mjs'
import {
  authorize,
  requireOwner,
  checkIssue,
  checkInput,
  fingerprint,
  projectId,
  project,
  owner,
} from '../shared/owner.mjs'
import { checkUpdate, parseSubmission, verifyRelease } from '../shared/submission.mjs'
import { applyDecision } from '../scripts/moderate.mjs'
import { digest } from '../desktop/library.mjs'
import { game, release, makeIssue } from './review-fixture.mjs'

const issue = makeIssue()
const input = {
  request: crypto.randomUUID(),
  operation: 'approve',
  number: String(issue.number),
  reason: '已审核',
  snapshot: await fingerprint(issue),
}
function prepare(t) {
  const dir = mkdtempSync(join(tmpdir(), 'opengame-review-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const path of ['catalog/games', 'catalog/reviews']) mkdirSync(join(dir, path), { recursive: true })
  writeFileSync(join(dir, 'catalog/moderation.json'), '{}')
  const get = async (url) => {
    assert.equal(url, 'https://api.github.com/repos/SkyStudio/skyland/releases/tags/5.18.1')
    return release
  }
  return { dir, get, issue, input, run: '127' }
}

test('只有指定的用户、仓库、主分支与首次手动运行可以处理投稿', () => {
  const env = {
    GITHUB_ACTOR: owner.login,
    GITHUB_ACTOR_ID: String(owner.id),
    GITHUB_REPOSITORY: project,
    GITHUB_REPOSITORY_ID: String(projectId),
    GITHUB_REPOSITORY_OWNER_ID: String(owner.id),
    GITHUB_REF: 'refs/heads/main',
    GITHUB_TRIGGERING_ACTOR: owner.login,
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_RUN_ATTEMPT: '1',
  }
  authorize(env)
  for (const key of Object.keys(env)) assert.throws(() => authorize({ ...env, [key]: 'other' }), key)
  assert.throws(() => requireOwner({ login: owner.login, id: 111 }))
  assert.throws(() => requireOwner({ login: 'other', id: owner.id }))
})
test('本机接口限定工作流与分支，拒绝任意路径、命令和非法输入', () => {
  assert.throws(() => requestFor({ task: 'other' }))
  assert.throws(() => requestFor({ task: 'run', id: '1/jobs' }))
  for (const patch of [
    { operation: 'delete' },
    { snapshot: 'x' },
    { number: '-1' },
    { reason: '\r' },
    { reason: ' '.repeat(12) },
    { request: 'no' },
  ])
    assert.throws(() => checkInput({ ...input, ...patch }))
  const request = requestFor({ task: 'dispatch', input: { ...input, ref: 'other', extra: 'hi' } })
  assert.equal(request.path, '/repos/prodthinkpm/OpenGame/actions/workflows/pages.yml/dispatches')
  assert.deepEqual(request.body, { ref: 'main', inputs: input })
})
test('投稿模板兼容 CRLF，拒绝缺少授权、下载地址伪装和恶意入口', () => {
  const body = issue.body
  assert.equal(parseSubmission(body.replaceAll('\n', '\r\n')).game.id, game.id)
  for (const edited of [
    body.replace('[x]', '[ ]'),
    body.replace('github.com', 'example.org'),
    body.replace('```json', 'no'),
    body.replace('skyland"', '../skyland"'),
    body.replace(game.assets[0].entry, '../game.exe'),
  ])
    assert.throws(() => parseSubmission(edited))
})
test('拒绝投稿编辑、换作者、关闭、换编号、PR。新评论不会让已审版本重新入队', async () => {
  for (const change of [
    { number: 1 },
    { user: { login: issue.user.login, id: 2 } },
    { title: '[投稿] 修改' },
    { body: issue.body + ' ' },
    { state: 'closed' },
    { pull_request: {} },
  ]) {
    await assert.rejects(checkIssue({ ...issue, ...change }, input))
  }
  await checkIssue({ ...issue, updated_at: 'now' }, input)
})
test('拒绝草稿、预发布、缺失附件、大小或摘要不符，禁止抢占和版本倒退', () => {
  verifyRelease(game, release)
  for (const patch of [
    { draft: true },
    { prerelease: true },
    { tag_name: 'x' },
    { assets: [] },
    ...['size', 'state', 'digest', 'name'].map((k) => ({
      assets: release.assets.map((a) => ({ ...a, [k]: undefined })),
    })),
  ])
    assert.throws(() => verifyRelease(game, { ...release, ...patch }))
  for (const patch of [
    { version: '0.1' },
    { version: game.version },
    { version: '9.0', repo: 'other/game' },
  ])
    assert.throws(() => checkUpdate({ ...game, ...patch }, game))
  checkUpdate({ ...game, version: '9.0' }, game)
})
test('批准仅写入绑定摘要的目录、审核及记录，重复提交和旧快照不会覆盖', async (t) => {
  const options = prepare(t)
  await assert.rejects(applyDecision({ ...options, get: async () => ({ ...release, assets: [] }) }))
  assert.ok(!existsSync(join(options.dir, 'catalog/games/skyland.json')))
  const files = await applyDecision(options)
  assert.deepEqual(files, [
    'catalog/moderation.json',
    'catalog/games/skyland.json',
    'catalog/reviews/skyland.json',
  ])
  const [history, entry, review] = files.map((f) => JSON.parse(readFileSync(join(options.dir, f))))
  assert.equal(history[31].snapshot, input.snapshot)
  assert.equal(history[31].reviewer, owner.login)
  assert.equal(review.sha256, digest(JSON.stringify(entry)))
  assert.equal(review.state, 'approved')
  await assert.rejects(applyDecision(options), /已处理/)
})
test('资料不全可要求修改或拒绝，不会写入游戏文件。编辑后可重新核验并批准', async (t) => {
  const options = prepare(t)
  for (const action of ['changes', 'reject']) {
    const edited = { ...issue, body: '无效的正文 ' + action }
    const files = await applyDecision({
      ...options,
      issue: edited,
      input: { ...input, operation: action, snapshot: await fingerprint(edited) },
    })
    assert.deepEqual(files, ['catalog/moderation.json'])
  }
  await applyDecision(options)
})
