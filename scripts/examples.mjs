import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import yazl from 'yazl'
import { digest } from '../desktop/library.mjs'

const titles = [
  [
    'wind',
    '风屿行者',
    'WINDWALKER',
    '冒险,平台跳跃,探索',
    '穿越浮空群岛，收集散落的风之碎片，唤醒沉睡的古老遗迹。',
    '用 A / D 或左右键移动，空格跳跃。空中可再跳一次。在三片空域之间搜集每一枚风之碎片，抵达金色传送门。',
  ],
  [
    'neon',
    '霓虹疾驰',
    'NEON DRIVE',
    '竞速,街机,赛博朋克',
    '在霓虹闪烁的午夜公路上穿梭，挑战一场无碰撞的极速飞驰。',
    '按左右键或 A / D 切换车道。避开来车，驶过 2 公里的夜间赛道。连续超车会让速度越来越快。',
  ],
  [
    'farm',
    '麦田小筑',
    'MEADOW DAYS',
    '模拟经营,种田,休闲',
    '打理一片小农场，在季节结束以前攒够修缮小屋的费用。',
    '点击空地播种，点击成熟植物收获。选择合适的作物并结束当天，收获后可以再次种植。你有 12 天时间赚到 180 枚金币。',
  ],
  [
    'blade',
    '墨影江湖',
    'INK & STEEL',
    '动作,武侠,反应',
    '看清敌人的来势，在水墨山巅用一把剑守住最后的关口。',
    '观察靠近的剑光，在它进入金圈时按对应方向键或 A / D 格挡。连续守住 15 次进攻即可过关，过早出剑会短暂失衡。',
  ],
  [
    'orbit',
    '孤星远航',
    'LONE ORBIT',
    '太空,射击,生存',
    '驾驶最后一艘巡航舰，击碎陨石，穿越危险的行星环。',
    '使用 WASD 或方向键控制飞船，按住空格开火。击碎 30 颗陨石并守护剩余的护盾。',
  ],
]
export async function buildExamples() {
  const games = []
  mkdirSync('public/samples', { recursive: true })
  for (const [id, title, subtitle, tags, summary, description] of titles) {
    const zip = new yazl.ZipFile(),
      chunks = []
    const add = (path, buffer) =>
      zip.addBuffer(buffer, path, { mtime: new Date(2025, 0, 1), forceDosTimestamp: true, compress: false })
    const html = readFileSync('examples/index.html', 'utf8')
      .replaceAll('GAME_TITLE', title)
      .replace('PLAY_GUIDE', description)
      .replace('ART_ID', id)
    add('index.html', Buffer.from(html))
    add('LICENSE', readFileSync('LICENSE'))
    add('play.js', readFileSync('examples/play.js'))
    add('cover.webp', readFileSync('public/art/' + id + '.webp'))
    zip.end()
    for await (const chunk of zip.outputStream) chunks.push(chunk)
    const bytes = Buffer.concat(chunks),
      name = id + '-1.0.0.zip'
    writeFileSync('public/samples/' + name, bytes)
    games.push({
      id,
      title,
      subtitle,
      art: id,
      summary,
      description,
      tags: tags.split(','),
      repo: '',
      author: 'OpenGame Studio',
      version: '1.0.0',
      tag: 'v1.0.0',
      date: '2026-12-27',
      ai: '使用 AI 编写代码与创作概念封面，运行时无需模型或网络。',
      changes: '首个离线试玩版。包含键盘或鼠标操作指引与本地最佳记录。',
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
  writeFileSync('public/studio.json', JSON.stringify(games, null, 2) + '\n')
  console.log('打包', games.length, '款离线试玩')
}
