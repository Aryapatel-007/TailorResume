import { useState } from 'react';

interface NewSessionModalProps {
  onClose: () => void;
  onCreate: (title: string) => void;
}

export const NewSessionModal = ({ onClose, onCreate }: NewSessionModalProps) => {
  const [title, setTitle] = useState('');
  const [error, setError] = useState(false);

  const handleCreate = () => {
    if (!title.trim()) {
      setError(true);
      return;
    }
    onCreate(title);
  };

  return (
    <div 
      className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <div 
        className="bg-white border border-gray-200 p-8 w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="uppercase tracking-widest text-sm mb-2">NEW RESUME SESSION</h2>
        <p className="text-xs text-gray-500 mb-4 font-light">
          Enter a short label for this session. Example: 'Google – SWE L4' or 'Amazon – Backend Engineer'
        </p>
        
        <input
          autoFocus
          className="input-field mb-1"
          placeholder="e.g. Google – Software Engineer"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(false);
          }}
          onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
        />
        {error && <p className="text-red-500 text-xs mt-1 mb-4">Please enter a label</p>}
        {!error && <div className="mb-4"></div>}

        <div className="flex items-center justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>CANCEL</button>
          <button className="btn-primary" onClick={handleCreate}>CREATE</button>
        </div>
      </div>
    </div>
  );
};
