import { Settings, FileText } from 'lucide-react';

interface TopNavProps {
  title: string;
  subtitle: string;
  onSettings: () => void;
  hasApiKey: boolean;
}

export default function TopNav({ title, subtitle, onSettings, hasApiKey }: TopNavProps) {
  return (
    <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-5 py-3">
      <div className="flex items-center gap-2 text-sm">
        <span className="text-zinc-500">{title}</span>
        <span className="text-zinc-700">/</span>
        <span className="text-zinc-300">{subtitle}</span>
      </div>
      <div className="flex items-center gap-2">
        <button className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-300">
          <FileText size={16} />
        </button>
        <button
          onClick={onSettings}
          className={`rounded-lg p-2 transition-colors hover:bg-zinc-800 ${
            hasApiKey ? 'text-zinc-500 hover:text-zinc-300' : 'text-amber-500 hover:text-amber-400'
          }`}
        >
          <Settings size={16} />
        </button>
      </div>
    </div>
  );
}