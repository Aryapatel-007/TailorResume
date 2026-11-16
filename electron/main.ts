import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import { randomUUID } from 'crypto';
import Store from 'electron-store';
import { checkOllama, DEFAULT_OLLAMA_CONFIG, OllamaConfig } from './ollama';
import { PipelineProgress, runResumePipeline } from './llmChain';

interface ResumeSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  masterResume: string;
  jobRequirements: string;
  tailoredOutput: string;
  isGenerated: boolean;
  detectedHeadings: string[];
}

interface StoreShape {
  sessions: ResumeSession[];
  settings: OllamaConfig;
}

const store = new Store<StoreShape>({
  name: 'resumetailor-data',
  cwd: app.getPath('userData'),
  defaults: {
    sessions: [],
    settings: DEFAULT_OLLAMA_CONFIG,
  },
});

/** Dev mode is opt-in (`electron . --dev`) so a local production build never tries to hit Vite. */
const isDev = process.argv.includes('--dev');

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
      sandbox: true,
    },
    title: 'Resume Tailor',
    backgroundColor: '#ffffff',
  });

  // The renderer never needs to leave the app.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('http://localhost:5173') && !url.startsWith('file://')) {
      event.preventDefault();
    }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ── Sessions ────────────────────────────────────────────────────────────────

const getSessions = (): ResumeSession[] => store.get('sessions', []);
const saveSessions = (sessions: ResumeSession[]) => store.set('sessions', sessions);

function updateSession(id: string, patch: Partial<ResumeSession>): ResumeSession | null {
  const sessions = getSessions();
  const idx = sessions.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  sessions[idx] = { ...sessions[idx], ...patch, id, updatedAt: new Date().toISOString() };
  saveSessions(sessions);
  return sessions[idx];
}

ipcMain.handle('sessions:getAll', () => getSessions());

ipcMain.handle('sessions:getById', (_, id: string) => getSessions().find((s) => s.id === id) || null);

ipcMain.handle('sessions:create', (_, title: string) => {
  const now = new Date().toISOString();
  const session: ResumeSession = {
    id: randomUUID(),
    title: String(title ?? '').trim() || 'Untitled',
    createdAt: now,
    updatedAt: now,
    masterResume: '',
    jobRequirements: '',
    tailoredOutput: '',
    isGenerated: false,
    detectedHeadings: [],
  };
  saveSessions([session, ...getSessions()]);
  return session;
});

ipcMain.handle('sessions:updateInputs', (_, id: string, updates: Partial<ResumeSession>) => {
  // Only the two input fields are writable from the renderer through this channel.
  const patch: Partial<ResumeSession> = {};
  if (typeof updates?.masterResume === 'string') patch.masterResume = updates.masterResume;
  if (typeof updates?.jobRequirements === 'string') patch.jobRequirements = updates.jobRequirements;
  return updateSession(id, patch);
});

ipcMain.handle('sessions:saveOutput', (_, id: string, output: string, headings: string[]) =>
  updateSession(id, { tailoredOutput: output, detectedHeadings: headings, isGenerated: true }),
);

ipcMain.handle('sessions:rename', (_, id: string, newTitle: string) =>
  updateSession(id, { title: String(newTitle ?? '').trim() || 'Untitled' }),
);

ipcMain.handle('sessions:delete', async (_, id: string) => {
  const session = getSessions().find((s) => s.id === id);
  if (!session || !mainWindow) return false;

  const confirmed = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    buttons: ['Cancel', 'Delete'],
    defaultId: 0,
    cancelId: 0,
    title: 'Delete Session',
    message: `Delete "${session.title}"?`,
    detail: 'This will permanently delete this session and its generated output.',
  });
  if (confirmed.response !== 1) return false;

  saveSessions(getSessions().filter((s) => s.id !== id));
  return true;
});

// ── Settings ────────────────────────────────────────────────────────────────

ipcMain.handle('settings:get', () => store.get('settings', DEFAULT_OLLAMA_CONFIG));

ipcMain.handle('settings:set', (_, next: Partial<OllamaConfig>) => {
  const current = store.get('settings', DEFAULT_OLLAMA_CONFIG);
  const settings: OllamaConfig = {
    baseUrl: String(next?.baseUrl ?? current.baseUrl).trim() || DEFAULT_OLLAMA_CONFIG.baseUrl,
    model: String(next?.model ?? current.model).trim() || DEFAULT_OLLAMA_CONFIG.model,
  };
  store.set('settings', settings);
  return settings;
});

ipcMain.handle('ai:status', () => checkOllama(store.get('settings', DEFAULT_OLLAMA_CONFIG)));

// ── Generation ──────────────────────────────────────────────────────────────

let generating = false;

ipcMain.handle('ai:generate', async (event, _sessionId: string, masterResume: string, jobRequirements: string) => {
  if (generating) {
    return { finalResume: '', detectedHeadings: [], warnings: [], error: 'A resume is already being generated.' };
  }
  generating = true;
  try {
    return await runResumePipeline(masterResume, jobRequirements, {
      ollama: store.get('settings', DEFAULT_OLLAMA_CONFIG),
      onProgress: (progress: PipelineProgress) => {
        if (!event.sender.isDestroyed()) event.sender.send('ai:progress', progress);
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { finalResume: '', detectedHeadings: [], warnings: [], error: message };
  } finally {
    generating = false;
  }
});
