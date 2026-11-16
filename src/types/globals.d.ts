import { GenerationResult, OllamaSettings, OllamaStatus, PipelineProgress, ResumeSession } from './index';

declare global {
  interface Window {
    electronAPI: {
      sessions: {
        getAll: () => Promise<ResumeSession[]>;
        getById: (id: string) => Promise<ResumeSession | null>;
        create: (title: string) => Promise<ResumeSession>;
        updateInputs: (id: string, updates: Partial<ResumeSession>) => Promise<ResumeSession | null>;
        saveOutput: (id: string, output: string, headings: string[]) => Promise<ResumeSession | null>;
        rename: (id: string, newTitle: string) => Promise<ResumeSession | null>;
        delete: (id: string) => Promise<boolean>;
      };
      settings: {
        get: () => Promise<OllamaSettings>;
        set: (settings: Partial<OllamaSettings>) => Promise<OllamaSettings>;
      };
      ai: {
        generate: (sessionId: string, masterResume: string, jobRequirements: string) => Promise<GenerationResult>;
        status: () => Promise<OllamaStatus>;
        onProgress: (callback: (progress: PipelineProgress) => void) => () => void;
      };
    };
  }
}
