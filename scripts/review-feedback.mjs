import { readFileSync } from 'node:fs'
import { authorize, checkInput, checkIssue, project } from '../shared/owner.mjs'

authorize(process.env)
const input = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).inputs
checkInput(input)
const message = {
  approve: '审核通过，已加入 [OpenGame 目录](https://prodthinkpm.github.io/OpenGame/)。',
  changes: '请根据下方意见修改本帖正文。修改后会重新进入审核队列。',
  reject: '本次投稿未通过。如有修改，欢迎重新投稿。',
}[input.operation]
if (!message) throw Error('无效的反馈类型')
const endpoint = 'https://api.github.com/repos/' + project + '/issues/' + input.number
async function api(path = '', method = 'GET', data) {
  const res = await fetch(endpoint + path, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, 'Content-Type': 'application/json' },
    body: data && JSON.stringify(data),
  })
  if (!res.ok) throw Error('反馈写入失败 HTTP ' + res.status)
  return res.json()
}
await checkIssue(await api(), input)
const reason = input.reason
  .trim()
  .split('\n')
  .map((line) => '    ' + line)
  .join('\n')
await api('/comments', 'POST', { body: '**OpenGame 审核**　' + message + '\n\n' + reason })
if (input.operation !== 'changes') {
  await checkIssue(await api(), input)
  await api('', 'PATCH', {
    state: 'closed',
    state_reason: input.operation === 'approve' ? 'completed' : 'not_planned',
  })
}
