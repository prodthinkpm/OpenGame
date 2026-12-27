import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { digest } from '../desktop/library.mjs'
import { fetchJSON } from '../desktop/transfer.mjs'
import { gameSchema, prettyError } from '../shared/protocol.mjs'
import { checkIssue, checkInput, authorize, project, owner, fingerprint } from '../shared/owner.mjs'
import {
  parseSubmission,
  verifyRelease,
  releaseEndpoint,
  checkUpdate,
  tagURL,
} from '../shared/submission.mjs'

const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
const issueURL = (number) => 'https://api.github.com/repos/' + project + '/issues/' + number

export async function applyDecision({ dir, input, issue, get = fetchJSON, run }) {
  checkInput(input)
  await checkIssue(issue, input)
  const file = join(dir, 'catalog/moderation.json')
  const history = read(file)
  const prior = history[input.number]
  if (prior?.snapshot === input.snapshot) throw Error('此版投稿已处理，请刷新队列')
  const record = {
    action: input.operation,
    snapshot: input.snapshot,
    reason: input.reason.trim(),
    reviewer: owner.login,
    date: new Date().toISOString(),
    run,
  }
  const paths = ['catalog/moderation.json']
  if (input.operation === 'approve') {
    const { game } = parseSubmission(issue.body)
    const path = 'catalog/games/' + game.id + '.json',
      review = 'catalog/reviews/' + game.id + '.json'
    const existing = existsSync(join(dir, path)) ? gameSchema.parse(read(join(dir, path))) : undefined
    checkUpdate(game, existing)
    if (game.art && !existsSync(join(dir, 'public/art/' + game.art + '.webp')))
      throw Error('请先提交封面资源')
    await verifyRelease(game, await get(releaseEndpoint(game)))
    Object.assign(record, { id: game.id, version: game.version, sha256: digest(JSON.stringify(game)) })
    save(join(dir, path), game)
    save(join(dir, review), {
      state: 'approved',
      sha256: record.sha256,
      date: record.date,
      reason: record.reason,
      issue: issue.number,
      reviewer: owner.login,
    })
    paths.push(path, review)
  } else if (!['changes', 'reject'].includes(input.operation)) throw Error('无效的审核操作')
  history[input.number] = record
  save(file, history)
  return paths
}

// The rehearsal never stages files or contacts a real issue. It checks a public release
// against the same parser, review writer and production catalog builder.
async function rehearsal(dir) {
  const { art, ...source } = read(join(dir, 'catalog/games/luanti.json'))
  const game = { ...source, id: 'review-rehearsal' }
  if (existsSync(join(dir, 'catalog/games/' + game.id + '.json'))) throw Error('演练 ID 已被占用')
  const issue = {
    number: 9999999999,
    id: 0,
    state: 'open',
    user: owner,
    title: '[投稿] 演练',
    body: [
      '### 正式版本地址',
      tagURL(game),
      '### OpenGame 清单',
      '```json\n' + JSON.stringify(game) + '\n```',
      '### 启动方法、测试平台、依赖、联网及存档',
      '仅在临时工作区验证收录流程',
      '### 发行确认',
      '- [x] 我有权发行此作品与素材，已如实披露 AI、外部依赖及联网行为。',
    ].join('\n\n'),
  }
  const input = {
    operation: 'approve',
    request: crypto.randomUUID(),
    reason: '临时审核演练',
    number: String(issue.number),
    snapshot: await fingerprint(issue),
  }
  await applyDecision({ dir, input, issue, run: process.env.GITHUB_RUN_ID })
}

async function main() {
  const env = process.env
  authorize(env)
  const input = read(env.GITHUB_EVENT_PATH).inputs
  const dir = process.cwd()
  const stage = process.argv[2]
  if (input.operation === 'dry-run') {
    if (stage === 'prepare') return rehearsal(dir)
    if (stage === 'verify' && read('dist/catalog.json').games.some((g) => g.id === 'review-rehearsal')) {
      console.log('演练通过，未写入线上目录')
      return
    }
    throw Error('演练未通过')
  }
  checkInput(input)
  const issue = await fetchJSON(issueURL(input.number))
  if (stage === 'prepare') {
    const paths = await applyDecision({ dir, input, issue, run: env.GITHUB_RUN_ID })
    execFileSync('git', ['add', '--', ...paths])
    return
  }
  if (stage !== 'verify') throw Error('未知的审核阶段')
  await checkIssue(issue, input)
  const record = read('catalog/moderation.json')[input.number]
  if (
    record.run !== env.GITHUB_RUN_ID ||
    record.snapshot !== input.snapshot ||
    record.action !== input.operation
  )
    throw Error('审核记录不匹配')
  if (input.operation === 'approve') {
    const { game } = parseSubmission(issue.body)
    const published = read('dist/catalog.json').games.find((g) => g.id === game.id)
    if (!published || digest(JSON.stringify(published)) !== record.sha256)
      throw Error('构建结果与审核内容不一致')
    verifyRelease(game, await fetchJSON(releaseEndpoint(game)))
  }
}

if (import.meta.main) {
  main().catch((e) => {
    console.error(
      '审核未完成 ' +
        prettyError(e)
          .replace(/[\r\n]+/g, ' ')
          .slice(0, 600),
    )
    process.exitCode = 1
  })
}
