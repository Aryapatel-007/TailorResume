import { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { EmptyState } from './components/EmptyState';
import { MainContent } from './components/MainContent';
import { NewSessionModal } from './components/NewSessionModal';
import { SettingsModal } from './components/SettingsModal';
import { PipelineProgress, ResumeSession } from './types';
import { SessionService, AIService } from './lib/ipcBridge';

export const App = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sessions, setSessions] = useState<ResumeSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [progress, setProgress] = useState<PipelineProgress | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    loadSessions();
    return AIService.onProgress(setProgress);
  }, []);

  const loadSessions = async () => {
    const all = await SessionService.getAll();
    setSessions(all);
  };

  const handleSelectSession = (id: string) => {
    if (isGenerating) {
      alert("Please wait for generation to complete");
      return;
    }
    setActiveSessionId(id);
    setGenerationError(null);
    setWarnings([]);
  };

  const handleNewSession = async (title: string) => {
    const newSession = await SessionService.create(title);
    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    setIsNewModalOpen(false);
    setGenerationError(null);
  };

  const handleDeleteSession = async (id: string) => {
    const success = await SessionService.delete(id);
    if (success) {
      setSessions(prev => prev.filter(s => s.id !== id));
      if (activeSessionId === id) {
        setActiveSessionId(null);
      }
    }
  };

  const handleRenameSession = async (id: string, newTitle: string) => {
    const updated = await SessionService.rename(id, newTitle);
    if (updated) {
      setSessions(prev => prev.map(s => s.id === id ? updated : s));
    }
  };

  const handleInputChange = async (updates: Partial<ResumeSession>) => {
    if (!activeSessionId) return;
    const updated = await SessionService.updateInputs(activeSessionId, updates);
    if (updated) {
      setSessions(prev => prev.map(s => s.id === activeSessionId ? updated : s));
    }
  };

  const handleGenerate = async () => {
    if (!activeSessionId) return;
    const session = sessions.find(s => s.id === activeSessionId);
    if (!session || !session.masterResume.trim() || !session.jobRequirements.trim()) return;

    setIsGenerating(true);
    setGenerationError(null);
    setWarnings([]);
    setProgress(null);

    const result = await AIService.generate(session.id, session.masterResume, session.jobRequirements);

    setIsGenerating(false);
    setProgress(null);

    if (result.error) {
      setGenerationError(result.error);
    } else {
      setWarnings(result.warnings ?? []);
      const updated = await SessionService.saveOutput(activeSessionId, result.finalResume, result.detectedHeadings);
      if (updated) {
        setSessions(prev => prev.map(s => s.id === activeSessionId ? updated : s));
      }
    }
  };

  const activeSession = sessions.find(s => s.id === activeSessionId) || null;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white">
      <Sidebar
        isOpen={isSidebarOpen}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewSession={() => setIsNewModalOpen(true)}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
      />

      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        <TopBar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen(prev => !prev)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          sessionTitle={activeSession?.title ?? null}
        />

        {!activeSession ? (
          <EmptyState onNewSession={() => setIsNewModalOpen(true)} />
        ) : (
          <MainContent
            session={activeSession}
            isGenerating={isGenerating}
            onInputChange={handleInputChange}
            onGenerate={handleGenerate}
            error={generationError}
            warnings={warnings}
            progress={progress}
          />
        )}
      </div>

      {isSettingsOpen && <SettingsModal onClose={() => setIsSettingsOpen(false)} />}

      {isNewModalOpen && (
        <NewSessionModal
          onClose={() => setIsNewModalOpen(false)}
          onCreate={handleNewSession}
        />
      )}
    </div>
  );
};
