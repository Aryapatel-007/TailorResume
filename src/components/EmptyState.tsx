import { FileText, Plus } from 'lucide-react';

interface EmptyStateProps {
  onNewSession: () => void;
}

export const EmptyState = ({ onNewSession }: EmptyStateProps) => {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 text-center px-12">
      <div className="w-16 h-16 border-2 border-gray-200 flex items-center justify-center">
        <FileText className="w-8 h-8 text-gray-300" />
      </div>
      <div>
        <h2 className="text-sm uppercase tracking-widest text-gray-800 mb-2">No Resume Selected</h2>
        <p className="text-xs text-gray-400 font-light max-w-sm leading-relaxed">
          Create a new resume session to get started. Each session stores your inputs and 
          the tailored output so you can switch between applications easily.
        </p>
      </div>
      <button className="btn-primary flex items-center gap-2" onClick={onNewSession}>
        <Plus className="w-4 h-4" />
        New Resume Session
      </button>
    </div>
  );
};
