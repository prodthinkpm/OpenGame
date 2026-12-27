import { apiVersion, requestFor } from '../../shared/admin-api.mjs'
import { fingerprint, isSubmission, requireOwner, project } from '../../shared/owner.mjs'
import { parseSubmission, checkUpdate } from '../../shared/submission.mjs'
import { compare, prettyError } from '../../shared/protocol.mjs'
import type { RawGame } from '../model'

export const site = 'https://prodthinkpm.github.io/OpenGame/'
export const github = 'https://github.com/' + project
export const tokenURL =
  'https://github.com/settings/personal-access-tokens/new?name=OpenGame+Review&target_name=prodthinkpm&expires_in=30&actions=write'
export type Action = 'approve' | 'changes' | 'reject'
export type Operation = Action | 'publish' | 'dry-run'
export type Decision = {
  action: Action
  reason: string
  date: string
  run: string
  id?: string
  version?: string
  snapshot: string
}
export type Issue = {
  number: number
  id: number
  title: string
  body: string
  state: string
  updated_at: string
  user: { id: number; login: string }
}
export type Review = {
  issue: Issue
  snapshot: string
  game?: RawGame
  previous?: RawGame
  notes?: string
  problem?: string
  decision?: Decision
  status: Action | 'pending' | 'closed'
}
export type Task =
  | { task: 'dispatch'; input: Record<string, string> }
  | { task: 'me' | 'history' }
  | { task: 'issues'; page: number }
  | { task: 'run'; id: number }
export type Session = ReturnType<typeof connect>
export const local = location.hostname === '127.0.0.1' && /^#launch=[a-f0-9]{64}$/.test(location.hash)
const launch = local ? location.hash.slice(8) : ''
if (location.hash) history.replaceState(null, '', location.pathname)
export function connect(key = '') {
  if (!local && !/^github_pat_[a-zA-Z0-9_]+$/.test(key))
    throw Error('请使用 GitHub 细粒度令牌（github_pat_ 开头）')
  const pending = new AbortController()
  async function api(task: Task) {
    const { path, raw, body } = requestFor(task)
    const signal = AbortSignal.any([pending.signal, AbortSignal.timeout(30000)])
    const options: RequestInit = { cache: 'no-store', credentials: 'omit', redirect: 'error', signal }
    const result = local
      ? await fetch('./api', {
          ...options,
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-OpenGame': launch },
          body: JSON.stringify(task),
        })
      : await fetch('https://api.github.com' + path, {
          ...options,
          headers: {
            Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
            'X-GitHub-Api-Version': apiVersion,
            Authorization: 'Bearer ' + key,
            ...(body ? { 'Content-Type': 'application/json' } : {}),
          },
          method: body ? 'POST' : 'GET',
          body: body ? JSON.stringify(body) : undefined,
        })
    if (!result.ok) {
      if (local) throw Error('本机 GitHub 请求失败，请重新打开启动器并确认 gh 已登录仓库所有者账号')
      if (result.status === 401) throw Error('登录凭证已失效，请重新登录')
      if (result.status === 403 || result.status === 404)
        throw Error('GitHub 拒绝访问或已限流。请检查 OpenGame 仓库授权及 Actions 读写权限。')
      throw Error('GitHub 请求失败（HTTP ' + result.status + '）')
    }
    return result.json()
  }
  const auth = async () => requireOwner(await api({ task: 'me' }))
  return {
    api,
    auth,
    logout: () => {
      key = ''
      pending.abort()
      if (local)
        void fetch('./api', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-OpenGame': launch },
          body: '{"task":"logout"}',
          keepalive: true,
          redirect: 'error',
        }).catch(() => {})
    },
  }
}

export async function queue(session: Session) {
  const issues: Issue[] = []
  const records: Record<string, Decision> = await session.api({ task: 'history' })
  const response = await fetch(site + 'catalog.json?review=' + Date.now(), {
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw Error('无法读取在线游戏目录')
  const live: RawGame[] = (await response.json()).games
  for (let page = 1; ; page++) {
    const data: Issue[] = await session.api({ task: 'issues', page })
    issues.push(...data.filter(isSubmission))
    if (data.length < 100) break
  }
  const rows = await Promise.all(
    issues.map(async (issue): Promise<Review> => {
      const snapshot = await fingerprint(issue)
      const decision = records[issue.number]
      const status =
        decision?.snapshot === snapshot ? decision.action : issue.state === 'open' ? 'pending' : 'closed'
      const row: Review = { issue, snapshot, status, decision }
      try {
        const { game, notes } = parseSubmission(issue.body)
        row.game = game
        row.notes = notes
        row.previous = live.find((g) => g.id === game.id)
        if (status === 'pending') checkUpdate(game, row.previous)
      } catch (e) {
        row.problem = prettyError(e)
      }
      return row
    }),
  )
  const unsynced = Object.values(records).filter(
    (item) =>
      item.action === 'approve' &&
      !live.some((g) => g.id === item.id && item.version && compare(g.version, item.version) >= 0),
  )
  return { rows, live, unsynced }
}

export async function submit(
  session: Session,
  operation: Operation,
  notify: (id: number) => void,
  row?: Review,
  reason = '',
) {
  const input = {
    operation,
    request: crypto.randomUUID(),
    ...(row ? { number: String(row.issue.number), snapshot: row.snapshot, reason } : {}),
  }
  await session.auth()
  const response = await session.api({ task: 'dispatch', input })
  const id = response.workflow_run_id
  if (!Number.isSafeInteger(id)) throw Error('请在 GitHub Actions 确认运行状态')
  notify(id)
  for (let i = 0; i < 180; i++) {
    await new Promise((resolve) => setTimeout(resolve, 4000))
    const run = await session.api({ task: 'run', id })
    if (run.status === 'completed') {
      if (run.conclusion !== 'success')
        throw Error('任务未全部完成，请查看运行日志并刷新状态。若已合入但未上线，可重新部署。')
      return
    }
  }
  throw Error('任务仍在进行，请在 GitHub 查看进度')
}
