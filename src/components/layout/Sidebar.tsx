import {
  LayoutDashboard,
  CalendarDays,
  CheckSquare,
  FileText,
  Radio,
  Settings,
  Chrome,
  Sun,
  Moon,
  LogOut
} from 'lucide-react';

export type NavigationTab =
  | 'home'
  | 'meetings'
  | 'actions'
  | 'documents'
  | 'extension'
  | 'settings';

interface SidebarProps {
  currentTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  pendingActionsCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  user?: {
    nom: string;
    prenom: string;
    email: string;
    role: string;
    organisation_id: string;
  };
  onLogout?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  pendingActionsCount,
  isDark,
  onToggleTheme,
  user,
  onLogout
}) => {
  const workspaceItems = [
    { id: 'home', label: 'Accueil', icon: LayoutDashboard },
    { id: 'meetings', label: 'Réunions', icon: CalendarDays },
    { id: 'actions', label: 'Mes actions', icon: CheckSquare, badge: pendingActionsCount },
    { id: 'documents', label: 'Documents', icon: FileText }
  ];

  const toolItems = [
    { id: 'extension', label: 'Extension Chrome', icon: Chrome },
    { id: 'settings', label: 'Paramètres', icon: Settings }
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
              REUNItool
            </span>
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 font-medium mt-1">
              Intelligence de Séances
            </span>
          </div>
        </div>

        <button
          onClick={onToggleTheme}
          aria-label="Changer de thème"
          className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 px-3 py-3 space-y-6 overflow-y-auto">
        {/* Workspace Nav */}
        <div>
          <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Espace de travail
          </div>
          <nav className="space-y-0.5">
            {workspaceItems.map(item => {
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

        {/* Tools & Config Nav */}
        <div>
          <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            Outils & Paramètres
          </div>
          <nav className="space-y-0.5">
            {toolItems.map(item => {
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
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* User / Workspace Footer */}
      <div className="p-3 border-t border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-900/60 flex items-center justify-between gap-2">
        <div
          onClick={() => onSelectTab('settings')}
          className="flex items-center gap-2.5 p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors min-w-0 flex-1"
        >
          <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold text-xs flex items-center justify-center shrink-0">
            {user ? `${user.prenom?.[0] || ''}${user.nom?.[0] || ''}`.toUpperCase() : 'US'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
              {user ? `${user.prenom} ${user.nom}` : 'Utilisateur Système'}
            </p>
            <p className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
              {user?.role === 'super_admin'
                ? 'Super Admin'
                : user?.role === 'directeur_cabinet'
                ? 'Directeur de Cabinet'
                : user?.role === 'charge_mission'
                ? 'Chargé de mission'
                : user?.role === 'agent'
                ? 'Agent'
                : 'Session Active'}
            </p>
          </div>
        </div>

        {onLogout && (
          <button
            onClick={onLogout}
            title="Se déconnecter"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
};
