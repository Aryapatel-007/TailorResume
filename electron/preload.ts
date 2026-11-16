import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  sessions: {
    getAll: () => ipcRenderer.invoke('sessions:getAll'),
    getById: (id: string) => ipcRenderer.invoke('sessions:getById', id),
    create: (title: string) => ipcRenderer.invoke('sessions:create', title),
    updateInputs: (id: string, updates: unknown) => ipcRenderer.invoke('sessions:updateInputs', id, updates),
    saveOutput: (id: string, output: string, headings: string[]) =>
      ipcRenderer.invoke('sessions:saveOutput', id, output, headings),
    rename: (id: string, newTitle: string) => ipcRenderer.invoke('sessions:rename', id, newTitle),
    delete: (id: string) => ipcRenderer.invoke('sessions:delete', id),
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (settings: unknown) => ipcRenderer.invoke('settings:set', settings),
  },
  ai: {
    generate: (sessionId: string, masterResume: string, jobRequirements: string) =>
      ipcRenderer.invoke('ai:generate', sessionId, masterResume, jobRequirements),
    status: () => ipcRenderer.invoke('ai:status'),
    onProgress: (callback: (progress: unknown) => void) => {
      const listener = (_event: IpcRendererEvent, progress: unknown) => callback(progress);
      ipcRenderer.on('ai:progress', listener);
      return () => {
        ipcRenderer.removeListener('ai:progress', listener);
      };
    },
  },
});
