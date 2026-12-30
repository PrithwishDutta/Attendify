const { app, BrowserWindow, session, shell } = require('electron')
const http = require('http')
const fs = require('fs')
const path = require('path')

// A fixed port keeps the same web origin, so the login is remembered between launches.
const PORT = 47613
const ORIGIN = `http://localhost:${PORT}`
const DIST = path.join(__dirname, '..', 'dist')
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
}

function serve() {
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, ORIGIN).pathname
    let file = path.join(DIST, path.normalize(name))
    if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(DIST, 'index.html')
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  })
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(PORT, 'localhost', resolve)
  })
}

function createWindow() {
  const win = new BrowserWindow({ width: 1100, height: 780, minWidth: 420, autoHideMenuBar: true })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(ORIGIN + '/')) event.preventDefault()
  })
  win.loadURL(ORIGIN + '/')
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })
  app.whenReady().then(async () => {
    // Only our own pages may use the camera; nothing else gets any permission.
    const allowed = (permission, url) => permission === 'media' && String(url).startsWith(ORIGIN)
    session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) =>
      callback(allowed(permission, details.requestingUrl)))
    session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => allowed(permission, origin))
    try {
      await serve()
    } catch (error) {
      require('electron').dialog.showErrorBox('Attendify could not start', `Port ${PORT} is in use.\n${error.message}`)
      app.quit()
      return
    }
    createWindow()
    app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow())
  })
  app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit())
}
