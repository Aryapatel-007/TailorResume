import { Menu } from 'lucide-react';

interface TopBarProps {
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  sessionTitle: string | null;
}

export const TopBar = ({ isSidebarOpen, onToggleSidebar, sessionTitle }: TopBarProps) => {
  return (
    <div className="h-16 border-b border-gray-200 bg-white sticky top-0 z-10 flex items-center justify-between px-4">
      <div className="flex items-center gap-4">
        <button 
          onClick={onToggleSidebar}
          className="p-2 text-gray-500 hover:text-black transition-colors rounded"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="uppercase tracking-widest text-sm font-medium">
          RESUME TAILOR
        </div>
      </div>
      <div className="text-xs text-gray-400 truncate max-w-xs pr-4">
        {sessionTitle || ''}
      </div>
    </div>
  );
};
