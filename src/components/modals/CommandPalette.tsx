import React, { useState, useEffect } from 'react';
import { Search, CalendarDays, Radio, UploadCloud, Chrome, FileText, CheckSquare, X } from 'lucide-react';
import { Meeting } from '../../types/meeting';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  meetings: Meeting[];
  onSelectMeeting: (id: string) => void;
  onStartRecord: () => void;
  onOpenUpload: () => void;
  onNavigateTab: (tab: any) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  meetings,
  onSelectMeeting,
  onStartRecord,
  onOpenUpload,
  onNavigateTab
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else {
          setQuery('');
        }
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredMeetings = query.trim()
    ? meetings.filter(
        m =>
          m.title.toLowerCase().includes(query.toLowerCase()) ||
          m.summary.toLowerCase().includes(query.toLowerCase()) ||
          m.participants.some(p => p.toLowerCase().includes(query.toLowerCase()))
      )
    : meetings.slice(0, 4);

  const quickActions = [
    {
      id: 'record',
      label: 'Enregistrer une séance en direct',
      icon: Radio,
      action: () => {
        onClose();
        onStartRecord();
      }
    },
    {
      id: 'upload',
      label: 'Importer un fichier audio ou transcription',
      icon: UploadCloud,
      action: () => {
        onClose();
        onOpenUpload();
      }
    },
    {
      id: 'extension',
      label: 'Guide d\'installation de l\'extension Chrome',
      icon: Chrome,
      action: () => {
        onClose();
        onNavigateTab('extension');
      }
    },
    {
      id: 'actions',
      label: 'Consulter les actions en attente',
      icon: CheckSquare,
      action: () => {
        onClose();
        onNavigateTab('actions');
      }
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Search header */}
        <div className="flex items-center px-4 border-b border-neutral-200 dark:border-neutral-800">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            autoFocus
            type="text"
            placeholder="Rechercher une réunion, une action ou une commande..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="w-full py-3.5 px-3 text-sm bg-transparent text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden"
          />
          <button
            onClick={onClose}
            className="p-1 rounded text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content list */}
        <div className="max-h-96 overflow-y-auto p-2 space-y-4">
          {/* Quick actions */}
          <div>
            <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              Actions rapides
            </div>
            <div className="space-y-0.5">
              {quickActions.map(action => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.id}
                    onClick={action.action}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors text-left"
                  >
                    <Icon className="w-4 h-4 text-neutral-400" />
                    <span>{action.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Meetings match */}
          <div>
            <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
              Séances ({filteredMeetings.length})
            </div>
            <div className="space-y-0.5">
              {filteredMeetings.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-neutral-400">
                  Aucune réunion correspondante trouvée.
                </div>
              ) : (
                filteredMeetings.map(m => (
                  <button
                    key={m.id}
                    onClick={() => {
                      onClose();
                      onSelectMeeting(m.id);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors group"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-neutral-900 dark:text-neutral-200 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                        {m.title}
                      </p>
                      <p className="text-[11px] text-neutral-400 truncate mt-0.5">
                        {m.date} · {m.participants.slice(0, 3).join(', ')}
                      </p>
                    </div>
                    <span className="text-[10px] text-neutral-400 ml-2 shrink-0">
                      View →
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-neutral-50 dark:bg-neutral-950 border-t border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-400 flex items-center justify-between">
          <span>Navigate with arrows, Enter to select</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
};
