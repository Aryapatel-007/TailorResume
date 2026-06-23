import { useState } from 'react';
import { Copy, Loader2, Check } from 'lucide-react';
import { ResumeSession } from '../types';

interface OutputBoxProps {
  session: ResumeSession;
  isGenerating: boolean;
}

export const OutputBox = ({ session, isGenerating }: OutputBoxProps) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(session.tailoredOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'c' || e.key === 'A' || e.key === 'C')) {
      return; // Allow select all and copy
    }
    e.preventDefault();
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs uppercase tracking-widest text-gray-500">TAILORED RESUME</h3>
        <span className="text-xs text-gray-400 font-mono">
          {isGenerating ? 'GENERATING...' : session.isGenerated ? 'READY' : ''}
        </span>
      </div>
      <hr className="border-gray-200 mb-4" />

      {isGenerating && !session.tailoredOutput ? (
        <div className="flex items-center justify-center h-64 border border-dashed border-gray-300 bg-gray-50">
          <div className="flex flex-col items-center gap-3 text-gray-400">
            <Loader2 className="w-8 h-8 animate-spin" />
            <p className="text-xs uppercase tracking-widest">Tailoring your resume...</p>
            <p className="text-xs text-gray-400">This may take 30–60 seconds</p>
          </div>
        </div>
      ) : (
        <textarea
          className="output-field"
          style={{ height: '400px', minHeight: '300px' }}
          readOnly
          value={session.tailoredOutput}
          onKeyDown={handleKeyDown}
        />
      )}

      {session.tailoredOutput && !isGenerating && (
        <div className="flex justify-end mt-4">
          <button className="btn-secondary" onClick={handleCopy}>
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                COPIED ✓
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                COPY TO CLIPBOARD ⧉
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
