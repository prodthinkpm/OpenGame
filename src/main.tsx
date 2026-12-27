import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CodeXml,
  Compass,
  Download,
  FolderOpen,
  Gamepad2,
  Heart,
  LayoutGrid,
  LibraryBig,
  Menu,
  MonitorDown,
  Plus,
  Rss,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  SquareTerminal,
  X,
} from 'lucide-react'
import { version } from '../package.json'
import '@fontsource-variable/space-grotesk'
import './style.css'
import {
  call,
  downloadJSON,
  get,
  go,
  hasUpdate,
  initial,
  load,
  native,
  openExternal,
  os,
  pick,
  set,
  size,
  type Game,
  type State,
} from './model'
import { UI, useUI, Modal, type Dialog, UpdateCheck } from './ui'
import { Arcade } from './Arcade'
import { Home, Browse, Downloads, Details } from './Store'
import { Developer, Sources } from './Developer'
import { compare, prettyError, releaseURL } from '../shared/protocol.mjs'

const routes = () => location.hash.slice(2).split('/')
function part(input = '') {
  try {
    return decodeURIComponent(input)
  } catch {
    return ''
  }
}

function App() {
  const [s, state] = useState<State>(initial),
    [[view = 'discover', param = ''], route] = useState(routes()),
    [q, query] = useState('')
  const [wish, saveWish] = useState<Record<string, string>>(() => get('wish', {}))
  const [name, setName] = useState(() => get('name', '本地玩家'))
  const [msg, message] = useState(''),
    [dlg, modal] = useState<Dialog>(),
    [ready, loaded] = useState(false),
    [error, fail] = useState('')
  const [drawer, show] = useState(false),
    [seen, mark] = useState(() => get('seen', ';;'))
  const search = useRef<HTMLInputElement>(null),
    timer = useRef<number | undefined>(undefined)
  const toast = (m: string) => {
    message(m)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => message(''), 3800)
  }
  const run = async (method: string, ...args: unknown[]) => {
    try {
      await call(method, ...args)
      return true
    } catch (e) {
      toast(prettyError(e))
      return false
    }
  }
  const toggle = (g: Game) => {
    const data = { ...wish }
    if (data[g.key]) delete data[g.key]
    else data[g.key] = g.version
    set('wish', data)
    saveWish(data)
    toast(data[g.key] ? '已加入心愿单' : '已移出心愿单')
  }
  const updates = s.games.filter(
    (g) => hasUpdate(g, s) || (wish[g.key] && compare(g.version, wish[g.key]) > 0),
  )
  const count = Object.keys(s.tasks).length
  const notifyKey =
    updates.map((g) => g.key + g.version).join(',') +
    ';' +
    s.errors.join(',') +
    ';' +
    Object.values(s.tasks)
      .filter((t) => t.error)
      .map((t) => t.key)
      .join(',')
  const selected = s.games.find((g) => g.key === param)
  const current = q.trim() ? 'search' : view || 'discover'
  const shift = (path: string) => {
    show(false)
    query('')
    modal(undefined)
    if ('/' + path === location.hash.slice(1)) window.scrollTo(0, 0)
    else go(path)
  }
  useEffect(() => {
    const nav = () => {
      route(routes())
      query('')
      modal(undefined)
      show(false)
      window.scrollTo(0, 0)
    }
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        search.current?.focus()
      }
      if (e.key === 'Escape') {
        show(false)
        query('')
        search.current?.blur()
      }
    }
    window.addEventListener('same-page', nav)
    window.addEventListener('hashchange', nav)
    window.addEventListener('keydown', keys)
    const off = window.openGame?.onChange(state)
    window.openGame?.onError(toast)
    load()
      .then((st) => {
        state(st)
        loaded(true)
      })
      .catch((e) => fail(prettyError(e)))
    return () => {
      off?.()
      window.removeEventListener('same-page', nav)
      window.removeEventListener('hashchange', nav)
      window.removeEventListener('keydown', keys)
    }
  }, [])
  useEffect(() => {
    if (current === 'game' && selected && wish[selected.key] && wish[selected.key] !== selected.version) {
      const next = { ...wish, [selected.key]: selected.version }
      saveWish(next)
      set('wish', next)
    }
  }, [current, selected?.key, selected?.version])
  function nav(key: string, icon: ReactNode, label: string, badge?: number) {
    return (
      <button key={key} className={'nav ' + (current === key ? 'selected' : '')} onClick={() => shift(key)}>
        {icon}
        {label}
        {!!badge && <small>{badge}</small>}
      </button>
    )
  }
  function page() {
    if (error)
      return (
        <div className="panel">
          <h3>目录加载失败</h3>
          <p>{error}</p>
          <button className="secondary" onClick={() => location.reload()}>
            重新加载
          </button>
        </div>
      )
    if (!ready) return <p>正在读取游戏目录…</p>
    switch (current) {
      case 'discover':
        return <Home />
      case 'arcade':
        return <Arcade />
      case 'downloads':
        return <Downloads />
      case 'game':
        return <Details g={selected} />
      case 'developer':
        return <Developer />
      case 'sources':
        return <Sources />
      case 'settings':
        return <Preferences reload={saveWish} />
      default:
        return <Browse key={current + param} view={current} param={part(param)} q={q} />
    }
  }
  return (
    <UI.Provider value={{ s, wish, toggle, modal, toast, run }}>
      {drawer && <div className="shade" onClick={() => show(false)} />}
      <aside className={drawer ? 'opened' : ''}>
        <button className="brand" onClick={() => shift('discover')}>
          <img src="./mark.svg" alt="" />
          OpenGame
        </button>
        <nav>
          {nav('discover', <Compass />, '发现游戏')}
          {nav('all', <LayoutGrid />, '全部游戏')}
          {nav('arcade', <Gamepad2 />, '即点即玩')}
          {nav('library', <LibraryBig />, '我的游戏库', Object.keys(s.items).length)}
          {nav('wishlist', <Heart />, '心愿单', s.games.filter((g) => wish[g.key] && !g.hidden).length)}
          {nav('downloads', <Download />, '下载管理', count)}
          <hr />
          <div className="sideLabel">
            社区频道
            <button title="添加订阅" aria-label="添加订阅" onClick={() => shift('sources')}>
              <Plus size={16} />
            </button>
          </div>
          {nav('community', <CodeXml className="violet" />, '开源精选')}
          {nav('studio', <Sparkles className="gold" />, 'AI 创作')}
          {nav('sources', <Rss />, '社区订阅', s.sources.length)}
        </nav>
        <div className="sideFoot">
          {nav('developer', <SquareTerminal />, '开发者中心')}
          {nav('settings', <Settings />, '设置')}
        </div>
      </aside>
      <main>
        <header>
          <div className="bar">
            <button className="icon burger" aria-label="菜单" onClick={() => show(true)}>
              <Menu />
            </button>
            <div className="backButtons">
              <button className="icon" aria-label="后退" onClick={() => history.back()}>
                <ChevronLeft />
              </button>
              <button className="icon" aria-label="前进" onClick={() => history.forward()}>
                <ChevronRight />
              </button>
            </div>
            <div className="search">
              <Search size={18} />
              <input
                ref={search}
                aria-label="搜索游戏"
                placeholder="搜索游戏、标签或开发者"
                value={q}
                onChange={(e) => {
                  query(e.target.value)
                  window.scrollTo(0, 0)
                }}
              />
              {q ? (
                <button className="icon" aria-label="清除" onClick={() => query('')}>
                  <X size={16} />
                </button>
              ) : (
                <kbd>{s.platform === 'macos' ? '⌘' : 'Ctrl'} K</kbd>
              )}
            </div>
            <div className="barRight">
              {!native && s.repo ? (
                <button
                  aria-label="下载客户端"
                  className="publish getClient"
                  onClick={() => modal({ kind: 'client' })}
                >
                  <MonitorDown size={17} />
                  <span>下载客户端</span>
                </button>
              ) : (
                <button className="publish" onClick={() => shift('developer')}>
                  <Plus size={17} />
                  发布游戏
                </button>
              )}
              <span className="line" />
              <button
                className="icon bell"
                aria-label="通知"
                onClick={() => {
                  modal({ kind: 'notifications' })
                  mark(notifyKey)
                  set('seen', notifyKey)
                }}
              >
                <Bell size={20} />
                {seen !== notifyKey && <i />}
              </button>
              <button
                className="profile"
                aria-label="本地玩家资料"
                onClick={() => modal({ kind: 'account' })}
              >
                <span className="avatar">
                  <img src="./avatar.svg" alt="" />
                </span>
                <span className="profileName">{name}</span>
                <ChevronDown size={15} />
              </button>
            </div>
          </div>
        </header>
        <div className="contents">{page()}</div>
      </main>
      {dlg && <Popup d={dlg} name={name} rename={setName} updates={updates} />}
      {msg && !dlg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </UI.Provider>
  )
}
function Popup({
  d,
  name,
  rename,
  updates,
}: {
  d: Dialog
  name: string
  rename: (n: string) => void
  updates: Game[]
}) {
  const { s, modal, toast } = useUI(),
    g = d.game
  const [input, edit] = useState(name),
    [busy, lock] = useState(false),
    [err, fail] = useState('')
  const visit = (p: string) => {
    modal()
    go(p)
  }
  if (d.kind === 'account')
    return (
      <Modal title="本地玩家资料">
        <label>
          显示名称
          <input value={input} maxLength={14} onChange={(e) => edit(e.target.value)} />
        </label>
        <p>资料、心愿单和游玩记录仅保存在当前设备。</p>
        <div className="end">
          <button className="secondary" onClick={() => visit('settings')}>
            设置
          </button>
          <button
            className="primary"
            disabled={!input.trim()}
            onClick={() => {
              rename(input.trim())
              set('name', input.trim())
              modal()
            }}
          >
            保存
          </button>
        </div>
      </Modal>
    )
  if (d.kind === 'notifications')
    return (
      <Modal title="通知">
        {!seenFailures(s) && !updates.length && <p>暂无待处理的更新。你可以通过心愿单关注感兴趣的作品。</p>}
        {updates.map((g) => (
          <button className="listRow" key={g.key} onClick={() => visit('game/' + g.key)}>
            {g.title}　v{g.version} 已发布 <ChevronRight size={18} />
          </button>
        ))}
        {s.errors.map((e, i) => (
          <p className="error" key={i}>
            {e}
          </p>
        ))}
        {Object.values(s.tasks)
          .filter((t) => t.error)
          .map((t) => (
            <p key={t.key} className="error">
              {t.game.title}　{t.error}
            </p>
          ))}
        <div className="end">
          <button className="secondary" onClick={() => visit('downloads')}>
            下载管理
          </button>
        </div>
      </Modal>
    )
  if (d.kind === 'client')
    return (
      <Modal title="获取 OpenGame">
        <p>在桌面客户端里安装、启动和更新游戏，或直接下载游戏包。</p>
        {s.repo ? (
          <section className="clientLinks">
            <h3>
              桌面客户端　<small>v{version} 公开测试版</small>
            </h3>
            {[
              ['Windows', 'x64 · ZIP 便携版', 'win-x64.zip'],
              ['macOS', 'Apple Silicon · DMG', 'mac-arm64.dmg'],
              ['Linux', 'x64 · tar.gz', 'linux-x64.tar.gz'],
            ].map(([label, spec, suffix]) => (
              <a
                className="listRow"
                key={suffix}
                href={
                  'https://github.com/' +
                  s.repo +
                  '/releases/download/v' +
                  version +
                  '/OpenGame-' +
                  version +
                  '-' +
                  suffix
                }
              >
                <span>
                  {label}
                  <small>{spec}</small>
                </span>
                <Download size={17} />
              </a>
            ))}
            <small>macOS 版未经 Apple 公证，Windows 版未签名。遇到系统拦截请保留安全保护。</small>
            <a
              className="plain accent"
              href={'https://github.com/' + s.repo + '/releases/tag/v' + version}
              target="_blank"
              rel="noopener noreferrer"
            >
              版本说明、校验值与源码 <ChevronRight size={15} />
            </a>
          </section>
        ) : (
          <div className="notice local">
            本地版可直接打开 release 文件夹中的应用。首次从源码运行时，在项目目录执行以下命令。
            <code>npm ci &amp;&amp; npm start</code>
          </div>
        )}
        {!!g && (
          <>
            <hr />
            <h3>{g.title}</h3>
            {g.assets.map((a) => (
              <a
                className="listRow"
                key={a.name + '-' + a.arch}
                href={g.source === 'studio' ? './samples/' + a.name : releaseURL(g, a)}
                download={a.name}
              >
                <span>
                  {os[a.platform]}　{a.arch} · {size(a.size)}
                  <small>{a.name}</small>
                </span>
                <Download size={17} />
              </a>
            ))}
          </>
        )}
      </Modal>
    )
  if (!g) return null
  const item = s.items[g.key],
    asset = pick(g, s),
    remove = d.kind === 'uninstall',
    back = d.kind === 'rollback'
  const title = remove ? '卸载游戏' : back ? '切换版本' : item ? '更新游戏' : '安装游戏'
  async function confirm() {
    if (!g) return
    lock(true)
    try {
      await call(d.kind, g.key, asset?.sha256)
      modal()
      if (d.kind === 'install') {
        toast('已加入下载队列')
        go('downloads')
      } else toast(remove ? '已卸载' : '版本已切换')
    } catch (e) {
      fail(prettyError(e))
      lock(false)
    }
  }
  return (
    <Modal title={title}>
      <h3>
        {g.title}　{back ? 'v' + item.previous?.game.version : remove ? '' : 'v' + g.version}
      </h3>
      {remove ? (
        <p>
          将删除本机当前版本、回滚版本及其目录内的文件。请先备份存放在游戏目录中的存档。其他位置的存档不会被清除。
        </p>
      ) : back ? (
        <p>将使用保留在本机的版本，当前版本也会保留。切换前请备份存档，以免不同版本的存档格式不兼容。</p>
      ) : (
        asset && (
          <>
            <p>
              {asset.name}　·　{size(asset.size)}
              <br />
              {s.root}
            </p>
            {asset.name.toLowerCase().endsWith('.jar') && (
              <p>启动需要 Java 运行环境，请预先安装兼容版本。</p>
            )}
            {g.id === 'luanti' && g.source === 'community' && (
              <p>此安装包是体素游戏引擎，启动后还需选择玩法包或连接服务器。</p>
            )}
            {g.repo ? (
              <>
                <button
                  className="plain accent"
                  onClick={() =>
                    openExternal(
                      'https://github.com/' + g.repo + '/releases/tag/' + encodeURIComponent(g.tag),
                    )
                  }
                >
                  {g.repo}　↗
                </button>
                <code>SHA-256　{asset.sha256}</code>
                <div className="notice">
                  <CircleAlert size={19} />
                  <span>
                    {g.direct ? '作者新版本尚未经过社区复核。' : ''}
                    请先核对仓库与版本。校验只能确认文件一致，无法保证程序安全。游戏启动后以当前用户权限运行。
                  </span>
                </div>
              </>
            ) : (
              <div className="notice">
                <ShieldCheck size={18} />
                客户端内置的离线试玩包，无需网络。
              </div>
            )}
            {item && <p>当前版本将保留用于回滚。更早的安装目录会被清理，请提前备份放在其中的存档。</p>}
          </>
        )
      )}
      {err && <p className="error">{err}</p>}
      <div className="end">
        <button className="secondary" onClick={() => modal()}>
          取消
        </button>
        <button className={remove ? 'danger' : 'primary'} onClick={confirm} disabled={busy}>
          {remove ? '确认卸载' : back ? '确认切换' : item ? '确认更新' : '确认安装'}
        </button>
      </div>
    </Modal>
  )
}
function seenFailures(s: State) {
  return s.errors.length || Object.values(s.tasks).some((t) => t.error)
}
function Preferences({ reload }: { reload: (data: Record<string, string>) => void }) {
  const { s, wish, run, modal, toast } = useUI()
  const file = useRef<HTMLInputElement>(null)
  const [auto, enable] = useState(s.auto)
  useEffect(() => enable(s.auto), [s.auto])
  return (
    <>
      <div className="pageHead">
        <h1>设置</h1>
      </div>
      <div className="panel">
        <h2>游戏与更新</h2>
        {native ? (
          <>
            <div className="listRow wrap">
              <div>
                <h3>自动检查更新</h3>
                <small>每小时检查社区目录和已安装的 GitHub 游戏，安装前由你确认。</small>
              </div>
              <input
                aria-label="自动检查更新"
                type="checkbox"
                checked={auto}
                onChange={async (e) => {
                  const desired = e.target.checked
                  enable(desired)
                  if (!(await run('auto', desired))) enable(!desired)
                }}
              />
            </div>
            <div className="listRow wrap">
              <div>
                <h3>安装位置</h3>
                <small>{s.root}</small>
              </div>
              <button className="secondary" onClick={() => run('folder')}>
                <FolderOpen size={16} />
                打开目录
              </button>
            </div>
            <UpdateCheck />
          </>
        ) : (
          <button className="secondary" onClick={() => modal({ kind: 'client' })}>
            获取桌面客户端
          </button>
        )}
      </div>
      <div className="panel">
        <h2>心愿单备份</h2>
        <p>将关注的游戏与版本导出为 JSON，恢复时会合并当前目录中能找到的同源游戏。</p>
        <div className="row">
          <button
            className="secondary"
            onClick={() =>
              downloadJSON(
                'OpenGame-wishlist.json',
                s.games
                  .filter((g) => wish[g.key])
                  .map((g) => ({ id: g.id, repo: g.repo, source: g.source, version: wish[g.key] })),
              )
            }
          >
            导出心愿单
          </button>
          <input
            type="file"
            accept=".json"
            hidden
            ref={file}
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              e.target.value = ''
              try {
                if (f.size > 1000000) throw Error()
                const arr = JSON.parse(await f.text())
                if (!Array.isArray(arr)) throw Error()
                const next = { ...wish }
                let count = 0
                for (const item of arr) {
                  const g = s.games.find(
                    (g) => item?.repo === g.repo && item.source === g.source && item.id === g.id,
                  )
                  if (g && typeof item.version === 'string' && /^\d+(\.\d+){0,3}$/.test(item.version)) {
                    next[g.key] = item.version
                    count++
                  }
                }
                set('wish', next)
                reload(next)
                toast('恢复了 ' + count + ' 条关注')
              } catch {
                toast('无法读取备份文件')
              }
            }}
          />
          <button className="secondary" onClick={() => file.current?.click()}>
            导入备份
          </button>
        </div>
      </div>
      <div className="panel">
        <h2>关于 OpenGame</h2>
        <p>
          v{version}　·　{native ? os[s.platform] + ' ' + s.arch : '网页目录'}
          <br />
          开源精选按周轮换。首页试玩来自本地示例合集，封面为概念图。平台不收集游玩统计。访问
          GitHub、订阅目录和下载游戏时会连接相应服务。
        </p>
        <p>© 2026 OpenGame contributors　·　GPL-3.0-only　·　按现状提供，不附带担保。</p>
        <div className="row wrap">
          {s.repo && (
            <button
              className="plain accent"
              onClick={() => openExternal('https://github.com/' + s.repo + '/tree/v' + version)}
            >
              查看源码与许可 <ChevronRight size={16} />
            </button>
          )}
          <button className="plain accent" onClick={() => go('sources')}>
            管理社区订阅 <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
