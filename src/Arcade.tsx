import { Download, Play } from 'lucide-react'
import { arcade, arcadeFor } from '../shared/arcade.mjs'
import { native, type Game } from './model'
import { useUI } from './ui'

type Entry = (typeof arcade)[number]

function useLaunch() {
  const { run } = useUI()
  return (entry: Entry) => {
    if (native) void run('arcade', entry.id)
    else location.assign('./samples/play/' + entry.id + '/index.html?catalog')
  }
}

export function QuickPlay({ g, hero = false }: { g: Game; hero?: boolean }) {
  const launch = useLaunch()
  const entry = arcadeFor(g)
  if (!entry || g.hidden) return null
  if (entry.related)
    return (
      <div className="relatedGame">
        <button className="secondary" onClick={() => launch(entry)}>
          <Play size={16} fill="currentColor" />
          试玩同类原创《{entry.title}》
        </button>
      </div>
    )
  return (
    <button className={native || hero ? 'secondary' : 'primary'} onClick={() => launch(entry)}>
      <Play size={16} fill="currentColor" />
      直接试玩
    </button>
  )
}

export function Arcade() {
  const launch = useLaunch()
  return (
    <>
      <div className="pageHead">
        <h1>
          即点即玩<small>{arcade.length}</small>
        </h1>
        {!native && (
          <a className="secondary" href="./samples/OpenGame-Arcade.zip" download>
            <Download size={16} />
            下载离线合集
          </a>
        )}
      </div>
      <p className="muted">
        OpenGame Studio 原创小游戏，点击封面即可开始。
        {!native && '也可以下载离线包，解压后打开 index.html。'}
      </p>
      <div className="grid arcade">
        {arcade.map((entry) => (
          <article key={entry.id} className="card">
            <div className="picture">
              <img className="art" src={'./art/' + entry.art + '.webp'} alt="" />
              <span className="startBadge">
                <Play size={17} fill="currentColor" />
              </span>
            </div>
            <button className="cardText" aria-label={'试玩' + entry.title} onClick={() => launch(entry)}>
              <span className="cardTitle">
                <b>{entry.title}</b>
              </span>
              <span className="tags">{entry.tags.join(' · ')}</span>
            </button>
            {!native && (
              <a
                title="下载离线包"
                aria-label={'下载' + entry.title + '离线包'}
                download
                href={'./samples/' + entry.id + '-' + entry.version + '.zip'}
                className="icon grabZip"
              >
                <Download size={17} />
              </a>
            )}
          </article>
        ))}
      </div>
    </>
  )
}
