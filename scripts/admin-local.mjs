import { spawn, execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { randomBytes } from 'node:crypto'
import { requireOwner } from '../shared/owner.mjs'
import { apiVersion, requestFor } from '../shared/admin-api.mjs'

function github(task) {
  const { path, body, raw } = requestFor(task)
  const args = ['api', '--hostname', 'github.com', path, '-H', 'X-GitHub-Api-Version: ' + apiVersion]
  if (raw) args.push('-H', 'Accept: application/vnd.github.raw+json')
  if (body) args.push('--method', 'POST', '--input', '-')
  return new Promise((resolve, reject) => {
    const child = execFile('gh', args, { timeout: 25000, maxBuffer: 16 * 1024 ** 2 }, (error, out) => {
      if (error) return reject(Error('GitHub 请求失败，请检查 gh 登录状态、网络与仓库权限'))
      try {
        resolve(JSON.parse(out))
      } catch {
        reject(Error('无法读取 GitHub 返回数据'))
      }
    })
    child.stdin.on('error', () => {})
    child.stdin.end(body ? JSON.stringify(body) : '')
  })
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const key = randomBytes(32).toString('hex')
let origin, expiry
function touch() {
  clearTimeout(expiry)
  expiry = setTimeout(() => server.close(), 30 * 60 * 1000)
}
const server = createServer(async (req, res) => {
  const deny = () => {
    res.writeHead(403)
    res.end()
  }
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  if ('http://' + req.headers.host !== origin || (req.headers.origin && req.headers.origin !== origin))
    return deny()
  try {
    if (req.method === 'POST' && req.url === '/admin/api') {
      if (
        req.headers.origin !== origin ||
        req.headers['x-opengame'] !== key ||
        req.headers['content-type'] !== 'application/json'
      )
        return deny()
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 8192) return deny()
      }
      const request = JSON.parse(body)
      if (request.task === 'logout') {
        res.end('{}')
        clearTimeout(expiry)
        server.close()
        return
      }
      if (request.task === 'dispatch') requireOwner(await github({ task: 'me' }))
      const value = await github(request)
      if (request.task === 'me') requireOwner(value)
      touch()
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(request.task === 'me' ? { id: value.id, login: value.login } : value))
      return
    }
    if (
      req.method !== 'GET' ||
      !/^\/(?:admin\/|mark\.svg|art\/[a-z0-9-]+\.webp|assets\/[\w.-]+\.(?:woff2|css|js))$/.test(req.url)
    )
      return deny()
    const file = req.url === '/admin/' ? '/admin/index.html' : req.url
    res.setHeader('Content-Type', types[extname(file)])
    res.end(await readFile('dist' + file))
  } catch {
    deny()
  }
})
try {
  requireOwner(await github({ task: 'me' }))
  server.listen(0, '127.0.0.1', () => {
    origin = 'http://127.0.0.1:' + server.address().port
    touch()
    const address = origin + '/admin/#launch=' + key
    console.log('已核验 GitHub 所有者，正在打开仅本机可访问的后台。退出或闲置 30 分钟后自动关闭。')
    if (process.platform === 'darwin' && !process.argv.includes('--no-open')) {
      spawn('open', [address], { stdio: 'ignore' })
    } else console.log(address)
  })
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
