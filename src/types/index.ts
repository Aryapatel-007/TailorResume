export interface ResumeSession {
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

export interface OllamaSettings {
  baseUrl: string;
  model: string;
}

export interface OllamaStatus {
  running: boolean;
  modelInstalled: boolean;
  models: string[];
}

export interface PipelineProgress {
  step: number;
  totalSteps: number;
  label: string;
  detail?: string;
}

export interface GenerationResult {
  finalResume: string;
  detectedHeadings: string[];
  warnings: string[];
  error: string | null;
}

export interface SidebarItem {
  id: string;
  title: string;
  createdAt: string;
  isGenerated: boolean;
}
