import test from 'node:test'
import assert from 'node:assert/strict'
import {
  gameSchema,
  catalogSchema,
  sourceURL,
  bestAsset,
  compare,
  safePath,
  releaseURL,
  upstream,
} from '../shared/protocol.mjs'
import { readFileSync } from 'node:fs'
import { releaseResponse, fetchJSON } from '../desktop/transfer.mjs'
const game = gameSchema.parse(JSON.parse(readFileSync('catalog/games/luanti.json')))
const asset = bestAsset(game, 'macos', 'arm64')
test('匹配系统与架构，不会把 x64 安装包交给 ARM', () => {
  assert.match(asset.name, /arm64/)
  assert.equal(bestAsset(game, 'linux', 'x64'), undefined)
  assert.equal(bestAsset(game, 'windows', 'arm64'), undefined)
  assert.equal(bestAsset(game, 'windows', 'x64').platform, 'windows')
})
test('数字版本比较', () => {
  assert.equal(compare('1.0.0', '1'), 0)
  assert.equal(compare('1.10.0', '1.9.9'), 1)
  assert.equal(compare('2.1.1', '2.1.1.1'), -1)
})
test('不允许绝对路径、设备名、大小写盘符、路径穿越或双向文字控制符', () => {
  for (const name of [
    '/game',
    '../game',
    'a//b',
    'a/b/..',
    'a/b/.',
    'test\\game.exe',
    'C:/bin',
    'con.exe',
    'COM9.bin',
    'nul',
    'a:stream',
    'x.',
    'a\u202eexe',
  ])
    assert.equal(safePath(name), false, name)
  assert.ok(safePath('Great Game.app/Contents/MacOS/Game'))
})
test('强制 GitHub 公开仓库、受限附件与入口、独立 SHA-256', () => {
  for (const change of [
    { repo: 'owner/x/y' },
    { repo: 'https://github.com/u/r' },
    { id: '../game' },
    { tag: 'HEAD/a' },
    { version: '-1' },
    { script: 'run' },
  ])
    assert.throws(() => gameSchema.parse({ ...game, ...change }))
  for (const change of [
    { sha256: '1234' },
    { entry: '../hello.app' },
    { entry: 'run.sh' },
    { size: 2 ** 31 },
    { platform: 'any' },
    { name: 'evil.dmg' },
    { name: 'a%2F.zip' },
  ])
    assert.throws(() => gameSchema.parse({ ...game, assets: [{ ...asset, ...change }] }))
  assert.equal(
    releaseURL(game, asset),
    'https://github.com/luanti-org/luanti/releases/download/5.18.1/luanti_5.18.1_macos12.3_arm64.zip',
  )
})
test('目录 ID 不可重复', () =>
  assert.throws(() => catalogSchema.parse({ schema: 1, name: 'x', games: [game, game] })))
test('目录来源限定 GitHub HTTPS，拒绝私有网络和相似域名', () => {
  for (const url of [
    'http://127.0.0.1/a.json',
    'https://site.github.io.evil.org/a.json',
    'https://foo.github.io@evil.org/a.json',
    'https://foo.github.io:456/a.json',
    'https://foo.github.io/a.json?b',
  ])
    assert.throws(() => sourceURL(url))
  for (const url of [
    'https://raw.githubusercontent.com/org/repo/main/catalog.json',
    'https://foo.github.io/repo/catalog.json',
  ])
    assert.equal(sourceURL(url), url)
})
test('只匹配正式新版，忽略预发布、含糊匹配、缺少摘要和降级', () => {
  const file = {
    name: asset.name.replace('5.18.1', '5.19.0'),
    digest: 'sha256:' + 'a'.repeat(64),
    size: 20,
    state: 'uploaded',
  }
  const rel = { tag_name: 'v5.19.0', published_at: '2026-12-01T10:00:00Z', assets: [file] }
  const update = upstream(game, asset, rel)
  assert.equal(update.assets[0].sha256, 'a'.repeat(64))
  for (const change of [
    { draft: true },
    { prerelease: true },
    { assets: [file, file] },
    { assets: [{ ...file, digest: null }] },
    { tag_name: 'v1.2.2' },
    { tag_name: 'nightly' },
  ])
    assert.equal(upstream(game, asset, { ...rel, ...change }), undefined)
})
test('重定向必须始终属于 GitHub，且跳转次数有限', async () => {
  const url = releaseURL(game, asset)
  const follow = (next) => releaseResponse(url, 0, undefined, async () => Response.redirect(next))
  await assert.rejects(follow('https://example.com/mirror'), /拒绝/)
  await assert.rejects(follow('http://github.com/a'), /拒绝/)
  await assert.rejects(follow(url), /重定向/)
  let n = 0
  const res = await releaseResponse(url, 0, undefined, async () =>
    n++ === 0 ? Response.redirect('https://release-assets.githubusercontent.com/a') : new Response('ok'),
  )
  assert.equal(await res.text(), 'ok')
})
test('目录下载限制与 API 限额提示', async () => {
  await assert.rejects(
    fetchJSON('test', async () => new Response('x'.repeat(7 * 1024 ** 2))),
    /6 MiB/,
  )
  await assert.rejects(
    fetchJSON('test', async () => new Response('', { status: 403 })),
    /受限/,
  )
})
