const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('drivetrainElectron', {
  loadSettings: () => ipcRenderer.invoke('drivetrain:load-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('drivetrain:save-settings', settings),
});
