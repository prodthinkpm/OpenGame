import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtemp, rm, writeFile, mkdir, readFile, stat } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import yazl from 'yazl'
import { Library, digest, gameKey } from '../desktop/library.mjs'
import { Service } from '../desktop/service.mjs'
import { extractZip, download } from '../desktop/transfer.mjs'
import { gameSchema } from '../shared/protocol.mjs'

async function sandbox(t) {
  const dir = await mkdtemp(join(tmpdir(), 'og-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}
async function archive(files = [['game.exe', 'a']]) {
  const zip = new yazl.ZipFile(),
    chunks = []
  for (const [name, contents, mode] of files) zip.addBuffer(Buffer.from(contents), name, { mode })
  zip.end()
  for await (const chunk of zip.outputStream) chunks.push(chunk)
  return Buffer.concat(chunks)
}
function game(bytes, version = '1.0.0', id = 'test') {
  return gameSchema.parse({
    id,
    title: 'Fixture',
    repo: 'user/game',
    author: 'tester',
    summary: 'test',
    tags: ['Adventure'],
    ai: 'none',
    date: '2026-12-09',
    version,
    tag: 'v' + version,
    changes: 'update',
    assets: [
      {
        platform: 'windows',
        arch: 'x64',
        name: 'game.zip',
        size: bytes.length,
        sha256: digest(bytes),
        entry: 'game.exe',
      },
    ],
  })
}
async function idle(lib) {
  for (let i = 0; i < 1500; i++) {
    if (!lib.controllers.size) return
    await sleep(10)
  }
  throw Error('Queue timeout')
}
test('失败不覆盖旧版本，升级后仅保留两版，重启、回滚、卸载', async (t) => {
  const dir = await sandbox(t)
  const files = {
    v1: await archive(),
    v2: await archive([['game.exe', 'b']]),
    v3: await archive([['game.exe', 'c']]),
  }
  const lib = new Library(dir, {
    request: async (url) => new Response(files[url.pathname.split('/').at(-2)]),
  })
  function install(v, change = {}) {
    const g = game(files['v' + v], String(v))
    return lib.enqueue(g, { ...g.assets[0], ...change }, 'test')
  }
  const key = install(1)
  await idle(lib)
  const dir1 = join(dir, key, lib.items[key].current.folder)
  assert.throws(() => install(1), /相同或更高/)
  install(2, { sha256: '0'.repeat(64) })
  await idle(lib)
  assert.match(lib.tasks[key].error, /SHA-256/)
  assert.equal(lib.items[key].current.game.version, '1')
  await assert.rejects(stat(join(dir, key, 'download.part')))
  lib.action(key, 'cancel')
  install(2, { entry: 'missing.exe' })
  await idle(lib)
  assert.equal(lib.tasks[key].phase, 'failed')
  assert.equal(await readFile(join(dir1, 'game.exe'), 'utf8'), 'a')
  lib.action(key, 'cancel')
  install(2)
  await idle(lib)
  assert.equal(lib.items[key].previous.game.version, '1')
  install(3)
  await idle(lib)
  await assert.rejects(stat(dir1))
  const reopened = new Library(dir)
  await reopened.rollback(key)
  assert.equal(reopened.items[key].current.game.version, '2')
  assert.equal(reopened.items[key].previous.game.version, '3')
  reopened.uninstall(key)
  assert.deepEqual(new Library(dir).items, {})
  await assert.rejects(stat(join(dir, key)))
})
test('多任务排队，暂停和取消后重启可恢复', async (t) => {
  const dir = await sandbox(t),
    bytes = await archive()
  const lib = new Library(dir, { request: async () => new Response(bytes) })
  const first = game(bytes),
    second = game(bytes, '1.0.0', 'second')
  const key = lib.enqueue(first, first.assets[0], 'personal')
  const key2 = lib.enqueue(second, second.assets[0], 'personal')
  assert.throws(() => lib.enqueue(first, first.assets[0], 'personal'))
  assert.equal(lib.tasks[key2].phase, 'queued')
  lib.action(key2, 'cancel')
  lib.action(key, 'pause')
  await idle(lib)
  assert.equal(lib.tasks[key].phase, 'paused')
  assert.ok(!lib.tasks[key2])
  const restored = new Library(dir, { request: async () => new Response(bytes) })
  restored.action(key, 'resume')
  await idle(restored)
  assert.ok(restored.items[key])
  assert.deepEqual(restored.tasks, {})
})
test('HTTP 206 续传，HTTP 200 从头重下，错误范围拒绝拼接', async (t) => {
  const dir = await sandbox(t),
    data = await archive()
  const g = game(data),
    part = join(dir, 'download.part')
  const input = {
    game: g,
    asset: g.assets[0],
    signal: new AbortController().signal,
    part,
    report: () => {},
  }
  for (const status of [206, 200, 416]) {
    await writeFile(part, data.subarray(0, 5))
    const task = download({
      ...input,
      request: async (_url, { headers }) => {
        assert.equal(headers.Range, 'bytes=5-')
        if (status === 200) return new Response(data)
        return new Response(data.subarray(5), {
          status: 206,
          headers: {
            'Content-Range':
              status === 416 ? 'bytes 0-4/5' : 'bytes 5-' + (data.length - 1) + '/' + data.length,
          },
        })
      },
    })
    if (status === 416) await assert.rejects(task, /断点/)
    else {
      await task
      assert.deepEqual(await readFile(part), data)
    }
  }
})
test('拒绝符号链接、大小写冲突和超额解压', async (t) => {
  const root = await sandbox(t),
    file = join(root, 'a.zip'),
    signal = new AbortController().signal
  for (const [i, files] of [
    [['link', '/etc', 0o120777]],
    [
      ['game', 'x'],
      ['Game', 'xx'],
    ],
    [['huge', 'x'.repeat(1025)]],
  ].entries()) {
    const dir = join(root, 'trial' + i)
    await mkdir(dir)
    await writeFile(file, await archive(files))
    await assert.rejects(extractZip(file, dir, signal, 1024), /不安全|超出/)
  }
})
test('拒绝 ZIP 路径穿越，不创建越界文件', async (t) => {
  const root = await sandbox(t),
    file = join(root, 'a.zip'),
    dir = join(root, 'stage')
  await mkdir(dir)
  const raw = await archive([['abc/tmp', 'forbidden']])
  for (const at of [raw.indexOf('abc/tmp'), raw.lastIndexOf('abc/tmp')]) raw.write('../hack', at)
  await writeFile(file, raw)
  await assert.rejects(extractZip(file, dir, new AbortController().signal))
  await assert.rejects(stat(join(root, 'hack')))
})
test('按来源隔离游戏，只有用户确认的附件可安装，断网保留上次订阅', async (t) => {
  const root = await sandbox(t),
    g = game(await archive())
  const url = 'https://tester.github.io/catalog/catalog.json'
  const feed = { schema: 1, name: 'Community', games: [g] }
  await writeFile(join(root, 'catalog.json'), JSON.stringify(feed))
  const svc = new Service(
    root,
    root,
    () => {},
    async () => Response.json(feed),
  )
  await svc.subscribe(url)
  assert.equal(svc.state().games.length, 2)
  await assert.rejects(svc.subscribe(url), /已订阅/)
  const key = svc.personal(g)
  assert.notEqual(key, gameKey(url, g))
  assert.throws(() => svc.install(key, 'wrong'))
  assert.throws(() => svc.personal(g), /ID/)
  const offline = new Service(
    root,
    root,
    () => {},
    async () => {
      throw Error('offline')
    },
  )
  await offline.check(true)
  assert.equal(offline.state().games.length, 3)
  assert.match(offline.state().errors[0], /offline/)
  offline.forget(url)
  assert.equal(offline.state().games.length, 2)
})
test('开发者更新不会在后台自行安装', async (t) => {
  const root = await sandbox(t),
    g = game(await archive())
  await writeFile(join(root, 'catalog.json'), JSON.stringify({ schema: 1, name: 'Community', games: [g] }))
  const svc = new Service(
    root,
    root,
    () => {},
    async () =>
      Response.json({
        tag_name: 'v1.1.0',
        published_at: '2026-12-22T00:00:00Z',
        assets: [{ name: 'game.zip', state: 'uploaded', size: 90, digest: 'sha256:' + 'b'.repeat(64) }],
      }),
  )
  svc.platform = 'windows'
  svc.arch = 'x64'
  const key = gameKey('community', g)
  svc.library.items[key] = { key, source: 'community', current: { game: g, asset: g.assets[0] } }
  await svc.check(true)
  assert.equal(svc.state().games[0].version, '1.1.0')
  assert.equal(svc.state().games[0].direct, true)
  assert.equal(svc.library.items[key].current.game.version, '1.0.0')
  assert.deepEqual(svc.library.tasks, {})
})
