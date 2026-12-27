import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  ChevronRight,
  Download,
  Gamepad2,
  Heart,
  LoaderCircle,
  Play,
  RefreshCw,
  X,
} from 'lucide-react'
import { arcadeFor } from '../shared/arcade.mjs'
import { art, go, hasUpdate, native, pick, phases, type State, type Game } from './model'

export type Dialog = {
  kind: 'install' | 'uninstall' | 'rollback' | 'client' | 'account' | 'notifications'
  game?: Game
}
export type Actions = {
  s: State
  wish: Record<string, string>
  toggle: (g: Game) => void
  modal: (d?: Dialog) => void
  toast: (msg: string) => void
  run: (method: string, ...args: unknown[]) => Promise<boolean>
}
export const UI = createContext<Actions>(null!)
export const useUI = () => useContext(UI)
export function Cover({ g }: { g: Game }) {
  const [failed, fail] = useState(false)
  return art(g) && !failed ? (
    <img className="art" src={art(g)} alt="" onError={() => fail(true)} />
  ) : (
    <div className="art fallback">
      <Gamepad2 size={54} />
    </div>
  )
}
export function HeartButton({ g, label = false }: { g: Game; label?: boolean }) {
  const { wish, toggle } = useUI(),
    active = !!wish[g.key]
  const text = active ? '移出心愿单' : '加入心愿单'
  return (
    <button
      className={'heart ' + (active ? 'active' : '') + (label ? ' wide' : '')}
      aria-label={text}
      title={text}
      aria-pressed={active}
      onClick={() => toggle(g)}
    >
      <Heart size={19} fill={active ? 'currentColor' : 'none'} />
      {label && (active ? '已在心愿单' : text)}
    </button>
  )
}
export function MainButton({ g, hero = false }: { g: Game; hero?: boolean }) {
  const { s, modal, run } = useUI()
  const task = s.tasks[g.key],
    running = s.running.includes(g.key),
    item = s.items[g.key],
    supported = pick(g, s)
  if (task)
    return (
      <button className="primary" onClick={() => go('downloads')}>
        <Download size={18} />
        {phases[task.phase]}
        {task.phase === 'downloading'
          ? ' ' + Math.floor((task.received / task.asset.size) * 100) + '%'
          : ''}
      </button>
    )
  if (running)
    return (
      <button className="primary" disabled>
        <LoaderCircle className="spin" size={18} />
        运行中
      </button>
    )
  if (item)
    return (
      <button className="primary" onClick={() => run('play', g.key)}>
        <Play fill="currentColor" size={17} />
        开始游戏
      </button>
    )
  if (!native && hero)
    return (
      <button className="primary" onClick={() => go('game/' + g.key)}>
        查看详情
        <ChevronRight size={18} />
      </button>
    )
  if (!native)
    return (
      <button
        className={arcadeFor(g) && g.source === 'studio' ? 'secondary' : 'primary'}
        onClick={() => modal({ kind: 'client', game: g })}
      >
        <Download size={18} />
        获取游戏
      </button>
    )
  return (
    <button className="primary" disabled={!supported} onClick={() => modal({ kind: 'install', game: g })}>
      <Download size={18} />
      {supported ? '免费安装' : '暂不支持此设备'}
    </button>
  )
}
export function Card({ g }: { g: Game }) {
  const { s, wish } = useUI()
  return (
    <article className={'card' + (wish[g.key] ? ' liked' : '')}>
      <div className="picture">
        <Cover g={g} />
        <HeartButton g={g} />
      </div>
      <button className="cardText" onClick={() => go('game/' + g.key)}>
        <span className="cardTitle">
          <b>{g.title}</b>
          <span className="price">
            {hasUpdate(g, s) ? (
              '可更新'
            ) : s.items[g.key] ? (
              <>
                <Check size={15} />
                已安装
              </>
            ) : (
              '免费'
            )}
          </span>
        </span>
        <span className="tags">{g.tags.slice(0, 3).join(' · ')}</span>
      </button>
    </article>
  )
}
export function Grid({ games }: { games: Game[] }) {
  return (
    <div className="grid">
      {games.map((g) => (
        <Card key={g.key} g={g} />
      ))}
    </div>
  )
}
export function Empty({ title, hint, children }: { title: string; hint: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Gamepad2 size={44} />
      <h3>{title}</h3>
      <p>{hint}</p>
      {children || (
        <button className="secondary" onClick={() => go('discover')}>
          发现游戏
        </button>
      )}
    </div>
  )
}
export function Modal({ title, children }: { title: string; children: ReactNode }) {
  const { modal } = useUI()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={() => modal()}
      onClick={(e) => {
        if (e.target === ref.current) modal()
      }}
    >
      <div className="modalbody">
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" aria-label="关闭" onClick={() => modal()}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function UpdateCheck() {
  const { s, run, toast } = useUI()
  return (
    <button
      className="secondary"
      disabled={s.checking}
      onClick={async () => {
        if (await run('check')) toast('已完成检查，结果见下载管理')
      }}
    >
      <RefreshCw size={16} className={s.checking ? 'spin' : ''} />
      {s.checking ? '检查中' : '检查更新'}
    </button>
  )
}
