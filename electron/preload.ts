import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  sessions: {
    getAll: () => ipcRenderer.invoke('sessions:getAll'),
    getById: (id: string) => ipcRenderer.invoke('sessions:getById', id),
    create: (title: string) => ipcRenderer.invoke('sessions:create', title),
    updateInputs: (id: string, updates: any) => ipcRenderer.invoke('sessions:updateInputs', id, updates),
    saveOutput: (id: string, output: string, headings: string[]) => 
      ipcRenderer.invoke('sessions:saveOutput', id, output, headings),
    rename: (id: string, newTitle: string) => ipcRenderer.invoke('sessions:rename', id, newTitle),
    delete: (id: string) => ipcRenderer.invoke('sessions:delete', id),
  },
  ai: {
    generate: (sessionId: string, masterResume: string, jobRequirements: string) =>
      ipcRenderer.invoke('ai:generate', sessionId, masterResume, jobRequirements),
  }
});
