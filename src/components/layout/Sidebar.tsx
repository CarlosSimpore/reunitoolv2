import React, { useEffect, useRef } from 'react';
import { Brand } from '../public/Brand';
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
  LogOut,
  X
} from 'lucide-react';

export type NavigationTab =
  | 'home'
  | 'meetings'
  | 'actions'
  | 'documents'
  | 'settings';

interface SidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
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
  mobileOpen = false,
  onClose,
  currentTab,
  onSelectTab,
  pendingActionsCount,
  isDark,
  onToggleTheme,
  user,
  onLogout
}) => {
  const navItems = [
    { id: 'home' as const, label: 'Accueil', icon: LayoutDashboard },
    { id: 'meetings' as const, label: 'Réunions', icon: CalendarDays },
    { id: 'actions' as const, label: 'Mes actions', icon: CheckSquare, badge: pendingActionsCount },
    { id: 'documents' as const, label: 'Documents', icon: FileText },
    { id: 'settings' as const, label: 'Paramètres', icon: Settings }
  ];

  const drawerRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const selectTab = (tab: NavigationTab) => { onSelectTab(tab); onClose?.(); };

  useEffect(() => {
    if (!mobileOpen || !window.matchMedia('(max-width: 900px)').matches) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const main = document.querySelector<HTMLElement>('.workspace-main-column');
    const previousInert = main?.inert;
    if (main) main.inert = true;
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose?.(); }
      if (event.key !== 'Tab') return;
      const items = Array.from(drawerRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex="0"]') || []);
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    const media = window.matchMedia('(max-width: 900px)');
    const handleResize = () => { if (!media.matches) onClose?.(); };
    media.addEventListener('change', handleResize);
    document.addEventListener('keydown', handleKey);
    return () => {
      media.removeEventListener('change', handleResize);
      document.removeEventListener('keydown', handleKey);
      if (main) main.inert = previousInert || false;
      previousFocus?.focus();
    };
  }, [mobileOpen, onClose]);

  return (
    <>
    {mobileOpen && <div className="workspace-nav-backdrop" onClick={onClose} aria-hidden="true" />}
    <aside ref={drawerRef} id="workspace-navigation" className={`workspace-sidebar ${mobileOpen ? 'is-open' : ''}`} aria-label="Espace de travail" role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen ? true : undefined}>
      <div className="workspace-brand-row">
        <Brand onClick={() => selectTab('home')} />
        <button ref={closeRef} type="button" className="workspace-nav-close workspace-icon-button" onClick={onClose} aria-label="Fermer la navigation"><X size={20} /></button>
      </div>
      <div className="workspace-space-label"><span className="eyebrow">ESPACE DE TRAVAIL</span><span>Vos séances, dans la continuité.</span></div>
      {/* Main Navigation */}
      <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
          Navigation
        </div>
        <nav className="space-y-1" aria-label="Navigation principale">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => selectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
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

      {/* User / Workspace Footer */}
      <div className="p-3 border-t border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-900/60 flex items-center justify-between gap-2">
        <button type="button"
          onClick={() => selectTab('settings')}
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
        </button>

        <button type="button" onClick={onToggleTheme} aria-label={isDark ? "Activer le thème clair" : "Activer le thème sombre"} className="workspace-icon-button">{isDark ? <Sun size={18} /> : <Moon size={18} />}</button>
        {onLogout && (
          <button
            onClick={onLogout}
            title="Se déconnecter" aria-label="Se déconnecter"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
    </>
  );
};
