import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { OllamaSettings, OllamaStatus } from '../types';
import { AIService, SettingsService } from '../lib/ipcBridge';

interface SettingsModalProps {
  onClose: () => void;
}

export const SettingsModal = ({ onClose }: SettingsModalProps) => {
  const [settings, setSettings] = useState<OllamaSettings>({ baseUrl: '', model: '' });
  const [status, setStatus] = useState<OllamaStatus | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    SettingsService.get().then(setSettings);
  }, []);

  const save = async () => {
    const saved = await SettingsService.set(settings);
    setSettings(saved);
    return saved;
  };

  const testConnection = async () => {
    setChecking(true);
    await save();
    setStatus(await AIService.status());
    setChecking(false);
  };

  const handleSave = async () => {
    await save();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="bg-white border border-gray-200 p-8 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h2 className="uppercase tracking-widest text-sm mb-2">SETTINGS</h2>
        <p className="text-xs text-gray-500 mb-6 font-light">
          Resume Tailor talks to a local Ollama server. Nothing leaves your machine.
        </p>

        <label className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Ollama URL</label>
        <input
          className="input-field mb-4"
          placeholder="http://localhost:11434"
          value={settings.baseUrl}
          onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
        />

        <label className="text-xs uppercase tracking-widest text-gray-500 mb-2 block">Model</label>
        <input
          className="input-field mb-1"
          placeholder="llama3.1"
          value={settings.model}
          onChange={(e) => setSettings({ ...settings, model: e.target.value })}
          list="installed-models"
        />
        <datalist id="installed-models">
          {status?.models.map((m) => <option key={m} value={m} />)}
        </datalist>
        <p className="text-xs text-gray-400 mb-4 font-light">
          Any instruction-following model works. llama3.1 (8B) is the tested default.
        </p>

        {status && (
          <div className="text-xs mb-4 flex flex-col gap-1">
            <span className={`flex items-center gap-2 ${status.running ? 'text-green-700' : 'text-red-600'}`}>
              {status.running ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {status.running ? 'Ollama is running' : 'Ollama is not reachable at this URL'}
            </span>
            {status.running && (
              <span className={`flex items-center gap-2 ${status.modelInstalled ? 'text-green-700' : 'text-red-600'}`}>
                {status.modelInstalled ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                {status.modelInstalled
                  ? `${settings.model} is installed`
                  : `${settings.model} is not installed — run "ollama pull ${settings.model}"`}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <button className="btn-ghost flex items-center gap-2" onClick={testConnection} disabled={checking}>
            {checking && <Loader2 className="w-3 h-3 animate-spin" />}
            TEST CONNECTION
          </button>
          <div className="flex items-center gap-2">
            <button className="btn-ghost" onClick={onClose}>CANCEL</button>
            <button className="btn-primary" onClick={handleSave}>SAVE</button>
          </div>
        </div>
      </div>
    </div>
  );
};
