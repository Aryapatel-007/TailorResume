import { GenerationResult, OllamaSettings, OllamaStatus, PipelineProgress, ResumeSession } from '../types';

export const SessionService = {
  getAll: (): Promise<ResumeSession[]> => window.electronAPI.sessions.getAll(),
  getById: (id: string): Promise<ResumeSession | null> => window.electronAPI.sessions.getById(id),
  create: (title: string): Promise<ResumeSession> => window.electronAPI.sessions.create(title),
  updateInputs: (id: string, updates: Partial<ResumeSession>): Promise<ResumeSession | null> =>
    window.electronAPI.sessions.updateInputs(id, updates),
  saveOutput: (id: string, output: string, headings: string[]): Promise<ResumeSession | null> =>
    window.electronAPI.sessions.saveOutput(id, output, headings),
  rename: (id: string, newTitle: string): Promise<ResumeSession | null> =>
    window.electronAPI.sessions.rename(id, newTitle),
  delete: (id: string): Promise<boolean> => window.electronAPI.sessions.delete(id),
};

export const SettingsService = {
  get: (): Promise<OllamaSettings> => window.electronAPI.settings.get(),
  set: (settings: Partial<OllamaSettings>): Promise<OllamaSettings> => window.electronAPI.settings.set(settings),
};

export const AIService = {
  generate: (sessionId: string, masterResume: string, jobRequirements: string): Promise<GenerationResult> =>
    window.electronAPI.ai.generate(sessionId, masterResume, jobRequirements),
  status: (): Promise<OllamaStatus> => window.electronAPI.ai.status(),
  onProgress: (callback: (progress: PipelineProgress) => void): (() => void) =>
    window.electronAPI.ai.onProgress(callback),
};
