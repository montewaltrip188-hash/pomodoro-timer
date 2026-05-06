const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  minimize: () => ipcRenderer.send('window-minimize'),
  close: () => ipcRenderer.send('window-close'),
  focusWindow: () => ipcRenderer.send('window-focus'),
  notify: (title, body) => {
    new Notification(title, { body });
  }
});
