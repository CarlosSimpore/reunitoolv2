import React, { useState, useEffect } from 'react';
import {
  Calendar,
  User,
  Clock,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  LayoutGrid,
  ListFilter,
  Search
} from 'lucide-react';
import { Meeting } from '../../types/meeting';
import { kanbanRepository, KanbanTask } from '../../services/kanban-repository';

interface MyActionsViewProps {
  meetings: Meeting[];
  onSelectMeeting: (id: string) => void;
  onToggleActionStatus: (meetingId: string, actionId: string) => void;
}

export const MyActionsView: React.FC<MyActionsViewProps> = ({
  meetings,
  onSelectMeeting
}) => {
  const [tasks, setTasks] = useState<KanbanTask[]>([]);
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');

  // Load tasks from backend /api/kanban or fallback to meeting recommendations
  useEffect(() => {
    let isMounted = true;
    const fetchTasks = async () => {
      const backendTasks = await kanbanRepository.list();
      if (backendTasks && backendTasks.length > 0) {
        const mapped: (KanbanTask & { meetingTitle?: string })[] = backendTasks.map(t => {
          const m = meetings.find(item => item.id === t.reunion_id);
          return {
            ...t,
            echeance: t.echeance ? String(t.echeance).slice(0, 10) : undefined,
            meetingTitle: m?.title
          };
        });
        if (isMounted) setTasks(mapped);
        return;
      }

      // Fallback from meetings array
      const localTasks: (KanbanTask & { meetingTitle?: string })[] = [];
      meetings.forEach(m => {
        (m.recommendations || []).forEach(r => {
          let prio: any = 'P3-Moyenne';
          if (r.priority?.includes('1') || r.priority?.includes('Critique')) prio = 'P1-Critique';
          else if (r.priority?.includes('2') || r.priority?.includes('Haute')) prio = 'P2-Haute';
          else if (r.priority?.includes('4') || r.priority?.includes('Basse')) prio = 'P4-Basse';

          localTasks.push({
            id: r.id,
            reunion_id: m.id,
            titre: r.recommendation,
            responsable_nom: r.responsible,
            echeance: r.due_date,
            priorite: prio,
            statut: r.status === 'done' ? 'TERMINE' : 'A_FAIRE',
            meetingTitle: m.title
          });
        });
      });
      if (isMounted) setTasks(localTasks);
    };

    fetchTasks();
    return () => {
      isMounted = false;
    };
  }, [meetings]);

  const updateTaskStatus = async (taskId: string, newStatut: 'A_FAIRE' | 'EN_COURS' | 'TERMINE') => {
    // Optimistic update
    setTasks(prev =>
      prev.map(t => (t.id === taskId ? { ...t, statut: newStatut } : t))
    );

    await kanbanRepository.updateStatus(taskId, newStatut);
  };

  const isOverdue = (dateStr?: string) => {
    if (!dateStr) return false;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const d = new Date(dateStr);
    return d < now;
  };

  const renderPriorityBadge = (prio: KanbanTask['priorite']) => {
    switch (prio) {
      case 'P1-Critique':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300 border border-red-200 dark:border-red-900">
            P1 - Critique
          </span>
        );
      case 'P2-Haute':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
            P2 - Haute
          </span>
        );
      case 'P3-Moyenne':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
            P3 - Moyenne
          </span>
        );
      case 'P4-Basse':
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
            P4 - Basse
          </span>
        );
    }
  };

  const filteredTasks = tasks.filter(t => {
    if (search.trim()) {
      const q = search.toLowerCase();
      const match =
        t.titre?.toLowerCase().includes(q) ||
        t.responsable_nom?.toLowerCase().includes(q) ||
        t.meetingTitle?.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (priorityFilter !== 'all' && t.priorite !== priorityFilter) {
      return false;
    }
    return true;
  });

  const columns: { key: 'A_FAIRE' | 'EN_COURS' | 'TERMINE'; title: string; color: string }[] = [
    { key: 'A_FAIRE', title: 'À FAIRE', color: 'bg-amber-500' },
    { key: 'EN_COURS', title: 'EN COURS', color: 'bg-blue-500' },
    { key: 'TERMINE', title: 'TERMINÉ', color: 'bg-green-500' }
  ];

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Tableau Kanban des plans d'actions
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Suivi et exécution des actions issues de vos séances.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('kanban')}
            className={`p-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              viewMode === 'kanban'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
            }`}
            title="Vue Kanban"
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden sm:inline">Kanban</span>
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              viewMode === 'list'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
            }`}
            title="Vue Liste"
          >
            <ListFilter className="w-4 h-4" />
            <span className="hidden sm:inline">Liste</span>
          </button>
        </div>
      </div>

      {/* Search & Priority Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 p-3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Rechercher une action par intitulé, responsable ou réunion..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500"
          />
        </div>

        <select
          value={priorityFilter}
          onChange={e => setPriorityFilter(e.target.value)}
          className="h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
        >
          <option value="all">Toutes les priorités</option>
          <option value="P1-Critique">P1 - Critique (Urgent)</option>
          <option value="P2-Haute">P2 - Haute</option>
          <option value="P3-Moyenne">P3 - Moyenne</option>
          <option value="P4-Basse">P4 - Basse</option>
        </select>
      </div>

      {viewMode === 'kanban' ? (
        /* Interactive 3-Column Kanban Board */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {columns.map(col => {
            const colTasks = filteredTasks.filter(t => t.statut === col.key);
            return (
              <div
                key={col.key}
                onDragOver={e => e.preventDefault()}
                onDrop={e => {
                  e.preventDefault();
                  const taskId = e.dataTransfer.getData('text/plain');
                  if (taskId) updateTaskStatus(taskId, col.key);
                }}
                className="bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 flex flex-col min-h-[500px]"
              >
                {/* Column header */}
                <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800 mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.color}`} />
                    <h3 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 tracking-wider">
                      {col.title}
                    </h3>
                  </div>
                  <span className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded-full bg-neutral-200/70 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                    {colTasks.length}
                  </span>
                </div>

                {/* Column tasks cards */}
                <div className="space-y-3 flex-1 overflow-y-auto">
                  {colTasks.length === 0 ? (
                    <div className="h-32 flex items-center justify-center border border-dashed border-neutral-300 dark:border-neutral-800 rounded-lg text-[11px] text-neutral-400">
                      Aucune tâche dans cette colonne
                    </div>
                  ) : (
                    colTasks.map(task => {
                      const overdue = col.key !== 'TERMINE' && isOverdue(task.echeance);
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={e => {
                            e.dataTransfer.setData('text/plain', task.id);
                          }}
                          className="bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700 rounded-lg p-3.5 shadow-xs hover:shadow-md transition-shadow cursor-grab active:cursor-grabbing space-y-3"
                        >
                          {/* Priority badge */}
                          <div className="flex items-center justify-between">
                            {renderPriorityBadge(task.priorite)}
                            {task.meetingTitle && (
                              <button
                                onClick={() => onSelectMeeting(task.reunion_id)}
                                className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline truncate max-w-[120px]"
                                title={task.meetingTitle}
                              >
                                {task.meetingTitle}
                              </button>
                            )}
                          </div>

                          {/* Task title */}
                          <p className="text-xs font-semibold text-neutral-900 dark:text-white leading-relaxed">
                            {task.titre}
                          </p>

                          {/* Assignee & Due Date */}
                          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-neutral-100 dark:border-neutral-700/60">
                            <div className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
                              <div className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold flex items-center justify-center">
                                {(task.responsable_nom || 'U')[0].toUpperCase()}
                              </div>
                              <span className="truncate max-w-[100px]">
                                {task.responsable_nom || 'Non assigné'}
                              </span>
                            </div>

                            {task.echeance && (
                              <div
                                className={`flex items-center gap-1 font-mono text-[10px] font-medium ${
                                  overdue
                                    ? 'text-red-600 dark:text-red-400 font-bold'
                                    : 'text-neutral-500 dark:text-neutral-400'
                                }`}
                                title={overdue ? 'Échéance dépassée !' : undefined}
                              >
                                {overdue ? (
                                  <AlertTriangle className="w-3 h-3 text-red-500 shrink-0" />
                                ) : (
                                  <Clock className="w-3 h-3 text-neutral-400 shrink-0" />
                                )}
                                <span>{task.echeance}</span>
                              </div>
                            )}
                          </div>

                          {/* Quick mover buttons */}
                          <div className="flex justify-between items-center pt-1 border-t border-neutral-100 dark:border-neutral-700/40">
                            {col.key !== 'A_FAIRE' ? (
                              <button
                                onClick={() =>
                                  updateTaskStatus(
                                    task.id,
                                    col.key === 'TERMINE' ? 'EN_COURS' : 'A_FAIRE'
                                  )
                                }
                                className="text-[10px] text-neutral-500 hover:text-indigo-600 flex items-center gap-0.5"
                                title="Déplacer vers la colonne précédente"
                              >
                                <ArrowLeft className="w-3 h-3" />
                                <span>Précédent</span>
                              </button>
                            ) : (
                              <span />
                            )}

                            {col.key !== 'TERMINE' && (
                              <button
                                onClick={() =>
                                  updateTaskStatus(
                                    task.id,
                                    col.key === 'A_FAIRE' ? 'EN_COURS' : 'TERMINE'
                                  )
                                }
                                className="text-[10px] text-indigo-600 hover:underline flex items-center gap-0.5 font-medium ml-auto"
                                title="Déplacer vers la colonne suivante"
                              >
                                <span>Suivant</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Detailed List View */
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-xs divide-y divide-neutral-200 dark:divide-neutral-800">
          {filteredTasks.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-400">
              Aucune action ne correspond à vos critères de recherche.
            </div>
          ) : (
            filteredTasks.map(task => {
            const overdue = task.statut !== 'TERMINE' && isOverdue(task.echeance);
            return (
              <div
                key={task.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2">
                    {renderPriorityBadge(task.priorite)}
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      {task.titre}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                    <span>Responsable : {task.responsable_nom || 'Non assigné'}</span>
                    {task.echeance && (
                      <span className={overdue ? 'text-red-600 font-bold' : ''}>
                        Échéance : {task.echeance}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={task.statut}
                    onChange={e => updateTaskStatus(task.id, e.target.value as any)}
                    className="h-8 px-2 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                  >
                    <option value="A_FAIRE">À FAIRE</option>
                    <option value="EN_COURS">EN COURS</option>
                    <option value="TERMINE">TERMINÉ</option>
                  </select>
                </div>
              </div>
            );
          }))}
        </div>
      )}
    </div>
  );
};
