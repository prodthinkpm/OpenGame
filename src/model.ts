import type { z } from 'zod'
import { gameSchema, assetSchema, bestAsset, compare, apiURL } from '../shared/protocol.mjs'

export type Asset = z.infer<typeof assetSchema>
export type RawGame = z.infer<typeof gameSchema> & { subtitle?: string }
export type Game = RawGame & { key: string; source: string; direct?: boolean; hidden?: boolean }
export type Build = { game: RawGame; asset: Asset; installedAt: number; direct: boolean }
export type Item = { key: string; current: Build; previous?: Build; seconds: number; lastPlayed?: number }
export type Task = {
  key: string
  game: RawGame
  asset: Asset
  phase: string
  received: number
  speed: number
  error?: string
  source: string
}
export type State = {
  platform: string
  arch: string
  root: string
  repo?: string
  games: Game[]
  items: Record<string, Item>
  tasks: Record<string, Task>
  running: string[]
  auto: boolean
  checked: number
  checking: boolean
  errors: string[]
  sources: { url: string; name: string; count: number }[]
}
declare global {
  interface Window {
    openGame?: {
      invoke(method: string, ...args: unknown[]): Promise<{ data: unknown; error?: string }>
      onChange(cb: (s: State) => void): () => void
      onError(cb: (s: string) => void): void
    }
  }
}
export const native = !!window.openGame
export const os: Record<string, string> = {
  macos: 'macOS',
  linux: 'Linux',
  windows: 'Windows',
  any: '全平台',
}
export const phases: Record<string, string> = {
  queued: '排队中',
  downloading: '正在下载',
  verifying: '正在校验',
  installing: '正在安装',
  paused: '已暂停',
  failed: '下载失败',
}
export const initial: State = {
  platform: /mac/i.test(navigator.platform)
    ? 'macos'
    : /win/i.test(navigator.platform)
      ? 'windows'
      : 'linux',
  arch: 'x64',
  root: '',
  games: [],
  items: {},
  tasks: {},
  running: [],
  auto: false,
  checked: 0,
  checking: false,
  errors: [],
  sources: [],
}
export const pick = (g: RawGame, s: State): Asset | undefined => bestAsset(g, s.platform, s.arch)
export const hasUpdate = (g: Game, s: State) =>
  !!s.items[g.key] && compare(g.version, s.items[g.key].current.game.version) > 0 && !!pick(g, s)
export const art = (g: Game) =>
  g.art
    ? g.source.startsWith('https:')
      ? new URL('art/' + g.art + '.webp', g.source).href
      : './art/' + g.art + '.webp'
    : ''
export function size(n: number) {
  if (n < 1024) return n + ' B'
  if (n < 1024 ** 2) return Math.ceil(n / 1024) + ' KB'
  return (n / 1024 ** 2).toFixed(1) + ' MB'
}
export function get<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('opengame:' + key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export const set = (key: string, val: unknown) =>
  localStorage.setItem('opengame:' + key, JSON.stringify(val))
export async function call<T = void>(method: string, ...args: unknown[]): Promise<T> {
  if (!window.openGame) throw Error('请使用桌面客户端')
  const response = await window.openGame.invoke(method, ...args)
  if (response.error) throw Error(response.error)
  return response.data as T
}
export async function load(): Promise<State> {
  if (native) return call<State>('state')
  const [catalog, studio] = await Promise.all(
    ['catalog', 'studio'].map((k) =>
      fetch('./' + k + '.json', { cache: 'no-cache' }).then((r) => r.json()),
    ),
  )
  const list = (games: RawGame[], source: string) =>
    games.map((g) => ({ ...g, source, key: source + '-' + g.id }))
  return {
    ...initial,
    repo: catalog.repo,
    games: [...list(studio, 'studio'), ...list(catalog.games, 'community')],
  }
}
type ReleaseInfo = {
  tag_name: string
  published_at: string
  draft: boolean
  prerelease: boolean
  body: string
  assets: { name: string; size: number; digest: string; state: string }[]
}
export async function release(repo: string, tag: string): Promise<ReleaseInfo> {
  if (native) return call<ReleaseInfo>('release', repo, tag)
  const r = await fetch(apiURL(repo, tag), { signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw Error('GitHub 请求失败 HTTP ' + r.status)
  return await r.json()
}
export function go(path: string) {
  if (location.hash === '#/' + path) window.dispatchEvent(new Event('same-page'))
  else window.location.hash = '/' + path
}
export function openExternal(url: string) {
  if (native) void call('link', url)
  else window.open(url, '_blank', 'noopener,noreferrer')
}
export function downloadJSON(file: string, data: unknown) {
  const a = document.createElement('a')
  a.download = file
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
