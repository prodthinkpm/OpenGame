const { app, BrowserWindow, ipcMain, shell, session, Menu } = require('electron')
const { join, dirname } = require('node:path')
const { spawn } = require('node:child_process')
const { pathToFileURL } = require('node:url')
const { existsSync, realpathSync } = require('node:fs')

let main, svc
const base = join(__dirname, '../dist')
const home = pathToFileURL(join(base, 'index.html')).href
app.setName('OpenGame')
if (!app.isPackaged && process.env.OPENGAME_TEST_HOME)
  app.setPath('userData', process.env.OPENGAME_TEST_HOME)
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    main?.show()
    main?.focus()
  })
  app
    .whenReady()
    .then(boot)
    .catch((e) => {
      require('electron').dialog.showErrorBox(
        'OpenGame 启动失败',
        '无法载入本机数据。请检查磁盘与目录权限。\n' + e.message,
      )
      app.quit()
    })
}
function restrict(win) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.on('will-attach-webview', (e) => e.preventDefault())
}
function create() {
  main = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 960,
    minHeight: 670,
    show: false,
    backgroundColor: '#101115',
    title: 'OpenGame',
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: join(__dirname, 'preload.cjs'),
    },
  })
  restrict(main)
  main.once('ready-to-show', () => main.show())
  main.on('closed', () => {
    main = null
  })
  main.loadURL(home)
}
function launchStudio(file, title, partition) {
  const win = new BrowserWindow({
    width: 1100,
    height: 700,
    minWidth: 690,
    minHeight: 460,
    backgroundColor: '#111620',
    title,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition,
    },
  })
  restrict(win)
  win.webContents.session.setPermissionRequestHandler((_w, _p, cb) => cb(false))
  win.webContents.session.webRequest.onBeforeRequest((d, cb) =>
    cb({ cancel: !d.url.startsWith(pathToFileURL(dirname(file)).href + '/') }),
  )
  const closed = new Promise((resolve) => win.once('closed', resolve))
  return win
    .loadFile(file)
    .then(() => ({ closed }))
    .catch((e) => {
      win.close()
      throw e
    })
}

function launch(file, item) {
  if (item.source === 'studio') {
    // Chromium expands Windows 8.3 paths before the per-game URL check.
    // Resolve the installed entry first so both sides use the same directory.
    if (process.platform === 'win32') file = realpathSync.native(file)
    return launchStudio(file, item.current.game.title, 'persist:sample-' + item.key)
  }
  let exe = file,
    args = []
  if (/\.jar$/i.test(file)) {
    exe =
      process.platform === 'win32' ? 'javaw.exe' : process.platform === 'darwin' ? '/usr/bin/java' : 'java'
    args = ['-jar', file]
  } else if (process.platform === 'darwin') {
    exe = '/usr/bin/open'
    args = ['-W', file]
  }
  const child = spawn(exe, args, { cwd: dirname(file), stdio: 'ignore', shell: false, windowsHide: false })
  return new Promise((resolve, reject) => {
    child.once('error', (e) =>
      reject(Error(e.code === 'ENOENT' ? '找不到启动程序，请检查依赖与 Java 环境' : e.message)),
    )
    child.once('spawn', () =>
      resolve({
        closed: new Promise((done, fail) =>
          child.once('close', (code) => {
            if (code) fail(Error('游戏退出，代码 ' + code + '。请检查系统权限、架构和运行环境。'))
            else done()
          }),
        ),
      }),
    )
  })
}
function link(input) {
  const url = new URL(input)
  if (
    url.protocol !== 'https:' ||
    url.hostname !== 'github.com' ||
    url.port ||
    url.username ||
    url.password
  )
    throw Error('仅允许打开 GitHub 链接')
  return shell.openExternal(url.href)
}
async function boot() {
  const { Service } = await import('./service.mjs')
  const { apiURL, prettyError } = await import('../shared/protocol.mjs')
  const { fetchJSON } = await import('./transfer.mjs')
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false))
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
  else
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        {
          label: 'OpenGame',
          submenu: [
            { role: 'about', label: '关于 OpenGame' },
            { type: 'separator' },
            { role: 'hide', label: '隐藏 OpenGame' },
            { role: 'quit', label: '退出 OpenGame' },
          ],
        },
        {
          label: '编辑',
          submenu: [
            { role: 'undo', label: '撤销' },
            { role: 'redo', label: '重做' },
            { type: 'separator' },
            { role: 'cut', label: '剪切' },
            { role: 'copy', label: '复制' },
            { role: 'paste', label: '粘贴' },
            { role: 'selectAll', label: '全选' },
          ],
        },
        {
          label: '窗口',
          submenu: [
            { role: 'minimize', label: '最小化' },
            { role: 'togglefullscreen', label: '切换全屏' },
            { role: 'close', label: '关闭窗口' },
          ],
        },
      ]),
    )
  svc = new Service(app.getPath('userData'), base, () => main?.webContents.send('state', svc.state()))
  const lib = svc.library
  const { arcade } = await import('../shared/arcade.mjs')
  const ops = {
    arcade: async (id) => {
      const game = arcade.find((entry) => entry.id === id)
      if (!game) throw Error('未知试玩')
      await launchStudio(
        join(base, 'samples', 'play', game.id, 'index.html'),
        game.title,
        'persist:arcade-' + game.id,
      )
    },
    state: () => svc.state(),
    install: (key, expected) => svc.install(key, expected),
    task: (key, action) => lib.action(key, action),
    play: (key) => {
      lib.play(key, launch).catch((e) => main?.webContents.send('game-error', prettyError(e)))
    },
    uninstall: (key) => lib.uninstall(key),
    rollback: (key) => lib.rollback(key),
    folder: (key) => {
      if (!key)
        return shell.openPath(lib.root).then((error) => {
          if (error) throw Error(error)
        })
      const i = lib.items[key]
      if (!i) throw Error('游戏未安装')
      const folder = join(lib.path(key), i.current.folder)
      if (!existsSync(folder)) throw Error('目录不存在')
      return shell.openPath(folder).then((error) => {
        if (error) throw Error(error)
      })
    },
    subscribe: (url) => svc.subscribe(url),
    forget: (key) => svc.forget(key),
    personal: (game) => svc.personal(game),
    check: () => svc.check(true),
    auto: (enabled) => {
      svc.settings.auto = enabled === true
      svc.save()
    },
    release: (repo, tag) => fetchJSON(apiURL(repo, tag)),
    link,
  }
  ipcMain.handle('opengame', async (e, method, ...args) => {
    if (
      !main ||
      e.sender !== main.webContents ||
      e.senderFrame !== main.webContents.mainFrame ||
      e.senderFrame.url.split('#')[0] !== home ||
      !Object.hasOwn(ops, method)
    )
      throw Error('请求被拒绝')
    try {
      return { data: await ops[method](...args) }
    } catch (err) {
      return { error: prettyError(err) }
    }
  })
  create()
  const check = () => svc.check().catch((e) => main?.webContents.send('game-error', prettyError(e)))
  check()
  setInterval(check, 3600000).unref()
  app.on('activate', () => {
    if (!main) create()
  })
}
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
app.on('before-quit', () => {
  if (svc) for (const ctrl of svc.library.controllers.values()) ctrl.abort('pause')
})
