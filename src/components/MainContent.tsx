import { PipelineProgress, ResumeSession } from '../types';
import { InputPanel } from './InputPanel';
import { OutputBox } from './OutputBox';

interface MainContentProps {
  session: ResumeSession;
  isGenerating: boolean;
  onInputChange: (updates: Partial<ResumeSession>) => void;
  onGenerate: () => void;
  error?: string | null;
  warnings?: string[];
  progress?: PipelineProgress | null;
}

export const MainContent = ({ session, isGenerating, onInputChange, onGenerate, error, warnings, progress }: MainContentProps) => {
  return (
    <div className="flex-1 overflow-y-auto px-8 py-6 flex flex-col gap-8">
      {/* Section 1: Input Area */}
      <section>
        <div className="mb-4">
          <h2 className="text-xs uppercase tracking-widest text-gray-800">Input</h2>
          <p className="text-xs text-gray-400 mt-1 font-light">
            Paste your master resume and the job requirements. Both fields are required.
          </p>
        </div>
        <InputPanel
          session={session}
          isGenerating={isGenerating}
          onInputChange={onInputChange}
          onGenerate={onGenerate}
          error={error}
          progress={progress}
        />
      </section>

      {/* Section 2: Output Area (only shown if output exists OR is generating) */}
      {(session.isGenerated || isGenerating) && (
        <section>
          <div className="mb-4">
            <h2 className="text-xs uppercase tracking-widest text-gray-800">Output</h2>
            <p className="text-xs text-gray-400 mt-1 font-light">
              AI-tailored resume. Select and copy, or use the button below.
            </p>
          </div>
          <OutputBox
            session={session}
            isGenerating={isGenerating}
            warnings={warnings}
          />
        </section>
      )}
    </div>
  );
};
