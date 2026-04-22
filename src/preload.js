const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getState: (filters) => ipcRenderer.invoke('app:get-state', filters),
  importJson: () => ipcRenderer.invoke('app:import-json'),
  updateCompany: (payload) => ipcRenderer.invoke('app:update-company', payload),
  deleteCompany: (id) => ipcRenderer.invoke('app:delete-company', id),
  openWebsite: (website) => ipcRenderer.invoke('app:open-website', website),
  exportBackup: () => ipcRenderer.invoke('app:export-backup')
});
