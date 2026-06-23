import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import Store from 'electron-store';

const store = new Store({
  name: 'resumetailor-data',
  cwd: app.getPath('userData'),
  schema: {
    sessions: {
      type: 'array',
      default: []
    }
  }
});

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false
    },
    titleBarStyle: 'default',
    title: 'Resume Tailor',
    backgroundColor: '#ffffff',
  });

  // Security
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('http://localhost') && !url.startsWith('file://')) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers
ipcMain.handle('sessions:getAll', () => {
  return store.get('sessions', []);
});

ipcMain.handle('sessions:getById', (_, id: string) => {
  const sessions: any = store.get('sessions', []);
  return sessions.find((s: any) => s.id === id) || null;
});

ipcMain.handle('sessions:create', (_, title: string) => {
  const sessions: any = store.get('sessions', []);
  const newSession = {
    id: require('crypto').randomUUID(),
    title: title.trim() || 'Untitled',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    masterResume: '',
    jobRequirements: '',
    tailoredOutput: '',
    isGenerated: false,
    detectedHeadings: []
  };
  store.set('sessions', [newSession, ...sessions]);
  return newSession;
});

ipcMain.handle('sessions:updateInputs', (_, id: string, updates: any) => {
  const sessions: any = store.get('sessions', []);
  const idx = sessions.findIndex((s: any) => s.id === id);
  if (idx === -1) return null;
  sessions[idx] = {
    ...sessions[idx],
    ...updates,
    updatedAt: new Date().toISOString()
  };
  store.set('sessions', sessions);
  return sessions[idx];
});

ipcMain.handle('sessions:saveOutput', (_, id: string, output: string, headings: string[]) => {
  const sessions: any = store.get('sessions', []);
  const idx = sessions.findIndex((s: any) => s.id === id);
  if (idx === -1) return null;
  sessions[idx] = {
    ...sessions[idx],
    tailoredOutput: output,
    detectedHeadings: headings,
    isGenerated: true,
    updatedAt: new Date().toISOString()
  };
  store.set('sessions', sessions);
  return sessions[idx];
});

ipcMain.handle('sessions:rename', (_, id: string, newTitle: string) => {
  const sessions: any = store.get('sessions', []);
  const idx = sessions.findIndex((s: any) => s.id === id);
  if (idx === -1) return null;
  sessions[idx].title = newTitle.trim() || 'Untitled';
  sessions[idx].updatedAt = new Date().toISOString();
  store.set('sessions', sessions);
  return sessions[idx];
});

ipcMain.handle('sessions:delete', async (_, id: string) => {
  const sessions: any = store.get('sessions', []);
  const session = sessions.find((s: any) => s.id === id);
  if (!session) return false;

  if (mainWindow) {
    const confirmed = await dialog.showMessageBox(mainWindow, {
      type: 'question',
      buttons: ['Cancel', 'Delete'],
      defaultId: 0,
      title: 'Delete Session',
      message: `Delete "${session.title}"?`,
      detail: 'This will permanently delete this session and its generated output.'
    });
    
    if (confirmed.response === 1) {
      const filtered = sessions.filter((s: any) => s.id !== id);
      store.set('sessions', filtered);
      return true;
    }
  }
  return false;
});

ipcMain.handle('ai:generate', async (_, sessionId: string, masterResume: string, jobRequirements: string) => {
  try {
    const { runResumePipeline } = require('./llmChain');
    const result = await runResumePipeline(masterResume, jobRequirements);
    return result;
  } catch (error: any) {
    return { finalResume: '', detectedHeadings: [], error: error.message };
  }
});
