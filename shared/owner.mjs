export const owner = Object.freeze({ login: 'prodthinkpm', id: 274960443 })
export const project = 'prodthinkpm/OpenGame'
export const projectId = 1513629029

export function requireOwner(user) {
  if (user?.id !== owner.id || user.login !== owner.login)
    throw Error('仅允许仓库所有者 @' + owner.login + ' 登录')
}

export function authorize(env) {
  requireOwner({ id: Number(env.GITHUB_ACTOR_ID), login: env.GITHUB_ACTOR })
  if (
    env.GITHUB_REPOSITORY !== project ||
    Number(env.GITHUB_REPOSITORY_ID) !== projectId ||
    Number(env.GITHUB_REPOSITORY_OWNER_ID) !== owner.id ||
    env.GITHUB_EVENT_NAME !== 'workflow_dispatch' ||
    env.GITHUB_REF !== 'refs/heads/main' ||
    env.GITHUB_TRIGGERING_ACTOR !== owner.login ||
    env.GITHUB_RUN_ATTEMPT !== '1'
  )
    throw Error('请由项目所有者从 main 重新发起审核')
}

export async function fingerprint(issue) {
  // Comments and workflow notifications change updated_at, but not the reviewed content.
  const data = JSON.stringify([
    issue.number,
    issue.id,
    issue.user?.id,
    issue.user?.login,
    issue.title,
    issue.body,
  ])
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data))
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function isSubmission(issue) {
  return (
    !issue.pull_request &&
    (/^\s*[\[【]投稿[\]】]/.test(issue.title) || /^### OpenGame 清单\s*$/m.test(issue.body || ''))
  )
}

export async function checkIssue(issue, inputs) {
  if (
    !isSubmission(issue) ||
    issue.state !== 'open' ||
    String(issue.number) !== inputs.number ||
    !issue.user?.id ||
    (await fingerprint(issue)) !== inputs.snapshot
  )
    throw Error('投稿已更改、关闭或不属于游戏投稿，请刷新队列后重新审核')
}

export function checkInput(input) {
  if (
    !input ||
    !/^[a-f0-9-]{36}$/.test(input.request) ||
    !['publish', 'approve', 'reject', 'changes', 'dry-run'].includes(input.operation)
  )
    throw Error('无效的操作或请求编号')
  if (['publish', 'dry-run'].includes(input.operation)) return
  if (!/^[1-9][0-9]{0,9}$/.test(input.number) || !/^[0-9a-f]{64}$/.test(input.snapshot))
    throw Error('无效的投稿编号或摘要')
  if (
    typeof input.reason !== 'string' ||
    !input.reason.trim() ||
    input.reason.length > 400 ||
    /[\x00-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(input.reason)
  )
    throw Error('请填写 1 至 400 字的公开审核意见')
}
