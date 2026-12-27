import { useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Flame,
  FolderOpen,
  Info,
  Layers3,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { go, hasUpdate, native, os, phases, pick, size, openExternal, type Game, type Task } from './model'
import { QuickPlay } from './Arcade'
import { arcadeFor } from '../shared/arcade.mjs'
import { Cover, Empty, Grid, HeartButton, MainButton, useUI, UpdateCheck } from './ui'

export function Home() {
  const { s } = useUI(),
    [at, select] = useState(0)
  const samples = s.games.filter((g) => g.source === 'studio')
  const featured = [...samples].slice(0, 5)
  const g = featured[at]
  const github = s.games.filter((g) => g.source === 'community')
  const offset = Math.floor(Date.now() / 604800000) % Math.max(1, github.length)
  const other = s.games.filter((g) => !g.hidden && !['studio', 'community'].includes(g.source))
  return (
    <>
      {g && (
        <section className={'hero slide-' + g.id} aria-label="焦点推荐">
          <div className="heroArt" key={g.key}>
            <Cover g={g} />
          </div>
          <div className="heroContent">
            <div className="kicker">
              <Sparkles size={16} fill="currentColor" /> 本周精选
            </div>
            <button className="headline" title="查看游戏详情" onClick={() => go('game/' + g.key)}>
              <h1>{g.title}</h1>
            </button>
            <div className="heroTags">
              {g.tags.map((t) => (
                <button key={t} onClick={() => go('tag/' + encodeURIComponent(t))}>
                  {t}
                </button>
              ))}
            </div>
            <p>
              {g.id === 'wind' ? (
                <>
                  穿越浮空群岛，收集散落的风之碎片，
                  <br />
                  唤醒沉睡的古老遗迹。
                </>
              ) : (
                g.summary
              )}
            </p>
            <div className="row buttons">
              {!native && <QuickPlay g={g} hero />}
              <MainButton g={g} hero />
              <HeartButton g={g} />
            </div>
          </div>
          <div className="dots">
            {featured.map((slide, i) => (
              <button
                key={i}
                className={at === i ? 'on' : ''}
                onClick={() => select(i)}
                aria-label={'切换到' + slide.title}
              />
            ))}
          </div>
          <div className="arrows">
            {[-1, 1].map((i) => (
              <button
                key={i}
                onClick={() => select((at + i + featured.length) % featured.length)}
                aria-label={i === 1 ? '下一款' : '上一款'}
              >
                {i < 0 ? <ChevronLeft /> : <ChevronRight />}
              </button>
            ))}
          </div>
        </section>
      )}
      {samples.length > 1 && (
        <>
          <div className="sectionHead">
            <h2>
              <Flame />
              新品试玩
            </h2>
            <button className="plain" onClick={() => go('studio')}>
              查看全部
              <ChevronRight size={16} />
            </button>
          </div>
          <Grid games={samples.filter((a) => a !== g).slice(0, 4)} />
        </>
      )}
      {github.length > 0 && (
        <>
          <div className="sectionHead">
            <h2>
              <CodeXml />
              开源精选
            </h2>
            <button className="plain" onClick={() => go('community')}>
              查看全部
              <ChevronRight size={16} />
            </button>
          </div>
          <Grid games={github.slice(offset).concat(github.slice(0, offset)).slice(0, 4)} />
        </>
      )}
      {!!other.length && (
        <>
          <div className="sectionHead">
            <h2>
              <Layers3 />
              我的订阅与导入
            </h2>
          </div>
          <Grid games={other} />
        </>
      )}
    </>
  )
}

export function Browse({ view, param, q }: { view: string; param: string; q: string }) {
  const { s, wish, modal } = useUI()
  const [tag, choose] = useState(view === 'tag' ? param : ''),
    [osFilter, filter] = useState(''),
    [sort, order] = useState('default')
  const titles: Record<string, string> = {
    library: '我的游戏库',
    wishlist: '心愿单',
    community: '开源精选',
    studio: 'AI 创作',
    tag: '全部游戏',
    all: '全部游戏',
    personal: '个人导入',
    search: '搜索结果',
    source: s.sources.find((item) => item.url === param)?.name || '订阅目录',
  }
  let games = s.games.filter((g) => !g.hidden || view === 'library')
  if (view === 'library')
    games = games
      .filter((g) => s.items[g.key])
      .sort(
        (a, b) =>
          (s.items[b.key].lastPlayed || s.items[b.key].current.installedAt) -
          (s.items[a.key].lastPlayed || s.items[a.key].current.installedAt),
      )
  if (view === 'wishlist') games = games.filter((g) => wish[g.key])
  if (['community', 'studio', 'personal'].includes(view)) games = games.filter((g) => g.source === view)
  if (view === 'source') games = games.filter((g) => g.source === param)
  if (view === 'search')
    games = games.filter((g) =>
      [g.title, g.subtitle, g.author, g.repo, g.summary, arcadeFor(g)?.title, ...g.tags]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    )
  const tags = [...new Set(games.flatMap((g) => g.tags))]
  const visible = games.filter(
    (g) =>
      (!tag || g.tags.includes(tag)) &&
      (!osFilter || g.assets.some((a) => a.platform === osFilter || a.platform === 'any')),
  )
  if (sort === 'date') visible.sort((a, b) => b.date.localeCompare(a.date))
  if (sort === 'title') visible.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'))
  return (
    <>
      <div className="pageHead">
        <h1>
          {titles[view] || '游戏'}
          <small>{visible.length}</small>
        </h1>
        {native && view === 'library' ? (
          <UpdateCheck />
        ) : view === 'personal' ? (
          <button className="secondary" onClick={() => go('developer')}>
            从 GitHub 导入
          </button>
        ) : null}
      </div>
      {view === 'studio' && (
        <p className="muted">
          OpenGame Studio 的离线试玩作品，使用 AI 辅助制作。每款游戏的详情页都列出了创作方式和操作说明。
        </p>
      )}
      {view === 'community' && (
        <p className="muted">
          开源项目由各自的开发者维护，安装包来自他们的 GitHub Releases。封面为题材示意图。
        </p>
      )}
      {games.length > 0 && (
        <div className="filterbar">
          <select aria-label="游戏类型" value={tag} onChange={(e) => choose(e.target.value)}>
            <option value="">全部类型</option>
            {tags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select aria-label="系统平台" value={osFilter} onChange={(e) => filter(e.target.value)}>
            <option value="">全部平台</option>
            {['windows', 'macos', 'linux'].map((p) => (
              <option key={p} value={p}>
                {os[p]}
              </option>
            ))}
          </select>
          <select aria-label="排序" value={sort} onChange={(e) => order(e.target.value)}>
            <option value="default">默认排序</option>
            <option value="date">最近发布</option>
            <option value="title">名称排序</option>
          </select>
          {(tag || osFilter) && (
            <button
              className="plain"
              onClick={() => {
                choose('')
                filter('')
              }}
            >
              清空筛选
            </button>
          )}
        </div>
      )}
      {visible.length > 0 ? (
        <Grid games={visible} />
      ) : view === 'library' && !games.length ? (
        <Empty
          title={native ? '游戏库还是空的' : '在桌面客户端管理游戏'}
          hint={native ? '安装后的游戏会出现在这里。' : '客户端支持安装、更新、回滚和离线启动。'}
        >
          {!native && (
            <button className="primary" onClick={() => modal({ kind: 'client' })}>
              获取客户端
            </button>
          )}
        </Empty>
      ) : view === 'wishlist' && !games.length ? (
        <Empty title="心愿单还是空的" hint="点击游戏封面上的爱心，收藏想玩的游戏。" />
      ) : (
        <Empty title="没有匹配的游戏" hint="试试其他关键词或筛选条件。" />
      )}
    </>
  )
}

export function Details({ g }: { g?: Game }) {
  const { s, run, modal } = useUI()
  if (!g) return <Empty title="未找到游戏" hint="该作品可能已撤回。" />
  const asset = pick(g, s) || g.assets[0],
    item = s.items[g.key],
    update = hasUpdate(g, s)
  const studio = g.source === 'studio',
    busy = !!s.tasks[g.key] || s.running.includes(g.key)
  const repo = () =>
    openExternal('https://github.com/' + g.repo + '/releases/tag/' + encodeURIComponent(g.tag))
  return (
    <div className="detail">
      <button className="plain back" onClick={() => (history.length > 1 ? history.back() : go('discover'))}>
        <ChevronLeft size={16} />
        返回
      </button>
      <div className="detailTop">
        <div className="detailArt">
          <Cover g={g} />
        </div>
        <div>
          <div className="kicker">
            {studio
              ? '离线试玩'
              : g.direct
                ? 'GitHub 新版 · 未经社区复核'
                : g.source === 'personal'
                  ? '个人导入'
                  : 'GitHub Releases'}
          </div>
          <h1>{g.title}</h1>
          <p>{g.summary}</p>
          <div className="row wrap">
            {studio && !item && <QuickPlay g={g} />}
            <MainButton g={g} />
            <HeartButton g={g} />
          </div>
          {!studio && <QuickPlay g={g} />}
        </div>
      </div>
      {item && (
        <div className="panel">
          <div className="between wrap">
            <div>
              <h3>已安装 v{item.current.game.version}</h3>
              <small>
                {Math.floor(item.seconds / 60)} 分钟 ·{' '}
                {item.lastPlayed ? '上次游玩 ' + new Date(item.lastPlayed).toLocaleString() : '尚未游玩'}
              </small>
            </div>
            <div className="row wrap">
              {update && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => modal({ kind: 'install', game: g })}
                >
                  <RefreshCw size={16} />
                  更新至 v{g.version}
                </button>
              )}
              {item.previous && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => modal({ kind: 'rollback', game: g })}
                >
                  <RotateCcw size={16} />
                  切换至 v{item.previous.game.version}
                </button>
              )}
              <button className="secondary" onClick={() => run('folder', g.key)}>
                <FolderOpen size={16} />
                安装目录
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={() => modal({ kind: 'uninstall', game: g })}
              >
                <Trash2 size={16} />
                卸载
              </button>
            </div>
          </div>
          {g.hidden && <p>此游戏已移出目录，仅保留本机安装记录。</p>}
        </div>
      )}
      <div className="infoGrid">
        <div>
          <h2>关于游戏</h2>
          <p>{g.description || g.summary}</p>
          <div className="row wrap">
            {g.tags.map((t) => (
              <button className="chip" key={t} onClick={() => go('tag/' + encodeURIComponent(t))}>
                {t}
              </button>
            ))}
          </div>
          <h2>AI 使用说明</h2>
          <p>{g.ai}</p>
          <h2>更新日志</h2>
          <div className="row muted">
            v{g.version}　{g.date}
          </div>
          <p className="notes">{g.changes}</p>
        </div>
        <div className="panel metadata">
          <h3>发行信息</h3>
          <dl>
            <dt>开发者</dt>
            <dd>{g.author}</dd>
            <dt>系统</dt>
            <dd>{[...new Set(g.assets.map((a) => os[a.platform]))].join(' / ')}</dd>
            <dt>版本</dt>
            <dd>v{g.version}</dd>
            <dt>来源</dt>
            <dd>{studio ? '客户端内置' : g.repo}</dd>
          </dl>
          {!studio && (
            <button className="plain accent" onClick={repo}>
              查看 GitHub 发布页 <ArrowUpRight size={16} />
            </button>
          )}
          <hr />
          <h3>可用安装包</h3>
          {g.assets.map((a) => (
            <details key={a.name + '-' + a.arch} open={asset === a || undefined}>
              <summary>
                {os[a.platform]} {a.arch !== 'any' && a.arch} · {size(a.size)}
              </summary>
              <p>
                {a.name}
                <br />
                入口　{a.entry}
              </p>
              <small>SHA-256</small>
              <code>{a.sha256}</code>
            </details>
          ))}
          {!studio && (
            <small className="note">
              <Info size={15} />
              封面为题材示意，非官方截图。
            </small>
          )}
          {g.source === 'personal' && !g.hidden && (
            <button
              className="plain"
              onClick={async () => {
                if (await run('forget', g.key)) go('personal')
              }}
            >
              从个人目录移除
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function Transfer({ t }: { t: Task }) {
  const { run } = useUI()
  const pct = Math.min(100, (t.received / t.asset.size) * 100)
  const action = (a: string) => run('task', t.key, a)
  return (
    <div className="panel transfer">
      <div className="between wrap">
        <h3>
          {t.game.title}　<small>v{t.game.version}</small>
        </h3>
        <div className="row">
          {['paused', 'failed'].includes(t.phase) ? (
            <button className="secondary" onClick={() => action('resume')}>
              <Play size={15} />
              {t.phase === 'failed' ? '重试' : '继续'}
            </button>
          ) : (
            <button className="secondary" onClick={() => action('pause')}>
              <Pause size={15} />
              暂停
            </button>
          )}
          <button className="icon" aria-label="取消下载" onClick={() => action('cancel')}>
            <X size={19} />
          </button>
        </div>
      </div>
      <progress max="100" value={pct} />
      <div className="between">
        <span>
          {phases[t.phase]} · {pct.toFixed(1)}%
        </span>
        <small>
          {t.speed > 0 && t.phase === 'downloading' ? size(t.speed) + '/s　' : ''}
          {size(t.received)} / {size(t.asset.size)}
        </small>
      </div>
      {t.error && <p className="error">{t.error}</p>}
    </div>
  )
}
export function Downloads() {
  const { s, modal } = useUI()
  const updates = s.games.filter((g) => hasUpdate(g, s) && !s.tasks[g.key])
  const installed = s.games
    .filter((g) => s.items[g.key])
    .sort((a, b) => s.items[b.key].current.installedAt - s.items[a.key].current.installedAt)
  return (
    <>
      <div className="pageHead">
        <h1>下载管理</h1>
        {native && <UpdateCheck />}
      </div>
      {!native ? (
        <Empty title="使用桌面客户端下载安装" hint="游戏直接从作者的 GitHub Releases 下载。">
          <button className="primary" onClick={() => modal({ kind: 'client' })}>
            获取客户端
          </button>
        </Empty>
      ) : (
        <>
          <p className="muted">
            {s.checked ? '上次检查　' + new Date(s.checked).toLocaleString() : '还没有检查过更新'}　·　
            {updates.length} 个可用更新
          </p>
          {s.errors.map((e, i) => (
            <p className="error" key={i}>
              {e}
            </p>
          ))}
          {Object.values(s.tasks).map((t) => (
            <Transfer key={t.key} t={t} />
          ))}
          {updates.map((g) => (
            <div className="panel between wrap" key={g.key}>
              <div>
                <h3>{g.title}</h3>
                <small>
                  v{s.items[g.key].current.game.version} → v{g.version}　
                  {g.direct ? '作者发布，未经社区复核' : ''}
                </small>
              </div>
              <button className="primary" onClick={() => modal({ kind: 'install', game: g })}>
                <ArrowDownToLine size={16} />
                更新
              </button>
            </div>
          ))}
          {!Object.keys(s.tasks).length && !installed.length && (
            <Empty title="暂无下载任务" hint="下载中的游戏、可用更新和已完成安装会显示在这里。" />
          )}
          {!!installed.length && (
            <div className="sectionHead">
              <h2>已安装</h2>
            </div>
          )}
          {installed.map((g) => (
            <div className="listRow" key={g.key}>
              <button onClick={() => go('game/' + g.key)} className="listInfo">
                <span className="thumb">
                  <Cover g={g} />
                </span>
                <span>
                  {g.title}
                  <small>
                    v{s.items[g.key].current.game.version}　·　{size(s.items[g.key].current.asset.size)}
                  </small>
                </span>
              </button>
              <MainButton g={g} />
            </div>
          ))}
        </>
      )}
    </>
  )
}
