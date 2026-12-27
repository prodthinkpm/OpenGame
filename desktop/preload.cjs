const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('openGame', {
  invoke: (method, ...args) => ipcRenderer.invoke('opengame', method, ...args),
  onChange: (cb) => {
    const listener = (_event, state) => cb(state)
    ipcRenderer.on('state', listener)
    return () => ipcRenderer.off('state', listener)
  },
  onError: (cb) => ipcRenderer.on('game-error', (_event, message) => cb(message)),
})
