import { useState } from 'react';
import { Clock, Edit2, Trash2 } from 'lucide-react';
import { ResumeSession } from '../types';

interface SidebarProps {
  isOpen: boolean;
  sessions: ResumeSession[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
}

export const Sidebar = ({
  isOpen,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onRenameSession
}: SidebarProps) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const startRename = (id: string, title: string) => {
    setEditingId(id);
    setEditingTitle(title);
  };

  const handleSaveRename = (id: string) => {
    if (editingId === id) {
      onRenameSession(id, editingTitle);
      setEditingId(null);
    }
  };

  const handleDelete = (id: string) => {
    onDeleteSession(id);
  };

  return (
    <div 
      className={`bg-gray-50 border-r border-gray-200 flex flex-col transition-all duration-300 ease-in-out ${isOpen ? 'w-64' : 'w-0 overflow-hidden'}`}
    >
      <div className="h-14 border-b border-gray-200 flex items-center px-4 shrink-0 gap-2 overflow-hidden whitespace-nowrap text-xs uppercase tracking-widest text-gray-500">
        <Clock className="w-4 h-4" />
        <span>RESUME SESSIONS</span>
      </div>
      
      <div className="p-4 shrink-0 overflow-hidden whitespace-nowrap">
        <button className="btn-secondary w-full justify-center" onClick={onNewSession}>
          + NEW RESUME SESSION
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {sessions.length === 0 ? (
          <div className="text-center mt-10 text-xs text-gray-400">
            No sessions yet. Create one.
          </div>
        ) : (
          sessions.map((session) => {
            const isEditing = editingId === session.id;
            
            return (
              <div
                key={session.id}
                onClick={() => onSelectSession(session.id)}
                className={`
                  relative group flex items-start justify-between px-4 py-3 cursor-pointer
                  border-b border-gray-100 transition-colors duration-150
                  ${activeSessionId === session.id ? 'bg-gray-200' : 'hover:bg-gray-100'}
                `}
              >
                <div className="flex flex-col gap-0.5 flex-1 min-w-0 pr-8">
                  {isEditing ? (
                    <input
                      autoFocus
                      value={editingTitle}
                      onChange={e => setEditingTitle(e.target.value)}
                      onBlur={() => handleSaveRename(session.id)}
                      onKeyDown={e => e.key === 'Enter' && handleSaveRename(session.id)}
                      onClick={e => e.stopPropagation()}
                      className="text-sm border-b border-black bg-transparent focus:outline-none w-full"
                    />
                  ) : (
                    <span className="text-sm text-gray-800 truncate leading-snug">
                      {session.title}
                    </span>
                  )}
                  <span className="text-[10px] text-gray-400 font-mono">
                    {new Date(session.createdAt).toLocaleDateString('en-US', {
                      month: 'short', day: 'numeric', year: 'numeric'
                    })}
                    {session.isGenerated && (
                      <span className="ml-2 text-green-600">● Generated</span>
                    )}
                  </span>
                </div>

                <div className="absolute right-2 top-2.5 hidden group-hover:flex items-center gap-0.5">
                  <button
                    onClick={e => { e.stopPropagation(); startRename(session.id, session.title); }}
                    className="p-1.5 text-gray-400 hover:text-black rounded transition-colors"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); handleDelete(session.id); }}
                    className="p-1.5 text-gray-400 hover:text-red-600 rounded transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
