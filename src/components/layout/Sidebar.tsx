import React from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  CheckSquare,
  FileText,
  Radio,
  Puzzle,
  Settings,
  Chrome,
  Sun,
  Moon,
  Shield,
  ExternalLink
} from 'lucide-react';

export type NavigationTab =
  | 'home'
  | 'meetings'
  | 'actions'
  | 'documents'
  | 'extension'
  | 'integrations'
  | 'settings';

interface SidebarProps {
  currentTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  pendingActionsCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onStartRecord: () => void;
  onOpenUpload: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  pendingActionsCount,
  isDark,
  onToggleTheme,
  onStartRecord,
  onOpenUpload
}) => {
  const navItems = [
    { id: 'home', label: 'Home', icon: LayoutDashboard },
    { id: 'meetings', label: 'Meetings', icon: CalendarDays },
    { id: 'actions', label: 'My actions', icon: CheckSquare, badge: pendingActionsCount },
    { id: 'documents', label: 'Documents', icon: FileText }
  ];

  const secondaryNavItems = [
    { id: 'extension', label: 'Chrome Extension', icon: Chrome },
    { id: 'integrations', label: 'Integrations', icon: Puzzle },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  return (
    <aside className="w-64 shrink-0 flex flex-col border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 select-none transition-colors duration-200">
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-5 border-b border-neutral-200/80 dark:border-neutral-800">
        <div
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-lg bg-indigo-600 dark:bg-indigo-500 flex items-center justify-center text-white shadow-xs group-hover:bg-indigo-700 transition-colors">
            <Radio className="w-4 h-4" />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-base tracking-tight text-neutral-900 dark:text-white leading-none">
              Reunitool
            </span>
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 font-medium mt-1">
              n8n Meeting Intelligence
            </span>
          </div>
        </div>

        <button
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Quick Action Button */}
      <div className="p-3">
        <button
          onClick={onStartRecord}
          className="w-full py-2.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.98]"
        >
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          <span>Record a meeting</span>
        </button>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 px-3 py-2 space-y-6 overflow-y-auto">
        <div>
          <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Workspace
          </div>
          <nav className="space-y-0.5">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id as NavigationTab)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100/80 dark:hover:bg-neutral-800/80 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-neutral-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="ml-2 px-1.5 py-0.5 text-[10px] font-mono tabular-nums rounded bg-neutral-200/80 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Capture Section */}
        <div>
          <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Capture & Setup
          </div>
          <nav className="space-y-0.5">
            <button
              onClick={onOpenUpload}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100/80 dark:hover:bg-neutral-800/80 hover:text-neutral-900 dark:hover:text-white transition-colors"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
              <span>Upload recording</span>
            </button>

            {secondaryNavItems.map(item => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id as NavigationTab)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100/80 dark:hover:bg-neutral-800/80 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-neutral-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Minimal Engine Info Box */}
        <div className="p-3 rounded-lg border border-neutral-200/80 dark:border-neutral-800/80 bg-neutral-50/70 dark:bg-neutral-950/40 text-[11px] text-neutral-500 dark:text-neutral-400 space-y-1.5">
          <div className="flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-300">
            <Shield className="w-3.5 h-3.5 text-indigo-500" />
            <span>n8n Engine Active</span>
          </div>
          <p className="leading-snug text-[10px]">
            Whisper, ASR et génération de rapports Google Docs pilotés par n8n.
          </p>
        </div>
      </div>

      {/* User Footer Profile */}
      <div className="p-3 border-t border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-900/60">
        <div className="flex items-center gap-3 p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-700 to-violet-500 text-white font-semibold text-xs flex items-center justify-center shrink-0">
            CS
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
              Carlos Simpore
            </p>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate">
              Direction Générale
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
