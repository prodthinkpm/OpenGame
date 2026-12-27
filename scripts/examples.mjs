import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import yazl from 'yazl'
import { digest } from '../desktop/library.mjs'
import { arcade } from '../shared/arcade.mjs'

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
  writeFileSync('public/studio.json', JSON.stringify(games, null, 2) + '\n')
  console.log('打包', arcade.length, '款即玩游戏，安装目录包含', games.length, '款 Studio 作品')
}
