import React, { useState } from 'react';
import { CheckSquare, Filter, Calendar, ExternalLink, User, Check, Clock } from 'lucide-react';
import { Meeting } from '../../types/meeting';

interface MyActionsViewProps {
  meetings: Meeting[];
  onSelectMeeting: (id: string) => void;
  onToggleActionStatus: (meetingId: string, actionId: string) => void;
}

export const MyActionsView: React.FC<MyActionsViewProps> = ({
  meetings,
  onSelectMeeting,
  onToggleActionStatus
}) => {
  const [statusFilter, setStatusFilter] = useState<'todo' | 'done' | 'all'>('todo');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');

  // Flatten all actions with their meeting context
  const allActions = meetings.flatMap(m =>
    m.recommendations.map(r => ({
      ...r,
      meetingId: m.id,
      meetingTitle: m.title,
      meetingDate: m.date
    }))
  );

  const assignees = Array.from(
    new Set(allActions.map(a => a.responsible).filter(Boolean))
  );

  const filteredActions = allActions.filter(action => {
    if (statusFilter === 'todo' && action.status === 'done') return false;
    if (statusFilter === 'done' && action.status !== 'done') return false;
    if (priorityFilter !== 'all' && action.priority !== priorityFilter) return false;
    if (assigneeFilter !== 'all' && action.responsible !== assigneeFilter) return false;
    return true;
  });

  const renderPriority = (priority?: string) => {
    switch (priority) {
      case 'P1':
        return (
          <span className="font-mono text-[10px] font-semibold text-red-600 dark:text-red-400">
            P1 · Urgent
          </span>
        );
      case 'P2':
        return (
          <span className="font-mono text-[10px] font-medium text-amber-600 dark:text-amber-400">
            P2 · Normal
          </span>
        );
      case 'P3':
        return (
          <span className="font-mono text-[10px] text-neutral-400">
            P3 · Moyen terme
          </span>
        );
      default:
        return <span className="font-mono text-[10px] text-neutral-400">P2</span>;
    }
  };

  return (
    <div className="p-6 sm:p-8 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
            My actions
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Toutes les recommandations et actions assignées extraites de vos réunions n8n.
          </p>
        </div>

        <div className="text-xs font-mono tabular-nums text-neutral-500 bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 rounded-lg self-start sm:self-auto">
          {allActions.filter(a => a.status !== 'done').length} actions restantes
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-2.5 items-center p-3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
        {/* Status segmented buttons */}
        <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-800 rounded-lg">
          <button
            onClick={() => setStatusFilter('todo')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              statusFilter === 'todo'
                ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            To do ({allActions.filter(a => a.status !== 'done').length})
          </button>
          <button
            onClick={() => setStatusFilter('done')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              statusFilter === 'done'
                ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            Done ({allActions.filter(a => a.status === 'done').length})
          </button>
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              statusFilter === 'all'
                ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs'
                : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
            }`}
          >
            All
          </button>
        </div>

        {/* Priority select */}
        <select
          value={priorityFilter}
          onChange={e => setPriorityFilter(e.target.value)}
          className="h-8 px-2.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
        >
          <option value="all">Toutes priorités</option>
          <option value="P1">P1 Urgent</option>
          <option value="P2">P2 Normal</option>
          <option value="P3">P3 Moyen terme</option>
        </select>

        {/* Assignee select */}
        {assignees.length > 0 && (
          <select
            value={assigneeFilter}
            onChange={e => setAssigneeFilter(e.target.value)}
            className="h-8 px-2.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="all">Tous les responsables</option>
            {assignees.map(a => (
              <option key={a} value={a!}>
                {a}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Action items list */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-800 shadow-xs">
        {filteredActions.length === 0 ? (
          <div className="py-12 text-center text-xs text-neutral-400">
            Aucune action ne correspond aux filtres sélectionnés.
          </div>
        ) : (
          filteredActions.map(action => (
            <div
              key={`${action.meetingId}-${action.id}`}
              className="p-4 sm:p-5 flex items-start gap-3.5 hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 transition-colors group"
            >
              <input
                type="checkbox"
                checked={action.status === 'done'}
                onChange={() => onToggleActionStatus(action.meetingId, action.id)}
                className="mt-1 rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />

              <div className="min-w-0 flex-1 space-y-1.5">
                <p
                  className={`text-xs font-medium leading-normal ${
                    action.status === 'done'
                      ? 'line-through text-neutral-400 dark:text-neutral-500'
                      : 'text-neutral-900 dark:text-white'
                  }`}
                >
                  {action.recommendation}
                </p>

                <div className="flex items-center gap-3 text-[11px] text-neutral-500 flex-wrap">
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                    {action.responsible || 'Non assigné'}
                  </span>
                  {action.due_date && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Échéance : {action.due_date}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <button
                    onClick={() => onSelectMeeting(action.meetingId)}
                    className="text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-medium"
                  >
                    <span>{action.meetingTitle}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>

              <div className="shrink-0">{renderPriority(action.priority)}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
