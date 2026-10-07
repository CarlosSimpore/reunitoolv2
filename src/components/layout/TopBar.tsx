import React from 'react';
import { Search, Radio, UploadCloud, Command, CheckCircle2 } from 'lucide-react';

interface TopBarProps {
  currentTitle: string;
  onOpenSearch: () => void;
  onStartRecord: () => void;
  onOpenUpload: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentTitle,
  onOpenSearch,
  onStartRecord,
  onOpenUpload
}) => {
  return (
    <header className="h-16 px-6 border-b border-neutral-200/80 dark:border-neutral-800 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-xs flex items-center justify-between gap-4 sticky top-0 z-20">
      {/* Zone 1: Current Title & Path */}
      <div className="flex items-center gap-2 min-w-0">
        <h1 className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
          {currentTitle}
        </h1>
        <span className="hidden sm:inline text-neutral-300 dark:text-neutral-700">/</span>
        <span className="hidden sm:inline text-xs text-neutral-400 dark:text-neutral-500">
          Acme Workspace
        </span>
      </div>

      {/* Zone 2: Global Search Input / Launcher */}
      <div className="flex-1 max-w-md hidden md:block">
        <button
          onClick={onOpenSearch}
          className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 text-xs flex items-center justify-between transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-neutral-400 group-hover:text-neutral-600 dark:group-hover:text-neutral-200" />
            <span className="text-xs">Search meetings, transcripts, decisions...</span>
          </div>
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-neutral-400 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded">
            <Command className="w-2.5 h-2.5" /> K
          </kbd>
        </button>
      </div>

      {/* Zone 3: Actions & Engine Status */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="hidden lg:flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 mr-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>n8n connected</span>
        </div>

        <button
          onClick={onOpenUpload}
          className="px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700/60 transition-colors flex items-center gap-1.5"
        >
          <UploadCloud className="w-3.5 h-3.5 text-neutral-500" />
          <span className="hidden sm:inline">Upload</span>
        </button>

        <button
          onClick={onStartRecord}
          className="px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 active:scale-[0.98]"
        >
          <Radio className="w-3.5 h-3.5 text-indigo-200" />
          <span>Record</span>
        </button>
      </div>
    </header>
  );
};
