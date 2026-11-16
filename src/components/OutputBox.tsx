import { useState } from 'react';
import { Copy, Loader2, Check, Download, AlertTriangle } from 'lucide-react';
import { ResumeSession } from '../types';

interface OutputBoxProps {
  session: ResumeSession;
  isGenerating: boolean;
  warnings?: string[];
}

export const OutputBox = ({ session, isGenerating, warnings = [] }: OutputBoxProps) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(session.tailoredOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([session.tailoredOutput], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${session.title.replace(/[^\w\- ]+/g, '').trim() || 'resume'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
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

      {warnings.length > 0 && !isGenerating && (
        <div className="mt-4 bg-yellow-50 border border-yellow-200 text-yellow-800 text-xs p-3 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <div className="flex flex-col gap-1">
            {warnings.map((w) => <span key={w}>{w}. Review the output before sending it.</span>)}
          </div>
        </div>
      )}

      {session.tailoredOutput && !isGenerating && (
        <div className="flex justify-end gap-2 mt-4">
          <button className="btn-secondary" onClick={handleDownload}>
            <Download className="w-4 h-4" />
            SAVE AS .TXT
          </button>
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
