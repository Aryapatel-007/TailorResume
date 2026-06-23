import { ResumeSession } from '../types';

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

export const AIService = {
  generate: (sessionId: string, masterResume: string, jobRequirements: string) =>
    window.electronAPI.ai.generate(sessionId, masterResume, jobRequirements),
};
