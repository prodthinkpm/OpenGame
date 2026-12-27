import { Library, gameKey } from '../desktop/library.mjs'
import { fetchJSON } from '../desktop/transfer.mjs'
import { apiURL, upstream, assetFromRelease, gameSchema } from '../shared/protocol.mjs'
import { mkdtemp, rm, readFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'

const tmp = await mkdtemp(join(tmpdir(), 'opengame-live-'))
const game = gameSchema.parse(JSON.parse(await readFile('catalog/games/luanti.json', 'utf8')))
const key = gameKey('personal', game)
const lib = new Library(tmp)
try {
  const [a, b] = await Promise.all(['5.18.0', '5.18.1'].map((v) => fetchJSON(apiURL(game.repo, v))))
  const old = {
    ...game,
    tag: a.tag_name,
    version: a.tag_name,
    assets: [
      assetFromRelease(
        a.assets.find((f) => f.name.endsWith('macos12.3_arm64.zip')),
        'macos',
        'arm64',
        'luanti.app',
      ),
    ],
  }
  const next = upstream(old, old.assets[0], b)
  assert.equal(next.assets[0].sha256, game.assets.find((f) => f.arch === 'arm64').sha256)
  for (const entry of [old, next]) {
    console.log('Fetching GitHub', entry.assets[0].name)
    lib.enqueue(entry, entry.assets[0], 'personal', true)
    const phases = new Set()
    while (lib.controllers.size) {
      const t = lib.tasks[key]
      if (t && !phases.has(t.phase)) {
        console.log(t.phase)
        phases.add(t.phase)
      }
      await sleep(25)
    }
    assert.equal(lib.tasks[key]?.error, undefined)
    const item = lib.items[key]
    assert.equal(item.current.game.version, entry.version)
    assert.ok(
      (await stat(join(tmp, key, item.current.folder, 'luanti.app/Contents/MacOS/luanti'))).size > 0,
    )
    console.log('Installed', item.current.game.version)
  }
  const restore = new Library(tmp)
  await restore.rollback(key)
  assert.equal(restore.items[key].current.game.version, '5.18.0')
  console.log('Restart, rollback OK')
  restore.uninstall(key)
  assert.deepEqual(new Library(tmp).items, {})
  await assert.rejects(stat(join(tmp, key)))
  console.log('Uninstall OK')
} finally {
  await rm(tmp, { recursive: true, force: true })
}
