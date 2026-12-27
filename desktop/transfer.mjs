import { createReadStream, createWriteStream } from 'node:fs'
import { stat, lstat, mkdir, rm, statfs, chmod, copyFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createHash } from 'node:crypto'
import { crc32 } from 'node:zlib'
import yauzl from 'yauzl'
import { safePath, releaseURL } from '../shared/protocol.mjs'

const githubHosts = new Set([
  'github.com',
  'release-assets.githubusercontent.com',
  'objects.githubusercontent.com',
  'github-releases.githubusercontent.com',
])
export async function fetchJSON(url, request = fetch) {
  const res = await request(url, {
    redirect: 'error',
    headers: { accept: 'application/json', 'User-Agent': 'OpenGame/0.1' },
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok)
    throw Error(
      '读取失败 HTTP ' +
        res.status +
        ([403, 429].includes(res.status) ? '，GitHub 访问受限，请稍后再试' : ''),
    )
  let n = 0,
    chunks = []
  for await (const chunk of res.body) {
    n += chunk.length
    if (n > 6 * 1024 ** 2) throw Error('目录或版本数据超过 6 MiB')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
export async function releaseResponse(url, offset, signal, request = fetch) {
  const headers = { 'User-Agent': 'OpenGame/0.1', 'Accept-Encoding': 'identity' }
  if (offset) headers.Range = 'bytes=' + offset + '-'
  for (let i = 0; i < 6; i++) {
    const target = new URL(url)
    if (
      !githubHosts.has(target.hostname) ||
      target.protocol !== 'https:' ||
      target.port ||
      target.username ||
      target.password
    )
      throw Error('拒绝跳转到 GitHub 以外的地址')
    const res = await request(target, { headers, redirect: 'manual', signal })
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      await res.body?.cancel()
      if (!res.headers.get('location')) throw Error('下载地址无效')
      url = new URL(res.headers.get('location'), target).href
      continue
    }
    if (![200, 206].includes(res.status)) {
      await res.body?.cancel()
      throw Error('下载失败 HTTP ' + res.status)
    }
    return res
  }
  throw Error('下载重定向次数过多')
}
async function requireSpace(dir, n) {
  const space = await statfs(dir)
  if (space.bavail * space.bsize < n + 16 * 1024 ** 2) throw Error('磁盘可用空间不足')
}
export async function hashFile(file, signal) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file, { signal })) hash.update(chunk)
  return hash.digest('hex')
}
export async function download({ game, asset, local, part, signal, report, request }) {
  const existing = await lstat(part).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (existing && !existing.isFile()) throw Error('无效的临时文件')
  let offset = existing?.size || 0
  if (offset > asset.size || local) {
    await rm(part, { force: true })
    offset = 0
  }
  await requireSpace(dirname(part), asset.size - offset)
  if (offset < asset.size) {
    report('downloading', offset)
    const timer = new AbortController()
    let wait
    const reset = () => {
      clearTimeout(wait)
      wait = setTimeout(() => timer.abort(), 45000)
    }
    reset()
    try {
      const combined = AbortSignal.any([signal, timer.signal])
      let input
      if (local) input = createReadStream(local)
      else {
        const res = await releaseResponse(releaseURL(game, asset), offset, combined, request)
        if (res.status === 200) offset = 0
        else if (res.headers.get('content-range') !== `bytes ${offset}-${asset.size - 1}/${asset.size}`) {
          await res.body.cancel()
          throw Error('断点位置不一致，请取消后重试')
        }
        const size = res.headers.get('content-length')
        if (size !== null && Number(size) !== asset.size - offset) {
          await res.body.cancel()
          throw Error('附件大小与清单不一致')
        }
        input = res.body
      }
      let n = offset
      const meter = new Transform({
        transform(chunk, _, done) {
          reset()
          n += chunk.length
          if (n > asset.size) return done(Error('附件超过清单大小'))
          report('downloading', n)
          done(null, chunk)
        },
      })
      await pipeline(input, meter, createWriteStream(part, { flags: offset ? 'a' : 'w', mode: 0o600 }), {
        signal: combined,
      })
      if (n !== asset.size) throw Error('下载中断，可以继续下载')
    } catch (e) {
      if (timer.signal.aborted) throw Error('下载超时，可继续下载')
      throw e
    } finally {
      clearTimeout(wait)
    }
  }
  report('verifying', asset.size)
  if ((await hashFile(part, signal)) !== asset.sha256) {
    await rm(part, { force: true })
    throw Error('SHA-256 不一致，已删除安装包')
  }
}

export async function extractZip(file, dir, signal, limit = 12 * 1024 ** 3) {
  const zip = await yauzl.openPromise(file, { strictFileNames: true })
  let total = 0
  const paths = new Set(),
    space = await statfs(dir)
  try {
    if (zip.entryCount > 60000) throw Error('压缩包文件过多')
    for await (const item of zip.eachEntry()) {
      signal.throwIfAborted()
      const folder = item.fileName.endsWith('/'),
        name = item.fileName.replace(/\/$/, '')
      const key = name.normalize('NFC').toLowerCase()
      const mode = item.externalFileAttributes >>> 16,
        type = mode & 0o170000
      if (
        !safePath(name) ||
        paths.has(key) ||
        item.isEncrypted() ||
        (type && type !== (folder ? 0o040000 : 0o100000))
      )
        throw Error('压缩包包含不安全的路径、链接或文件类型')
      paths.add(key)
      total += item.uncompressedSize
      if (total > limit || total > space.bsize * space.bavail - 16 * 1024 ** 2)
        throw Error('解压大小超出限制或可用空间不足')
      const dest = join(dir, name)
      await mkdir(folder ? dest : dirname(dest), { recursive: true })
      if (folder) continue
      let crc = 0
      const meter = new Transform({
        transform(chunk, _, done) {
          crc = crc32(chunk, crc)
          done(null, chunk)
        },
      })
      await pipeline(
        await zip.openReadStreamPromise(item),
        meter,
        createWriteStream(dest, { flags: 'wx', mode: mode & 0o111 ? 0o755 : 0o644 }),
        { signal },
      )
      if (crc !== item.crc32) throw Error('解压校验失败')
    }
  } finally {
    zip.close()
  }
}
export async function checkEntry(dir, asset) {
  let file = dir
  if (!safePath(asset.entry)) throw Error('启动入口无效')
  for (const segment of asset.entry.split('/')) {
    file = join(file, segment)
    if ((await lstat(file)).isSymbolicLink()) throw Error('不允许符号链接启动入口')
  }
  const bundle = asset.platform === 'macos' && asset.entry.endsWith('.app')
  if (bundle) {
    if (
      !(await stat(file)).isDirectory() ||
      !(await stat(join(file, 'Contents', 'Info.plist'))).isFile() ||
      !(await stat(join(file, 'Contents', 'MacOS'))).isDirectory()
    )
      throw Error('未找到完整的 macOS 应用')
  } else if (!(await stat(file)).isFile()) throw Error('找不到启动文件')
  return file
}
export async function unpack(part, stage, asset, signal) {
  if (/\.zip$/i.test(asset.name)) await extractZip(part, stage, signal)
  else {
    await requireSpace(stage, asset.size)
    await copyFile(part, join(stage, asset.name))
  }
  const entry = await checkEntry(stage, asset)
  if (asset.platform === 'linux') await chmod(entry, 0o755)
  // Preserve the operating system's downloaded-file warning on native entries.
  if (
    asset.entry !== 'index.html' &&
    process.platform === 'darwin' &&
    ['macos', 'any'].includes(asset.platform)
  ) {
    await promisify(execFile)('/usr/bin/xattr', [
      '-w',
      'com.apple.quarantine',
      '0083;' + Math.floor(Date.now() / 1000).toString(16) + ';OpenGame;',
      entry,
    ])
  }
  if (
    asset.entry !== 'index.html' &&
    process.platform === 'win32' &&
    ['windows', 'any'].includes(asset.platform)
  ) {
    await writeFile(entry + ':Zone.Identifier', '[ZoneTransfer]\r\nZoneId=3\r\n')
  }
}
