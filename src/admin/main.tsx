import { useEffect, useState, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  ClipboardCheck,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Gamepad2,
  Inbox,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import '@fontsource-variable/space-grotesk'
import './style.css'
import {
  connect,
  local,
  queue,
  github,
  site,
  tokenURL,
  submit,
  type Session,
  type Review,
  type Operation,
  type Action,
} from './api'
import { prettyError, releaseURL } from '../../shared/protocol.mjs'
import { tagURL, releaseEndpoint, verifyRelease } from '../../shared/submission.mjs'
import { owner } from '../../shared/owner.mjs'
import type { RawGame } from '../model'

const formURL = github + '/issues/new?template=game.yml'
const statusText = {
  pending: '待审核',
  changes: '待修改',
  approve: '已通过',
  reject: '已拒绝',
  closed: '已关闭',
}
const actions = {
  approve: '通过并上架',
  changes: '要求修改',
  reject: '拒绝投稿',
  publish: '重新部署',
  'dry-run': '审核演练',
}
const explain = {
  approve: '通过后自动更新公开目录、部署网站，并在原帖回复后关闭。',
  changes: '公开回复修改意见，保留原帖。投稿人修改正文后会重新进入队列。',
  reject: '公开回复拒绝理由并关闭投稿，不会更改在线目录。',
  publish: '将主分支当前通过审核的游戏和网站重新发布到 GitHub Pages。',
  'dry-run': '用公开游戏在临时工作区测试审核和构建。不会修改仓库、回复投稿或上线。',
}
const platforms: Record<string, string> = {
  windows: 'Windows',
  linux: 'Linux',
  macos: 'macOS',
  any: '跨平台',
}
const date = (s: string) =>
  new Date(s).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
const Spin = () => <LoaderCircle className="spin" />
function Link({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}
function Header({ logout }: { logout?: () => void }) {
  return (
    <header>
      <div className="bar">
        <a className="brand" href={site}>
          <img src="../mark.svg" alt="" />
          OpenGame
        </a>
        <span className="crumb">投稿审核</span>
        <div className="grow" />
        {logout ? (
          <>
            <span className="account">
              <ShieldCheck />@{owner.login}
            </span>
            <button className="ghost" onClick={logout}>
              <LogOut />
              退出
            </button>
          </>
        ) : (
          <a href={site}>
            <ArrowLeft />
            返回游戏目录
          </a>
        )}
      </div>
    </header>
  )
}

function Login({ enter }: { enter: (s: Session) => void }) {
  const [error, fail] = useState(''),
    [busy, setBusy] = useState(false)
  async function login(value: string) {
    fail('')
    setBusy(true)
    try {
      const session = connect(value)
      await session.auth()
      enter(session)
    } catch (e) {
      fail(prettyError(e))
      setBusy(false)
    }
  }
  useEffect(() => {
    if (local) void login('')
  }, [])
  return (
    <>
      <Header />
      <main className="welcome">
        <section className="access">
          <div className="island" role="img" aria-label="风屿行者，云海中的浮空岛与红披风旅人">
            <span>
              <Gamepad2 />
              风屿行者
            </span>
          </div>
          <div className="login">
            <div className="symbol">
              <ShieldCheck />
            </div>
            <h1>管理员登录</h1>
            <p>
              仅限 GitHub 仓库所有者 <b>@{owner.login}</b>
            </p>
            {local ? (
              <button className="primary" disabled={busy} onClick={() => login('')}>
                {busy ? <Spin /> : <KeyRound />}使用本机 GitHub 登录
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const field = e.currentTarget.querySelector('input')!
                  const key = field.value.trim()
                  field.value = ''
                  void login(key)
                }}
              >
                <div className="line">
                  <label htmlFor="key">GitHub 细粒度令牌</label>
                  <Link href={tokenURL}>
                    创建令牌 <ArrowUpRight />
                  </Link>
                </div>
                <input
                  id="key"
                  type="password"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="github_pat_…"
                  disabled={busy}
                />
                <p className="hint">
                  仅选 <strong>OpenGame</strong>，将 <strong>Actions</strong> 设为{' '}
                  <strong>Read and write</strong>。
                </p>
                <button className="primary" disabled={busy}>
                  {busy ? <Spin /> : <KeyRound />}验证 GitHub 身份
                </button>
                <div className="privacy">
                  <LockKeyhole />
                  令牌仅发往 GitHub，刷新或退出即清除。
                </div>
              </form>
            )}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="foot">
              开发者想上架游戏？{' '}
              <Link href={site + '#/developer'}>
                前往开发者中心 <ArrowUpRight />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </>
  )
}

function Details({
  row,
  decide,
  disabled,
}: {
  row: Review
  decide: (op: Action) => void
  disabled: boolean
}) {
  const { game, issue, decision, problem, status, notes, previous } = row
  const [verified, pass] = useState(false),
    [error, fail] = useState(''),
    [attempt, retry] = useState(0)
  const pending = status === 'pending'
  useEffect(() => {
    if (!game || problem || !pending) return
    const controller = new AbortController()
    pass(false)
    fail('')
    async function verify(g: RawGame) {
      try {
        const result = await fetch(releaseEndpoint(g), {
          credentials: 'omit',
          redirect: 'error',
          cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
        })
        if (!result.ok) throw Error('无法读取 GitHub Release（HTTP ' + result.status + '）')
        verifyRelease(g, await result.json())
        if (!controller.signal.aborted) pass(true)
      } catch (e) {
        if (!controller.signal.aborted) fail(prettyError(e))
      }
    }
    void verify(game)
    return () => controller.abort()
  }, [row, attempt])
  return (
    <section className="panel detail">
      <div className="line">
        <span className={'pill ' + status}>{statusText[status]}</span>
        <Link href={github + '/issues/' + issue.number}>
          原帖 #{issue.number} <ExternalLink />
        </Link>
      </div>
      <h2>{game?.title || issue.title}</h2>
      <div className="meta">
        由 @{issue.user.login} 提交　·　{date(issue.updated_at)}
      </div>
      {decision && (
        <div className="decision">
          <div className="line">
            <strong>
              {pending ? '上次审核 · ' : ''}
              {statusText[decision.action]} {decision.version && 'v' + decision.version}
            </strong>
            <Link href={github + '/actions/runs/' + decision.run}>
              {date(decision.date)} <ArrowUpRight />
            </Link>
          </div>
          <p>{decision.reason}</p>
        </div>
      )}
      {problem && <p className="error">{problem}</p>}
      {game ? (
        <>
          <div className="tags">
            {game.tags.map((tag, i) => (
              <span key={i}>{tag}</span>
            ))}
          </div>
          <p>{game.summary}</p>
          <dl>
            <dt>游戏 ID</dt>
            <dd>{game.id}</dd>
            <dt>开发者</dt>
            <dd>{game.author}</dd>
            <dt>代码仓库</dt>
            <dd>
              <Link href={'https://github.com/' + game.repo}>
                {game.repo}
                <ArrowUpRight />
              </Link>
            </dd>
            <dt>发行版本</dt>
            <dd>
              {pending && previous && 'v' + previous.version + ' → '}v{game.version}　
              <Link href={tagURL(game)}>
                {game.tag}
                <ArrowUpRight />
              </Link>
              　{game.date}
            </dd>
            <dt>AI 使用</dt>
            <dd>{game.ai}</dd>
            {game.description && (
              <>
                <dt>游戏说明</dt>
                <dd>{game.description}</dd>
              </>
            )}
            <dt>更新内容</dt>
            <dd>{game.changes}</dd>
            <dt>测试说明</dt>
            <dd>{notes}</dd>
          </dl>
          {game.repo.split('/')[0].toLowerCase() !== issue.user.login.toLowerCase() && (
            <p className="warn">投稿人与仓库所有者不同，请核实授权或组织成员身份。</p>
          )}
          <div className="line">
            <h3>发行包 · {game.assets.length}</h3>
            {pending &&
              !problem &&
              (verified ? (
                <span className="ok">
                  <Check />
                  摘要与大小均匹配
                </span>
              ) : error ? (
                <button onClick={() => retry(attempt + 1)}>重试</button>
              ) : (
                <span className="meta">
                  <Spin />
                  核验中
                </span>
              ))}
          </div>
          {error && <p className="error">{error}</p>}
          {game.assets.map((asset, i) => (
            <div key={i} className="asset">
              <div className="line">
                <b>
                  {platforms[asset.platform]} {asset.arch === 'any' ? '' : asset.arch}
                </b>
                <Link href={releaseURL(game, asset)}>
                  <Download />
                  下载 {(asset.size / 1048576).toFixed(1)} MB
                </Link>
              </div>
              <code>{asset.name}</code>
              <p>启动入口　{asset.entry}</p>
              <small>SHA-256　{asset.sha256}</small>
            </div>
          ))}
          <p className="hint">
            已勾选发行授权声明。摘要匹配只说明文件与发行记录一致，请在隔离环境中试装并核实权限与内容。
          </p>
        </>
      ) : null}
      <details>
        <summary>
          <FileCode2 />
          查看投稿原文
        </summary>
        <pre>{issue.body}</pre>
      </details>
      {pending && (
        <div className="bottom">
          <button className="danger" disabled={disabled} onClick={() => decide('reject')}>
            <X />
            拒绝
          </button>
          <button disabled={disabled} onClick={() => decide('changes')}>
            <MessageSquareText />
            要求修改
          </button>
          <button
            className="primary"
            disabled={disabled || !verified || !!problem}
            onClick={() => decide('approve')}
          >
            <Check />
            通过并上架
          </button>
        </div>
      )}
    </section>
  )
}

function Confirm({
  op,
  row,
  close,
  start,
}: {
  op: Operation
  row?: Review
  close: () => void
  start: (reason: string) => void
}) {
  const modal = useRef<HTMLDialogElement>(null)
  const [text, edit] = useState('')
  useEffect(() => {
    modal.current?.showModal()
  }, [])
  return (
    <dialog ref={modal} onCancel={close} aria-labelledby="question">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          start(text.trim())
        }}
      >
        <div className="line">
          <h2 id="question">{actions[op]}</h2>
          <button className="ghost" type="button" onClick={close} aria-label="关闭">
            <X />
          </button>
        </div>
        {row && (
          <p>
            <b>
              #{row.issue.number}　{row.game?.title || row.issue.title} {row.game && 'v' + row.game.version}
            </b>
          </p>
        )}
        <p>{explain[op]}</p>
        {row && (
          <label>
            公开审核意见
            <textarea
              required
              rows={4}
              maxLength={400}
              value={text}
              onChange={(e) => edit(e.target.value)}
              placeholder="将写入公开仓库并回复到原帖，请勿填写敏感信息。"
            />
          </label>
        )}
        {op === 'approve' && (
          <label className="verify">
            <input type="checkbox" required />
            我已核实发行授权、内容和实际运行情况
          </label>
        )}
        <div className="buttons">
          <button type="button" onClick={close}>
            取消
          </button>
          <button className={op === 'reject' ? 'danger' : 'primary'} disabled={!!row && !text.trim()}>
            确认{actions[op]}
          </button>
        </div>
      </form>
    </dialog>
  )
}

function Current({ games }: { games: RawGame[] }) {
  return (
    <section className="panel current">
      <div className="line">
        <h3>在线目录 · {games.length}</h3>
        <Link href={site}>
          查看站点 <ArrowUpRight />
        </Link>
      </div>
      {games.map((g) => (
        <a
          className="game"
          href={site + '#/game/community-' + g.id}
          key={g.id}
          target="_blank"
          rel="noreferrer"
        >
          {g.art ? <img src={'../art/' + g.art + '.webp'} alt="" /> : <Gamepad2 />}
          <div className="grow">
            <strong>{g.title}</strong>
            <small>{g.repo}</small>
          </div>
          <small>v{g.version}</small>
          <ChevronRight />
        </a>
      ))}
    </section>
  )
}

function Dashboard({ session, logout }: { session: Session; logout: () => void }) {
  const [data, show] = useState<Awaited<ReturnType<typeof queue>>>(),
    [tab, change] = useState<Review['status'] | 'all'>('pending'),
    [search, filter] = useState(''),
    [selected, select] = useState<number>()
  const [working, busy] = useState(true),
    [notice, info] = useState(''),
    [error, fail] = useState(''),
    [run, track] = useState<number>(),
    [copied, copy] = useState(false)
  const [modal, confirm] = useState<{ op: Operation; row?: Review }>()
  async function refresh() {
    busy(true)
    fail('')
    info('')
    track(undefined)
    try {
      show(await queue(session))
    } catch (e) {
      fail(prettyError(e))
    } finally {
      busy(false)
    }
  }
  useEffect(() => {
    void refresh()
  }, [])
  async function start(reason: string) {
    if (!modal) return
    const { op, row } = modal
    confirm(undefined)
    fail('')
    busy(true)
    track(undefined)
    info('正在执行「' + actions[op] + '」，可以在 GitHub Actions 跟踪进度。')
    try {
      await submit(session, op, track, row, reason)
      info(
        op === 'approve'
          ? '审核通过，目录已部署。'
          : op === 'dry-run'
            ? '审核演练通过，线上目录保持不变。'
            : actions[op] + '已完成。',
      )
      show(await queue(session))
    } catch (e) {
      fail(prettyError(e))
      info('')
    } finally {
      busy(false)
    }
  }
  const rows = data?.rows || []
  const visible = rows.filter(
    (r) =>
      (tab === 'all' || r.status === tab) &&
      [r.issue.title, r.game?.title, r.issue.number, r.issue.user.login, r.game?.repo, r.game?.id]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  const current = visible.find((r) => r.issue.number === selected) || visible[0]
  return (
    <>
      <Header logout={logout} />
      <main className="desk">
        <section className="heading">
          <div>
            <h1>投稿审核</h1>
            <p>审核开发者提交的游戏与版本更新</p>
          </div>
          <div className="buttons">
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(formURL)
                  copy(true)
                  setTimeout(() => copy(false), 2500)
                } catch {
                  fail('无法自动复制，请在下方打开投稿表单')
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? '已复制' : '复制投稿链接'}
            </button>
            <button disabled={working} onClick={refresh}>
              {working ? <Spin /> : <RefreshCw />}刷新
            </button>
          </div>
        </section>
        <div className="filters">
          <nav>
            {(['pending', 'changes', 'approve', 'reject', 'all'] as const).map((key) => (
              <button
                key={key}
                className={tab === key ? 'active' : ''}
                onClick={() => {
                  change(key)
                  select(undefined)
                }}
              >
                {key === 'all' ? '全部' : statusText[key]}
                <span>{data ? rows.filter((r) => key === 'all' || r.status === key).length : '–'}</span>
              </button>
            ))}
          </nav>
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder="搜索游戏、开发者或编号"
              aria-label="搜索投稿"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
          </label>
        </div>
        {(error || notice) && (
          <div role="status" className={'notice ' + (error ? 'error' : '')}>
            <span>{error || notice}</span>
            {run && (
              <Link href={github + '/actions/runs/' + run}>
                运行日志 <ArrowUpRight />
              </Link>
            )}
          </div>
        )}
        {!!data?.unsynced.length && (
          <div className="warn">
            部分已通过的版本尚未在在线目录中找到。请先刷新，确认发布失败后可重新部署。
          </div>
        )}
        {data ? (
          <div className={'workspace ' + (!current ? 'emptyLayout' : '')}>
            {current ? (
              <>
                <div className="panel inbox">
                  {visible.map((r) => (
                    <button
                      key={r.issue.number}
                      className={current === r ? 'chosen' : ''}
                      onClick={() => select(r.issue.number)}
                    >
                      <div className="line">
                        <span className={'pill ' + r.status}>
                          {r.problem && r.status === 'pending' ? '资料异常' : statusText[r.status]}
                        </span>
                        <small>#{r.issue.number}</small>
                      </div>
                      <strong>{r.game?.title || r.issue.title}</strong>
                      <small>
                        @{r.issue.user.login}　·　{r.game ? 'v' + r.game.version : '请检查投稿格式'}
                      </small>
                    </button>
                  ))}
                </div>
                <Details
                  key={current.snapshot}
                  row={current}
                  decide={(op) => confirm({ op, row: current })}
                  disabled={working}
                />
              </>
            ) : (
              <>
                <section className="panel empty">
                  <div className="symbol">
                    {tab === 'pending' && !search ? <ClipboardCheck /> : <Inbox />}
                  </div>
                  <h2>
                    {search
                      ? '未找到相关投稿'
                      : tab === 'pending'
                        ? '暂时没有待审投稿'
                        : '当前分类暂无投稿'}
                  </h2>
                  <p>{search ? '请尝试其他关键词。' : '开发者提交 GitHub 表单后，刷新即可查看投稿。'}</p>
                  {search ? (
                    <button onClick={() => filter('')}>清除搜索</button>
                  ) : (
                    <Link href={formURL}>
                      打开投稿表单 <ArrowUpRight />
                    </Link>
                  )}
                </section>
                <Current games={data.live} />
              </>
            )}
          </div>
        ) : (
          working && (
            <section className="panel empty">
              <Spin />
              正在读取投稿和线上目录…
            </section>
          )
        )}
        <footer>
          <Link href={github + '/actions/workflows/pages.yml'}>
            发布记录 <ArrowUpRight />
          </Link>
          <button className="ghost" disabled={working} onClick={() => confirm({ op: 'dry-run' })}>
            <RotateCcw />
            审核演练
          </button>
          <button className="ghost" disabled={working} onClick={() => confirm({ op: 'publish' })}>
            <CloudUpload />
            重新部署
          </button>
        </footer>
        {modal && <Confirm {...modal} close={() => confirm(undefined)} start={start} />}
      </main>
    </>
  )
}

function App() {
  const [session, enter] = useState<Session>()
  useEffect(() => {
    if (!session) return
    const clear = () => {
      session.logout()
      enter(undefined)
    }
    window.addEventListener('pagehide', clear)
    return () => window.removeEventListener('pagehide', clear)
  }, [session])
  return session ? (
    <Dashboard
      session={session}
      logout={() => {
        session.logout()
        if (local) location.replace(site + 'admin/')
        else enter(undefined)
      }}
    />
  ) : (
    <Login enter={enter} />
  )
}
if (window.self === window.top) createRoot(document.getElementById('root')!).render(<App />)
