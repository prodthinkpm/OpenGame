import { gameSchema, compare, apiURL } from './protocol.mjs'

export function parseSubmission(body) {
  const fields = (body || '')
    .replaceAll('\r\n', '\n')
    .trim()
    .match(
      /^### 正式版本地址\s*\n([\s\S]*?)\n### OpenGame 清单\s*\n([\s\S]*?)\n### 启动方法、测试平台、依赖、联网及存档\s*\n([\s\S]*?)\n### 发行确认\s*\n([\s\S]+)$/,
    )
  if (!fields) throw Error('请完整使用「游戏投稿或更新」模板')
  const [, url, raw, notes, consent] = fields.map((x) => x.trim())
  const json = raw.match(/^```(?:json)?\s*\n([\s\S]+)\n```$/i)?.[1] || raw
  let value
  try {
    value = JSON.parse(json)
  } catch {
    throw Error('OpenGame 清单需要完整 JSON 正文，请勿只放附件链接')
  }
  const game = gameSchema.parse(value)
  if (game.tag === 'latest' || ![tagURL(game), tagURL(game).replaceAll('%2B', '+')].includes(url))
    throw Error('正式版本地址与清单仓库或标签不一致')
  if (game.art && game.art !== game.id) throw Error('封面 ID 需要与游戏 ID 一致')
  if (!notes || notes === '_No response_') throw Error('缺少启动方法与测试说明')
  if (!/^- \[[xX]\] 我有权发行此作品与素材，已如实披露 AI、外部依赖及联网行为。$/.test(consent))
    throw Error('缺少发行确认')
  return { game, notes }
}

export function tagURL(game) {
  return 'https://github.com/' + game.repo + '/releases/tag/' + encodeURIComponent(game.tag)
}
export function checkUpdate(game, previous) {
  if (!previous) return
  if (previous.repo.toLowerCase() !== game.repo.toLowerCase()) throw Error('该游戏 ID 已绑定其他仓库')
  if (compare(game.version, previous.version) <= 0)
    throw Error('更新版本必须高于已收录版本 ' + previous.version)
}
export function releaseEndpoint(game) {
  if (game.tag === 'latest') throw Error('请填写固定版本标签')
  return apiURL(game.repo, game.tag)
}
export function verifyRelease(game, release) {
  if (
    release.tag_name !== game.tag ||
    release.draft !== false ||
    release.prerelease !== false ||
    !release.published_at ||
    !Array.isArray(release.assets)
  )
    throw Error('不存在对应的公开正式版本')
  for (const asset of game.assets) {
    const target = release.assets.find((a) => a.name === asset.name)
    if (
      !target ||
      target.state !== 'uploaded' ||
      target.size !== asset.size ||
      target.digest !== 'sha256:' + asset.sha256
    )
      throw Error(asset.name + ' 的名称、大小或 SHA-256 与 GitHub 不符，或缺少摘要')
  }
}
