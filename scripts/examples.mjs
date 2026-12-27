import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs'
import yazl from 'yazl'
import { z } from 'zod'
import { assetSchema, gameSchema, slug } from '../shared/protocol.mjs'
import { digest } from '../desktop/library.mjs'

import { arcade } from '../shared/arcade.mjs'

// Optional local previews use the offline Studio entry, never a community executable.
const localStudio = z.strictObject({
  ...gameSchema.shape,
  subtitle: z.string().max(80).optional(),
  repo: z.literal(''),
  art: slug,
  assets: z.tuple([
    z.strictObject({
      ...assetSchema.shape,
      platform: z.literal('any'),
      arch: z.literal('any'),
      entry: z.literal('index.html'),
    }),
  ]),
})

function includeLocalPreviews(games) {
  const dir = 'examples/local'
  if (process.env.CI || !existsSync(dir + '/studio.json')) return
  const previews = z.array(localStudio).parse(JSON.parse(readFileSync(dir + '/studio.json', 'utf8')))
  const ids = new Set(arcade.map((game) => game.id))
  for (const game of previews) {
    const [asset] = game.assets
    if (ids.has(game.id) || asset.name !== game.id + '-' + game.version + '.zip')
      throw Error('本地试玩 ID 重复或包名与版本不匹配：' + game.id)
    ids.add(game.id)
    const bytes = readFileSync(dir + '/samples/' + asset.name)
    if (bytes.length !== asset.size || digest(bytes) !== asset.sha256)
      throw Error('本地试玩包大小或摘要不符：' + game.id)
    const cover = 'local-' + game.id
    copyFileSync(dir + '/art/' + game.art + '.webp', 'public/art/' + cover + '.webp')
    game.art = cover
    writeFileSync('public/samples/' + asset.name, bytes)
  }
  games.splice(2, 0, ...previews)
}

async function writeZip(zip, name) {
  const chunks = []
  zip.end()
  for await (const chunk of zip.outputStream) chunks.push(chunk)
  const bytes = Buffer.concat(chunks)
  writeFileSync('public/samples/' + name, bytes)
  return bytes
}

export async function buildExamples() {
  const bundle = new yazl.ZipFile()
  const options = { mtime: new Date(2025, 0, 1), forceDosTimestamp: true, compress: false }
  const games = []
  mkdirSync('public/samples', { recursive: true })
  for (const { id, title, subtitle, tags, summary, description, art, color, version, related } of arcade) {
    const dir = 'public/samples/play/' + id
    mkdirSync(dir, { recursive: true })
    const zip = new yazl.ZipFile()
    const add = (path, buffer) => {
      writeFileSync(dir + '/' + path, buffer)
      zip.addBuffer(buffer, path, options)
      bundle.addBuffer(buffer, id + '/' + path, options)
    }
    const html = readFileSync('examples/index.html', 'utf8')
      .replaceAll('GAME_TITLE', title)
      .replace('PLAY_GUIDE', description)
      .replace('ART_ID', id)
      .replace('ACCENT_COLOR', color)
      .replace('SUB_TITLE', subtitle)
    add('index.html', Buffer.from(html))
    add('LICENSE', readFileSync('LICENSE'))
    add('game.js', readFileSync('examples/games/' + id + '.js'))
    add('play.js', readFileSync('examples/play.js'))
    add('cover.webp', readFileSync('public/art/' + art + '.webp'))
    const name = id + '-' + version + '.zip'
    const bytes = await writeZip(zip, name)
    if (related) continue
    games.push({
      id,
      title,
      subtitle,
      art: id,
      summary,
      description,
      tags,
      repo: '',
      author: 'OpenGame Studio',
      version,
      tag: 'v' + version,
      date: '2026-12-27',
      ai: '使用 AI 编写代码与创作概念封面，运行时无需模型或网络。',
      changes: '更新关卡、美术和玩法，新增触控操作、音效开关和暂停重玩。',
      assets: [
        {
          name,
          platform: 'any',
          arch: 'any',
          entry: 'index.html',
          size: bytes.length,
          sha256: digest(bytes),
        },
      ],
    })
  }
  const cards = arcade.map(
    ({ id, title, tags }) =>
      '<a href="./' +
      id +
      '/index.html?collection"><img src="./' +
      id +
      '/cover.webp" alt=""><div>' +
      title +
      '<b>▶ 开始</b></div><small>' +
      tags.join(' · ') +
      '</small></a>',
  )
  const index = Buffer.from(
    readFileSync('examples/collection.html', 'utf8').replace('GAME_GRID', cards.join('\n')),
  )
  writeFileSync('public/samples/play/index.html', index)
  bundle.addBuffer(index, 'index.html', options)
  await writeZip(bundle, 'OpenGame-Arcade.zip')
  includeLocalPreviews(games)
  writeFileSync('public/studio.json', JSON.stringify(games, null, 2) + '\n')
  console.log('打包', arcade.length, '款即玩游戏，安装目录包含', games.length, '款 Studio 作品')
}
