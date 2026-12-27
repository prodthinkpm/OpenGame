import { useState } from 'react'
import { ArrowUpRight, FileJson2, Search, Trash2 } from 'lucide-react'
import { fileName, assetSchema, gameSchema, prettyError, repository } from '../shared/protocol.mjs'
import { call, downloadJSON, go, native, openExternal, os, release, size } from './model'
import { useUI } from './ui'
type Release = Awaited<ReturnType<typeof release>>
type Target = { index: number; platform: string; arch: string; entry: string; sha256: string }
function target(r: Release, index: number): Target {
  const a = r.assets[index],
    n = a.name.toLowerCase()
  return {
    index,
    platform: n.endsWith('.jar')
      ? 'any'
      : /mac|osx|darwin/.test(n)
        ? 'macos'
        : /linux|appimage/.test(n)
          ? 'linux'
          : 'windows',
    arch: n.includes('arm64') ? 'arm64' : /x64|x86_64|win64/.test(n) ? 'x64' : 'any',
    entry: n.endsWith('.zip') ? '' : a.name,
    sha256: a.digest?.replace(/^sha256:/, '') || '',
  }
}
export function Developer() {
  const { s, toast } = useUI()
  const [repo, edit] = useState(''),
    [tag, ref] = useState(''),
    [info, show] = useState<Release>(),
    [targets, select] = useState<Target[]>([]),
    [working, wait] = useState(false),
    [error, fail] = useState('')
  const load = async () => {
    wait(true)
    fail('')
    show(undefined)
    try {
      const name = repository.parse(
        repo
          .trim()
          .replace(/^https:\/\/github.com\//, '')
          .replace(/\/$/, ''),
      )
      edit(name)
      const r = await release(name, tag.trim() || 'latest')
      if (r.draft || r.prerelease) throw Error('请使用正式发布的版本')
      r.assets = r.assets.filter((a) => a.state === 'uploaded' && fileName.safeParse(a.name).success)
      if (!r.assets.length)
        throw Error('没有可用的 ZIP、JAR 或 AppImage。请先在 GitHub Releases 上传附件。')
      show(r)
      select([target(r, 0)])
    } catch (e) {
      fail(prettyError(e))
    } finally {
      wait(false)
    }
  }
  function patch(i: number, changes: Partial<Target>) {
    select(targets.map((t, j) => (i === j ? { ...t, ...changes } : t)))
  }
  async function submit(form: HTMLFormElement, action: string) {
    if (!info) return
    const fields = new FormData(form)
    const val = (key: string) => String(fields.get(key) || '').trim()
    try {
      const game = gameSchema.parse({
        title: val('title'),
        id: val('id'),
        author: val('author'),
        repo,
        version: val('version'),
        tag: info.tag_name,
        summary: val('summary'),
        description: val('description'),
        tags: val('tags')
          .split(/[,，、]+/)
          .map((t) => t.trim()),
        ai: val('ai'),
        changes: val('changes'),
        date: info.published_at.slice(0, 10),
        assets: targets.map(({ index, ...t }) => {
          const a = info.assets[index]
          return assetSchema.parse({ ...t, name: a.name, size: a.size })
        }),
      })
      if (action === 'import') {
        const key = await call<string>('personal', game)
        toast('已加入个人目录')
        go('game/' + key)
      } else {
        downloadJSON(game.id + '.json', game)
        toast('已生成投稿文件，请提交给社区维护者')
      }
      fail('')
    } catch (e) {
      fail(prettyError(e))
    }
  }
  return (
    <>
      <div className="pageHead">
        <h1>开发者中心</h1>
        {s.repo && (
          <button
            className="secondary"
            onClick={() => openExternal('https://github.com/' + s.repo + '/issues/new?template=game.yml')}
          >
            前往投稿 <ArrowUpRight size={16} />
          </button>
        )}
      </div>
      <p className="muted">
        将游戏包放在自己的公开 GitHub 仓库中。在这里读取正式版本，导出投稿文件或先在本机试装。
      </p>
      <div className="panel">
        <h2>1　读取 GitHub Release</h2>
        <form
          className="lookup"
          onSubmit={(e) => {
            e.preventDefault()
            load()
          }}
        >
          <label>
            仓库地址
            <input
              disabled={working}
              required
              placeholder="owner/repo"
              value={repo}
              onChange={(e) => {
                edit(e.target.value)
                show(undefined)
              }}
            />
          </label>
          <label>
            标签（可选）
            <input
              disabled={working}
              placeholder="默认读取最新版本"
              value={tag}
              onChange={(e) => {
                ref(e.target.value)
                show(undefined)
              }}
            />
          </label>
          <button className="primary" disabled={working}>
            <Search size={17} />
            {working ? '正在读取' : '读取版本'}
          </button>
        </form>
        <small>
          支持 ZIP、JAR 与 Linux AppImage。单个附件须小于 2 GiB，ZIP
          内不能含符号链接。请确保有权分发游戏及素材。
        </small>
        {!info && error && <p className="error">{error}</p>}
      </div>
      {info && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
            submit(e.currentTarget, submitter?.value)
          }}
        >
          <div className="panel">
            <h2>2　选择安装包</h2>
            {targets.map((t, i) => {
              const a = info.assets[t.index]
              return (
                <div className="target" key={i}>
                  <div className="cols">
                    <label>
                      附件
                      <select
                        value={t.index}
                        onChange={(e) => patch(i, target(info, Number(e.target.value)))}
                      >
                        {info.assets.map((a, j) => (
                          <option value={j} key={a.name}>
                            {a.name} · {size(a.size)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="row">
                      <label>
                        系统
                        <select value={t.platform} onChange={(e) => patch(i, { platform: e.target.value })}>
                          {Object.entries(os).map(([p, v]) => (
                            <option value={p} key={p}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        架构
                        <select value={t.arch} onChange={(e) => patch(i, { arch: e.target.value })}>
                          <option value="any">通用</option>
                          <option>x64</option>
                          <option>arm64</option>
                        </select>
                      </label>
                      {i > 0 && (
                        <button
                          type="button"
                          className="icon"
                          aria-label="移除安装包"
                          onClick={() => select(targets.filter((_, j) => j !== i))}
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>
                    <label>
                      启动入口
                      <input
                        required
                        placeholder="MyGame.app 或 bin/game.exe"
                        readOnly={!a.name.toLowerCase().endsWith('.zip')}
                        value={t.entry}
                        onChange={(e) => patch(i, { entry: e.target.value })}
                      />
                    </label>
                    <label>
                      SHA-256
                      <input
                        required
                        readOnly={!!a.digest}
                        placeholder="请粘贴本机计算的 SHA-256"
                        value={t.sha256}
                        onChange={(e) => patch(i, { sha256: e.target.value.toLowerCase() })}
                      />
                    </label>
                  </div>
                </div>
              )
            })}
            <button
              type="button"
              className="secondary"
              onClick={() => select([...targets, target(info, 0)])}
            >
              ＋ 添加其他平台
            </button>
          </div>
          <div className="panel">
            <h2>3　游戏资料</h2>
            <div className="cols">
              <label>
                显示名称
                <input name="title" required defaultValue={repo.split('/')[1]} />
              </label>
              <label>
                游戏 ID
                <input
                  name="id"
                  required
                  defaultValue={repo
                    .split('/')[1]
                    .toLowerCase()
                    .replace(/[^a-z0-9-]/g, '-')}
                  placeholder="小写字母、数字和短横线"
                />
              </label>
              <label>
                开发者
                <input name="author" required defaultValue={repo.split('/')[0]} />
              </label>
              <label>
                版本号
                <input name="version" required defaultValue={info.tag_name.replace(/^v/i, '')} />
              </label>
              <label>
                类型标签
                <input name="tags" required placeholder="冒险，独立，解谜" />
              </label>
              <label>
                AI 使用说明
                <input name="ai" required placeholder="例如 AI 辅助编程，运行时离线" />
              </label>
            </div>
            <label>
              一句话介绍
              <input name="summary" required maxLength={240} />
            </label>
            <label>
              详细介绍和运行环境
              <textarea name="description" rows={3} />
            </label>
            <label>
              更新说明
              <textarea
                name="changes"
                required
                rows={4}
                defaultValue={info.body?.slice(0, 3000) || '发布 ' + info.tag_name}
              />
            </label>
            <p className="muted">
              将导出的 JSON 全文粘贴到「游戏投稿或更新」表单的清单栏，补充测试说明后提交。更新时沿用相同的
              ID 与仓库名。
            </p>
            {error && <p className="error">{error}</p>}
            <div className="row wrap">
              <button className="primary" value="export">
                <FileJson2 size={17} />
                导出投稿文件
              </button>
              {native && (
                <button className="secondary" value="import">
                  加入个人目录
                </button>
              )}
            </div>
          </div>
        </form>
      )}
      {!info && (
        <div className="panel">
          <h2>发布与更新</h2>
          <ol>
            <li>
              把各系统的成品放在独立附件中，保留固定的启动路径。建议附件名只用英文字母、数字、点和短横线。
            </li>
            <li>填写创作方式和依赖，点「前往投稿」粘贴完整 JSON。审核结果会回复到原帖，通过后自动上架。</li>
            <li>
              发布新版本时递增数字版本号，例如
              v1.2.0。保持文件名不变或只替换其中的完整版本号，以便客户端匹配。
            </li>
            <li>新版本需要重新提交审核。已安装的玩家也可先从作者发布页发现新版，确认后直接更新。</li>
          </ol>
          <button className="plain accent" onClick={() => openExternal('https://github.com/new')}>
            打开 GitHub 新建仓库 <ArrowUpRight size={15} />
          </button>
          {!native && s.repo === 'prodthinkpm/OpenGame' && (
            <a className="plain accent" href="./admin/">
              投稿审核后台 <ArrowUpRight size={15} />
            </a>
          )}
        </div>
      )}
    </>
  )
}

export function Sources() {
  const { s, run, toast } = useUI()
  const [url, setURL] = useState(''),
    [loading, busy] = useState(false),
    [error, fail] = useState('')
  return (
    <>
      <div className="pageHead">
        <h1>社区订阅</h1>
      </div>
      <p className="muted">
        订阅不同社区维护的游戏目录。同名游戏会按来源分别管理，移除订阅会保留已经安装的游戏。
      </p>
      <div className="panel">
        <div className="listRow">
          <div>
            <h3>OpenGame 社区</h3>
            <small>
              {s.games.filter((g) => g.source === 'community' && !g.hidden).length} 款 ·{' '}
              {s.repo || '内置目录'}
            </small>
          </div>
          <button className="secondary" onClick={() => go('community')}>
            浏览游戏
          </button>
        </div>
        {s.sources.map((item) => (
          <div className="listRow wrap" key={item.url}>
            <div>
              <h3>{item.name}</h3>
              <small>
                {item.count} 款 · {item.url}
              </small>
            </div>
            <div className="row">
              <button className="secondary" onClick={() => go('source/' + encodeURIComponent(item.url))}>
                浏览游戏
              </button>
              <button className="danger" onClick={() => run('forget', item.url)}>
                取消订阅
              </button>
            </div>
          </div>
        ))}
        {native && (
          <div className="listRow">
            <div>
              <h3>个人导入</h3>
              <small>仅本机可见</small>
            </div>
            <button className="secondary" onClick={() => go('personal')}>
              查看目录
            </button>
          </div>
        )}
      </div>
      <div className="panel">
        <h2>添加目录</h2>
        <p>
          仅订阅你信任的 GitHub Pages 或 GitHub Raw
          目录。目录维护者可以推荐可执行文件，安装前请核对开发者仓库。
        </p>
        {native ? (
          <form
            className="row wrap"
            onSubmit={async (e) => {
              e.preventDefault()
              busy(true)
              fail('')
              try {
                await call('subscribe', url.trim())
                setURL('')
                toast('已添加社区订阅')
              } catch (err) {
                fail(prettyError(err))
              } finally {
                busy(false)
              }
            }}
          >
            <input
              aria-label="目录地址"
              type="url"
              placeholder="https://owner.github.io/repo/catalog.json"
              required
              value={url}
              onChange={(e) => setURL(e.target.value)}
            />
            <button className="primary" disabled={loading}>
              {loading ? '正在读取' : '订阅目录'}
            </button>
          </form>
        ) : (
          <small>在桌面客户端中添加订阅。</small>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </>
  )
}
