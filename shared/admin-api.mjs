import { checkInput, project } from './owner.mjs'
export const apiVersion = '2026-03-10'
export function requestFor(request) {
  const { task, page, id, input } = request
  const repo = '/repos/' + project
  const workflow = repo + '/actions/workflows/pages.yml'
  if (task === 'me') return { path: '/user' }
  if (task === 'history') return { path: repo + '/contents/catalog/moderation.json?ref=main', raw: true }
  if (task === 'issues' && Number.isSafeInteger(page) && page > 0)
    return { path: repo + '/issues?state=all&per_page=100&sort=created&direction=desc&page=' + page }
  if (task === 'run' && Number.isSafeInteger(id) && id > 0) return { path: repo + '/actions/runs/' + id }
  if (task === 'dispatch') {
    checkInput(input)
    const { operation, number, snapshot, reason, request } = input
    return {
      path: workflow + '/dispatches',
      body: { ref: 'main', inputs: { operation, number, snapshot, reason, request } },
    }
  }
  throw Error('未知的后台请求')
}
