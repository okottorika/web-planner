import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { AppSettings } from '../types';
import { DEFAULT_SYSTEM_PROMPT } from '../utils/constants';

const MODELS = [
  { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B (Recommended)' },
  { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B (Fast)' },
  { id: 'llama-3.2-1b-preview', name: 'Llama 3.2 1B (Fastest)' },
  { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B' },
  { id: 'gemma2-9b-it', name: 'Gemma 2 9B' },
];

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSave: (settings: AppSettings) => void;
}

export default function SettingsModal({ isOpen, onClose, settings, onSave }: SettingsModalProps) {
  const [localSettings, setLocalSettings] = useState<AppSettings>(settings);

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings, isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    onSave(localSettings);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-lg rounded-2xl border border-zinc-700 bg-zinc-800 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-700 px-6 py-4">
          <h2 className="text-lg font-semibold text-zinc-100">Settings</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-700 hover:text-zinc-300"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-300">API Key</label>
            <input
              type="password"
              value={localSettings.apiKey}
              onChange={(e) => setLocalSettings((s) => ({ ...s, apiKey: e.target.value }))}
              placeholder="gsk_..."
              className="w-full rounded-lg border border-zinc-600 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-200 placeholder-zinc-600 outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30"
            />
            <p className="mt-1.5 text-xs text-zinc-500">
              Get your key from{' '}
              <a href="https://console.groq.com/keys" target="_blank" className="text-amber-500 hover:underline">
                console.groq.com/keys
              </a>
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-300">Model</label>
            <select
              value={localSettings.model}
              onChange={(e) => setLocalSettings((s) => ({ ...s, model: e.target.value }))}
              className="w-full rounded-lg border border-zinc-600 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30"
            >
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-zinc-300">System Prompt</label>
            <textarea
              value={localSettings.systemPrompt}
              onChange={(e) => setLocalSettings((s) => ({ ...s, systemPrompt: e.target.value }))}
              rows={6}
              className="w-full rounded-lg border border-zinc-600 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-200 placeholder-zinc-600 outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30"
            />
            <button
              onClick={() => setLocalSettings((s) => ({ ...s, systemPrompt: DEFAULT_SYSTEM_PROMPT }))}
              className="mt-1.5 text-xs text-amber-500 hover:underline"
            >
              Reset to default
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-700 px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-zinc-600 px-4 py-2 text-sm text-zinc-400 transition-colors hover:border-zinc-500 hover:text-zinc-300"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-500"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}