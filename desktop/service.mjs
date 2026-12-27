import { join } from 'node:path'
import { Library, gameKey, read, atomic } from './library.mjs'
import { fetchJSON } from './transfer.mjs'
import {
  apiURL,
  catalogSchema,
  gameSchema,
  compare,
  bestAsset,
  sourceURL,
  upstream,
  prettyError,
} from '../shared/protocol.mjs'

export class Service {
  constructor(dataDir, resources, notify = () => {}, request) {
    this.file = join(dataDir, 'preferences.json')
    this.notify = notify
    this.request = request
    this.library = new Library(join(dataDir, 'games'), {
      notify,
      localDir: join(resources, 'samples'),
      request,
    })
    this.studio = read(join(resources, 'studio.json'), [])
    this.builtin = catalogSchema.parse(read(join(resources, 'catalog.json')))
    this.settings = read(this.file, { sources: [], personal: [], auto: true, checked: 0, updates: {} })
    this.platform = { darwin: 'macos', linux: 'linux', win32: 'windows' }[process.platform]
    this.arch = process.arch
    this.checking = false
    this.errors = []
    this.repo = this.builtin.repo
    if (this.repo) {
      const [owner, project] = this.repo.split('/')
      this.primary = sourceURL(`https://${owner}.github.io/${project}/catalog.json`)
    }
  }
  save() {
    atomic(this.file, this.settings)
    this.notify()
  }
  catalog() {
    const { personal, sources } = this.settings
    const map = new Map()
    const insert = (source, games) => {
      for (const g of games) {
        const key = gameKey(source, g)
        map.set(key, { ...g, source, key })
      }
    }
    insert('studio', this.studio)
    insert('community', (this.settings.main || this.builtin).games)
    insert('personal', personal)
    for (const { url, catalog } of sources) insert(url, catalog.games)
    for (const { key, current, source } of Object.values(this.library.items)) {
      const g = map.get(key)
      if (!g) map.set(key, { ...current.game, key, source, hidden: true, direct: current.direct })
      else if (compare(current.game.version, g.version) > 0)
        map.set(key, { ...current.game, key, source, direct: current.direct })
      const update = this.settings.updates[key]
      if (g && update && update.repo === g.repo && compare(update.version, map.get(key).version) > 0)
        map.set(key, { ...update, key, source, direct: true })
    }
    return [...map.values()]
  }
  state() {
    const { items, tasks, running, root } = this.library
    const { sources, auto, checked } = this.settings
    return {
      platform: this.platform,
      arch: this.arch,
      repo: this.repo,
      items,
      tasks,
      running: [...running],
      root,
      games: this.catalog(),
      auto,
      checked,
      checking: this.checking,
      errors: this.errors,
      sources: sources.map(({ url, catalog }) => ({
        url,
        name: catalog.name,
        count: catalog.games.length,
      })),
    }
  }
  install(key, expected) {
    const g = this.catalog().find((g) => g.key === key && !g.hidden)
    if (!g) throw Error('游戏未收录')
    const { source, key: ignored, direct, ...game } = g
    const asset = bestAsset(game, this.platform, this.arch)
    if (!asset) throw Error('没有适合此设备的安装包')
    if (expected !== asset.sha256) throw Error('版本信息已更改，请刷新后确认')
    this.library.enqueue(game, asset, source, direct)
  }
  async subscribe(input) {
    const url = sourceURL(input)
    const catalog = catalogSchema.parse(await fetchJSON(url, this.request))
    if (this.settings.sources.length >= 12) throw Error('最多订阅 12 个目录')
    if (this.settings.sources.some((s) => s.url === url) || url === this.primary)
      throw Error('已订阅此目录')
    this.settings.sources.push({ url, catalog })
    this.save()
  }
  personal(input) {
    const game = gameSchema.parse(input)
    const old = this.settings.personal.find((g) => g.id === game.id)
    if (old && (old.repo !== game.repo || compare(game.version, old.version) <= 0))
      throw Error('ID 已使用，请增加版本号或换一个 ID')
    this.settings.personal = this.settings.personal.filter((g) => g.id !== game.id).concat(game)
    this.save()
    return gameKey('personal', game)
  }
  forget(key) {
    this.settings.personal = this.settings.personal.filter((g) => gameKey('personal', g) !== key)
    this.settings.sources = this.settings.sources.filter((s) => s.url !== key)
    delete this.settings.updates[key]
    this.save()
  }
  async check(manual = false) {
    if (this.checking || (!manual && (!this.settings.auto || Date.now() - this.settings.checked < 3600000)))
      return
    this.checking = true
    this.errors = []
    this.notify()
    const cfg = this.settings
    const run = async (label, fn) => {
      try {
        await fn()
      } catch (e) {
        this.errors.push(label + ' · ' + prettyError(e))
      }
    }
    try {
      if (this.primary)
        await run(this.primary, async () => {
          const next = catalogSchema.parse(await fetchJSON(this.primary, this.request))
          if (next.repo?.toLowerCase() !== this.repo.toLowerCase())
            throw Error('目录维护仓库与客户端不一致')
          cfg.main = next
        })
      for (const s of cfg.sources)
        await run(s.catalog.name, async () => {
          s.catalog = catalogSchema.parse(await fetchJSON(s.url, this.request))
        })
      const listed = this.catalog()
      // Keep automatic polling under the anonymous API quota. Only check installed games.
      const entries = Object.values(this.library.items).filter(
        (i) => i.source !== 'studio' && listed.some((g) => g.key === i.key && !g.hidden),
      )
      const start = (cfg.next || 0) % Math.max(entries.length, 1)
      const batch = entries.slice(start).concat(entries.slice(0, start)).slice(0, 30)
      for (const item of batch) {
        if (!manual && !cfg.auto) break
        await run(item.current.game.title, async () => {
          const { game, asset } = item.current
          const release = await fetchJSON(apiURL(game.repo), this.request)
          const newer = upstream(game, asset, release)
          if (newer) cfg.updates[item.key] = newer
          else {
            delete cfg.updates[item.key]
            const tag = release.tag_name?.replace(/^v/i, '')
            if (/^\d+(\.\d+){0,3}$/.test(tag) && compare(tag, game.version) > 0)
              this.errors.push(game.title + ' 发布了 ' + tag + '，附件未匹配，请查看作者发布页')
          }
        })
      }
      cfg.next = start + batch.length
      cfg.checked = Date.now()
      if (entries.length > 30) this.errors.push('每次轮询 30 款游戏，下一次将从本轮结束处继续')
    } finally {
      this.checking = false
      this.save()
    }
  }
}
