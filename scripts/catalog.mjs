import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { gameSchema, catalogSchema, slug, prettyError, repository } from '../shared/protocol.mjs'
import { releaseEndpoint, verifyRelease } from '../shared/submission.mjs'
import { digest } from '../desktop/library.mjs'
import { fetchJSON } from '../desktop/transfer.mjs'
import { buildNotices } from './notices.mjs'
import { buildExamples } from './examples.mjs'
const [cmd = 'check', id, reason] = process.argv.slice(2)
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
const hash = (game) => digest(JSON.stringify(game))
function load(id) {
  const game = gameSchema.parse(read('catalog/games/' + slug.parse(id) + '.json'))
  if (game.id !== id) throw Error('文件名须与游戏 ID 一致')
  if (game.art && !existsSync('public/art/' + game.art + '.webp')) throw Error('封面文件不存在')
  return game
}
function generate() {
  const games = []
  for (const file of readdirSync('catalog/games').sort()) {
    if (!file.endsWith('.json')) continue
    const id = file.slice(0, -5),
      game = load(id),
      review = 'catalog/reviews/' + id + '.json'
    if (!existsSync(review)) {
      console.warn('待审核', id)
      continue
    }
    const decision = read(review)
    if (decision.state === 'withdrawn') {
      console.warn('已撤回', id)
      continue
    }
    if (decision.sha256 !== hash(game) || decision.state !== 'approved')
      throw Error(id + ' 内容已变化，请重新审核')
    games.push(game)
  }
  const cfg = read('catalog/community.json')
  if (process.env.OPENGAME_REPOSITORY) cfg.repo = repository.parse(process.env.OPENGAME_REPOSITORY)
  const out = catalogSchema.parse({ ...cfg, games })
  if (Buffer.byteLength(JSON.stringify(out, null, 2) + '\n') > 6 * 1024 ** 2)
    throw Error('社区目录超过客户端 6 MiB 上限')
  if (cmd === 'build') {
    mkdirSync('public', { recursive: true })
    save('public/catalog.json', out)
    buildNotices(out.repo || 'prodthinkpm/OpenGame')
  }
  console.log('收录', games.length, '款 GitHub 游戏')
}
try {
  if (cmd === 'approve' || cmd === 'withdraw') {
    const game = load(id)
    if (!reason?.trim()) throw Error('需要填写审核理由')
    save('catalog/reviews/' + id + '.json', {
      state: cmd === 'approve' ? 'approved' : 'withdrawn',
      sha256: hash(game),
      reason,
      date: new Date().toISOString(),
    })
  } else if (cmd === 'verify') {
    const game = load(id)
    verifyRelease(game, await fetchJSON(releaseEndpoint(game)))
    for (const a of game.assets) console.log('OK', a.name)
  } else if (cmd === 'build' || cmd === 'check') {
    generate()
    if (cmd === 'build') await buildExamples()
  } else throw Error('用法 npm run catalog -- check | verify ID | approve ID 理由 | withdraw ID 理由')
} catch (e) {
  console.error(prettyError(e))
  process.exitCode = 1
}
