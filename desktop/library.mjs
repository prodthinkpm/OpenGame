import {
  existsSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  renameSync,
  rmSync,
  readdirSync,
  lstatSync,
} from 'node:fs'
import { join } from 'node:path'
import { randomUUID, createHash } from 'node:crypto'
import { download, unpack, checkEntry } from './transfer.mjs'
import { compare, prettyError } from '../shared/protocol.mjs'

export function read(file, fallback) {
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback
}
export function atomic(file, data) {
  const temp = file + '.' + randomUUID() + '.tmp'
  writeFileSync(temp, JSON.stringify(data), { flag: 'wx', mode: 0o600, flush: true })
  renameSync(temp, file)
}
export function digest(value) {
  return createHash('sha256').update(value).digest('hex')
}
export const gameKey = (source, game) => digest(source + '\n' + game.id + '\n' + game.repo.toLowerCase())
const remove = (p) => rmSync(p, { force: true, recursive: true, maxRetries: 3 })
const busy = new Set(['queued', 'downloading', 'verifying', 'installing'])
export class Library {
  constructor(root, { notify = () => {}, request, localDir } = {}) {
    this.root = root
    this.request = request
    this.localDir = localDir
    this.notify = notify
    this.running = new Set()
    this.controllers = new Map()
    mkdirSync(root, { recursive: true })
    this.file = join(root, 'library.json')
    const state = read(this.file, { items: {}, tasks: {} })
    this.items = state.items
    this.tasks = state.tasks
    for (const task of Object.values(this.tasks)) {
      if (busy.has(task.phase)) task.phase = 'paused'
    }
    // A crash before the atomic library write leaves only unreferenced staging folders.
    for (const key of readdirSync(root)) if (/^[\da-f]{64}$/.test(key)) this.clean(key)
  }
  path(key) {
    if (!/^[\da-f]{64}$/.test(key)) throw Error('未知游戏')
    const dir = join(this.root, key)
    if (existsSync(dir) && lstatSync(dir).isSymbolicLink()) throw Error('游戏目录无效')
    return dir
  }
  save() {
    atomic(this.file, { items: this.items, tasks: this.tasks })
    this.notify()
  }
  clean(key) {
    const dir = this.path(key)
    if (!existsSync(dir)) return
    const item = this.items[key]
    for (const sub of readdirSync(dir)) {
      if ([item?.current.folder, item?.previous?.folder].includes(sub)) continue
      if (/^build-[\da-f-]{36}$/.test(sub) || (sub === 'download.part' && !this.tasks[key]))
        remove(join(dir, sub))
    }
  }
  active(key) {
    return this.running.has(key) || !!this.tasks[key]
  }
  enqueue(game, asset, source, direct = false) {
    const key = gameKey(source, game)
    if (this.active(key)) throw Error('请先关闭游戏或完成现有任务')
    const cur = this.items[key]?.current
    if (cur && compare(game.version, cur.game.version) <= 0) throw Error('已安装相同或更高版本')
    this.tasks[key] = { key, game, source, asset, direct, phase: 'queued', received: 0, speed: 0 }
    this.save()
    this.pump()
    return key
  }
  pump() {
    if (this.controllers.size) return
    const task = Object.values(this.tasks).find((t) => t.phase === 'queued')
    if (!task) return
    const controller = new AbortController()
    this.controllers.set(task.key, controller)
    this.perform(task, controller.signal)
      .catch((e) => {
        task.phase = 'failed'
        task.error = prettyError(e)
        this.notify()
      })
      .finally(() => {
        this.controllers.delete(task.key)
        this.pump()
      })
  }
  async perform(task, signal) {
    const { game, asset, source, key, direct } = task
    const dir = this.path(key),
      part = join(dir, 'download.part')
    const folder = 'build-' + randomUUID(),
      stage = join(dir, folder)
    let last = 0,
      base = 0
    const report = (phase, n) => {
      const now = Date.now()
      if (phase === task.phase && now - last < 180 && n !== asset.size) return
      task.speed = phase === 'downloading' && last ? Math.max(0, ((n - base) * 1000) / (now - last)) : 0
      task.received = n
      task.phase = phase
      last = now
      base = n
      this.notify()
    }
    let committed = false
    try {
      mkdirSync(dir, { recursive: true })
      const local = source === 'studio' ? join(this.localDir, asset.name) : undefined
      await download({ game, asset, part, signal, local, report, request: this.request })
      signal.throwIfAborted()
      report('installing', asset.size)
      mkdirSync(stage)
      await unpack(part, stage, asset, signal)
      signal.throwIfAborted()
      const old = this.items[key]
      this.items[key] = {
        key,
        source,
        current: { folder, game, asset, direct, installedAt: Date.now() },
        previous: old?.current,
        seconds: old?.seconds || 0,
        lastPlayed: old?.lastPlayed,
      }
      delete this.tasks[key]
      try {
        this.save()
        committed = true
      } catch (e) {
        if (old) this.items[key] = old
        else delete this.items[key]
        this.tasks[key] = task
        throw e
      }
    } catch (e) {
      if (signal.reason === 'cancel') delete this.tasks[key]
      else if (signal.reason === 'pause') task.phase = 'paused'
      else {
        task.phase = 'failed'
        task.error = prettyError(e)
      }
      this.save()
    } finally {
      if (!committed) remove(stage)
      this.clean(key)
      this.notify()
    }
  }
  action(key, action) {
    const task = this.tasks[key]
    if (!task) throw Error('任务已经结束')
    const ctrl = this.controllers.get(key)
    if (action === 'resume') {
      if (!ctrl && ['paused', 'failed'].includes(task.phase)) {
        task.phase = 'queued'
        delete task.error
        this.save()
        this.pump()
      }
    } else if (action === 'pause' || action === 'cancel') {
      if (ctrl) ctrl.abort(action)
      else {
        if (action === 'cancel') delete this.tasks[key]
        else task.phase = 'paused'
        this.save()
        this.clean(key)
      }
    }
  }
  async rollback(key) {
    const item = this.items[key]
    if (!item?.previous || this.active(key)) throw Error('没有可切换的版本或游戏正在使用中')
    await checkEntry(join(this.path(key), item.previous.folder), item.previous.asset)
    if (this.active(key) || this.items[key] !== item) throw Error('游戏状态已变化')
    this.items[key] = { ...item, current: item.previous, previous: item.current }
    try {
      this.save()
    } catch (e) {
      this.items[key] = item
      throw e
    }
  }
  uninstall(key) {
    const item = this.items[key]
    if (!item || this.active(key)) throw Error('请先关闭游戏或取消下载')
    const dir = this.path(key)
    delete this.items[key]
    try {
      this.save()
    } catch (e) {
      this.items[key] = item
      throw e
    }
    remove(dir)
  }
  async play(key, launch) {
    const item = this.items[key]
    if (!item || this.active(key)) throw Error('游戏未安装或正在使用中')
    this.running.add(key)
    this.notify()
    try {
      const loc = join(this.path(key), item.current.folder)
      const file = await checkEntry(loc, item.current.asset)
      const start = Date.now()
      const stopped = await launch(file, item)
      item.lastPlayed = start
      this.save()
      await stopped.closed
      item.seconds += Math.round((Date.now() - start) / 1000)
    } finally {
      this.running.delete(key)
      this.save()
    }
  }
}
