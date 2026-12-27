import { z } from 'zod'

const label = (limit) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .regex(/^[^\x00-\x1f\u202a-\u202e\u2066-\u2069]+$/)
export const repository = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_][a-z0-9._-]{0,99}$/i, '仓库格式应为 owner/repo')
export const slug = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,49}$/)
  .refine((x) => safePath(x))
export const tag = z.string().regex(/^[a-z0-9][a-z0-9._+-]{0,79}$/i, '不支持此版本标签')
export const version = z.string().regex(/^\d{1,8}(?:\.\d{1,8}){0,3}$/, '版本应为数字，如 1.0.2')
export const sha = z.string().regex(/^[\da-f]{64}$/, '需要完整的 SHA-256')
export function safePath(name) {
  return (
    typeof name === 'string' &&
    name.length <= 640 &&
    name
      .split('/')
      .every(
        (part) =>
          part.length > 0 &&
          part.length <= 240 &&
          !/[\\\x00-\x1f<>:"|?*\u202a-\u202e\u2066-\u2069]|[ .]$/.test(part) &&
          !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part),
      )
  )
}
export const bytes = z
  .number()
  .int()
  .positive()
  .lt(2 ** 31, 'GitHub 单个附件须小于 2 GiB')
export const fileName = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_+.()-]{0,198}\.(zip|jar|appimage)$/i)
  .refine(safePath)
export const assetSchema = z
  .strictObject({
    platform: z.enum(['windows', 'macos', 'linux', 'any']),
    arch: z.enum(['arm64', 'x64', 'any']),
    name: fileName,
    size: bytes,
    sha256: sha,
    entry: z.string().refine(safePath, '启动路径必须是包内相对路径'),
  })
  .refine((a) => {
    if (/\.jar$/i.test(a.name)) return a.entry === a.name
    if (/\.appimage$/i.test(a.name)) return a.platform === 'linux' && a.entry === a.name
    if (a.platform === 'macos') return /\.app$/.test(a.entry)
    if (a.platform === 'windows') return /\.exe$/i.test(a.entry)
    return a.platform === 'linux'
  }, '入口与目标系统不匹配，macOS 选 .app，Windows 选 .exe，JAR 和 AppImage 填附件名')
export const gameSchema = z
  .strictObject({
    id: slug,
    title: label(64),
    author: label(64),
    repo: repository,
    summary: label(240),
    description: z.string().trim().max(2400).optional(),
    tags: z.array(label(16)).min(1).max(8),
    ai: label(180),
    art: slug.optional(),
    version,
    tag,
    date: z.iso.date(),
    changes: z.string().trim().min(1).max(3000),
    assets: z.array(assetSchema).min(1).max(20),
  })
  .refine(
    (g) => new Set(g.assets.map((a) => a.platform + '-' + a.arch)).size === g.assets.length,
    '系统与架构不能重复',
  )
export const catalogSchema = z
  .strictObject({
    schema: z.literal(1),
    name: label(64),
    repo: repository.optional(),
    games: z.array(gameSchema).max(2000),
  })
  .refine((c) => new Set(c.games.map((g) => g.id)).size === c.games.length, '游戏 ID 重复')
export function compare(a, b) {
  const x = a.split('.'),
    y = b.split('.')
  for (let i = 0; i < 4; i++) {
    const d = Number(x[i] || 0) - Number(y[i] || 0)
    if (d) return Math.sign(d)
  }
  return 0
}
export function bestAsset(game, platform, arch) {
  const score = (a) => (a.platform === platform ? 2 : 0) + (a.arch === arch ? 1 : 0)
  return game.assets
    .filter(
      (a) => (a.platform === 'any' || a.platform === platform) && (a.arch === 'any' || a.arch === arch),
    )
    .sort((a, b) => score(b) - score(a))[0]
}
export function releaseURL(game, asset) {
  return (
    'https://github.com/' +
    repository.parse(game.repo) +
    '/releases/download/' +
    encodeURIComponent(tag.parse(game.tag)) +
    '/' +
    encodeURIComponent(fileName.parse(asset.name))
  )
}
export function sourceURL(input) {
  const url = new URL(input)
  if (
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^\/[\w./-]+\.json$/.test(url.pathname) ||
    !(/^[a-z0-9][a-z0-9-]*\.github\.io$/.test(url.hostname) || url.hostname === 'raw.githubusercontent.com')
  )
    throw Error('请填写 GitHub Pages 或 raw.githubusercontent.com 上的 HTTPS 目录地址')
  return url.href
}
export const prettyError = (e) =>
  e?.issues
    ?.map((i) => i.path.join('.') + ' ' + i.message)
    .slice(0, 3)
    .join('，') ||
  e.message ||
  String(e)
export function assetFromRelease(a, platform, arch, entry) {
  return assetSchema.parse({
    name: a.name,
    platform,
    arch,
    size: a.size,
    sha256: a.digest?.replace(/^sha256:/, ''),
    entry: /\.zip$/i.test(a.name) ? entry : a.name,
  })
}
export function apiURL(repo, ref = 'latest') {
  return (
    'https://api.github.com/repos/' +
    repository.parse(repo) +
    '/releases/' +
    (ref === 'latest' ? ref : 'tags/' + encodeURIComponent(tag.parse(ref)))
  )
}
// Only offer an upstream update for an unambiguous single matching artifact.
// Never reuse a checksum or infer the entry point from arbitrary upstream text.
export function upstream(game, asset, release) {
  if (!release || release.draft || release.prerelease || !asset) return
  const next = release.tag_name?.replace(/^v/i, '')
  if (!version.safeParse(next).success || compare(next, game.version) <= 0) return
  const rename = (s) => s.replaceAll(game.version, next)
  const match = release.assets.filter(
    (a) => a.name === rename(asset.name) && a.state === 'uploaded' && a.digest?.startsWith('sha256:'),
  )
  if (match.length !== 1) return
  return gameSchema.parse({
    ...game,
    version: next,
    tag: release.tag_name,
    date: release.published_at.slice(0, 10),
    changes: release.body?.trim().slice(0, 3000) || '开发者发布了新版本。',
    assets: [assetFromRelease(match[0], asset.platform, asset.arch, rename(asset.entry))],
  })
}
