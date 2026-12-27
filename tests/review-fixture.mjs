import { readFileSync } from 'node:fs'
import { tagURL } from '../shared/submission.mjs'
const { art, ...luanti } = JSON.parse(readFileSync('catalog/games/luanti.json', 'utf8'))
export const game = {
  ...luanti,
  id: 'skyland',
  title: '云上之岛',
  author: 'SkyStudio',
  repo: 'SkyStudio/skyland',
  summary: '飞越云海，在失落的浮岛之间寻找回家的路。',
  description: '支持离线游玩，单人冒险。',
  ai: '场景概念图使用 AI 辅助，音效与玩法由团队制作。',
  changes: '加入了新的地图和手柄支持。',
}
export function makeIssue(value = game) {
  return {
    number: 31,
    id: 1550,
    state: 'open',
    user: { id: 520, login: 'SkyStudio' },
    title: '[投稿] ' + value.title,
    updated_at: '2026-12-27T09:31:00Z',
    body: [
      '### 正式版本地址',
      tagURL(value),
      '### OpenGame 清单',
      '```json\n' + JSON.stringify(value, null, 2) + '\n```',
      '### 启动方法、测试平台、依赖、联网及存档',
      '实测 Windows、macOS。无需联网，存档位于用户目录。',
      '### 发行确认',
      '- [x] 我有权发行此作品与素材，已如实披露 AI、外部依赖及联网行为。',
    ].join('\n\n'),
  }
}
export const release = {
  published_at: '2026-12-01T13:46:00Z',
  tag_name: game.tag,
  draft: false,
  prerelease: false,
  assets: game.assets.map((a) => ({ ...a, state: 'uploaded', digest: 'sha256:' + a.sha256 })),
}
