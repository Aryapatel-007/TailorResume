import { useEffect, useState, useMemo } from 'react';
import { ResumeSession } from '../types';
import { Sparkles, Loader2, AlertCircle } from 'lucide-react';

// A simple debounce implementation
function debounce<F extends (...args: any[]) => any>(func: F, waitFor: number) {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<F>): Promise<ReturnType<F>> => {
    return new Promise(resolve => {
      if (timeout) {
        clearTimeout(timeout);
      }
      timeout = setTimeout(() => resolve(func(...args)), waitFor);
    });
  };
}

interface InputPanelProps {
  session: ResumeSession;
  isGenerating: boolean;
  onInputChange: (updates: Partial<ResumeSession>) => void;
  onGenerate: () => void;
  error?: string | null;
}

export const InputPanel = ({ session, isGenerating, onInputChange, onGenerate, error }: InputPanelProps) => {
  const [masterResume, setMasterResume] = useState(session.masterResume);
  const [jobRequirements, setJobRequirements] = useState(session.jobRequirements);

  // Sync state if session changes from outside (e.g. user clicked different session in sidebar)
  useEffect(() => {
    setMasterResume(session.masterResume);
    setJobRequirements(session.jobRequirements);
  }, [session.id, session.masterResume, session.jobRequirements]);

  const debouncedSave = useMemo(() =>
    debounce(async (updates: Partial<ResumeSession>) => {
      onInputChange(updates);
    }, 300), 
  [onInputChange]);

  const handleMasterResumeChange = (val: string) => {
    setMasterResume(val);
    debouncedSave({ masterResume: val });
  };

  const handleJobRequirementsChange = (val: string) => {
    setJobRequirements(val);
    debouncedSave({ jobRequirements: val });
  };

  const isGenerateDisabled = !masterResume.trim() || !jobRequirements.trim() || isGenerating;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-6">
        <div>
          <label className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">
            Your Master Resume (Paste everything — unfiltered)
          </label>
          <textarea
            className="input-field h-64"
            placeholder="Paste your complete resume here. Include all skills, all experience, all projects — nothing filtered out. This is your master document."
            value={masterResume}
            onChange={(e) => handleMasterResumeChange(e.target.value)}
          />
        </div>
        <div>
          <label className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">
            Company Requirements (Paste job description or requirements)
          </label>
          <textarea
            className="input-field h-64"
            placeholder="Paste the job description, requirements list, or any company-specific criteria here."
            value={jobRequirements}
            onChange={(e) => handleJobRequirementsChange(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col items-center">
        <button 
          className="btn-primary w-64"
          disabled={isGenerateDisabled}
          onClick={onGenerate}
          title={(!masterResume.trim() || !jobRequirements.trim()) ? "Paste both inputs first" : ""}
        >
          {isGenerating ? (
            <>
              <Loader2 className="animate-spin w-4 h-4 mr-2" />
              TAILORING RESUME...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 mr-2" />
              GENERATE RESUME
            </>
          )}
        </button>
        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-700 text-xs p-3 flex items-center gap-2 max-w-lg text-left">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error.includes('fetch') || error.includes('Ollama') ? "Ollama is not running. Please start Ollama with 'ollama run llama3.1' and try again." : `Generation failed: ${error}`}</span>
          </div>
        )}
      </div>
    </div>
  );
};
