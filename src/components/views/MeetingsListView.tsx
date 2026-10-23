import React, { useState } from 'react';
import {
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  Calendar,
  Clock,
  ArrowUpDown,
  Plus,
  Radio,
  FileAudio
} from 'lucide-react';
import { Meeting, MeetingPlatform, getMeetingStatusLabel, getMeetingStatusBadgeClass } from '../../types/meeting';

interface MeetingsListViewProps {
  meetings: Meeting[];
  onSelectMeeting: (id: string) => void;
}

export const MeetingsListView: React.FC<MeetingsListViewProps> = ({
  meetings,
  onSelectMeeting
}) => {
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [confidentialFilter, setConfidentialFilter] = useState<string>('all');

  const filteredMeetings = meetings.filter(m => {
    // Search query
    if (search.trim()) {
      const q = search.toLowerCase();
      const match =
        m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.participants.some(p => p.toLowerCase().includes(q));
      if (!match) return false;
    }

    // Platform
    if (platformFilter !== 'all' && m.platform !== platformFilter) {
      return false;
    }

    // Status
    if (statusFilter !== 'all') {
      const canonical = m.statut || m.status;
      if (statusFilter === 'valide' && canonical !== 'VALIDE') return false;
      if (statusFilter === 'a_reviser' && canonical !== 'A_REVISER') return false;
      if (
        statusFilter === 'en_cours' &&
        canonical !== 'EN_COURS' &&
        !['uploading', 'processing', 'transcribing', 'analyzing', 'generating_document'].includes(canonical)
      ) {
        return false;
      }
      if (statusFilter === 'brouillon' && canonical !== 'BROUILLON') return false;
      if (statusFilter === 'failed' && canonical !== 'failed') return false;
    }

    // Confidentiality
    if (confidentialFilter === 'confidential_only' && !m.confidential) return false;
    if (confidentialFilter === 'standard' && m.confidential) return false;

    return true;
  });

  const renderPlatform = (platform: MeetingPlatform) => {
    switch (platform) {
      case 'google_meet':
        return (
          <span className="text-xs text-neutral-600 dark:text-neutral-400 font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            Google Meet
          </span>
        );
      case 'zoom':
        return (
          <span className="text-xs text-neutral-600 dark:text-neutral-400 font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
            Zoom
          </span>
        );
      case 'teams':
        return (
          <span className="text-xs text-neutral-600 dark:text-neutral-400 font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
            Teams
          </span>
        );
      case 'physical':
        return (
          <span className="text-xs text-neutral-600 dark:text-neutral-400 font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            Présentiel
          </span>
        );
      default:
        return (
          <span className="text-xs text-neutral-600 dark:text-neutral-400 font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-neutral-400"></span>
            Audio importé
          </span>
        );
    }
  };

  const renderSourceBadge = (meeting: Meeting) => {
    let label = 'Source non renseignée';
    if (meeting.source === 'imported_audio') {
      label = 'Audio importé';
    } else if (meeting.source === 'transcript_import') {
      label = 'Import transcription';
    } else if (meeting.source === 'audio_recording') {
      label = 'Enregistrement audio';
    }

    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
        <FileAudio className="w-2.5 h-2.5 text-indigo-500" />
        <span>{label}</span>
      </span>
    );
  };

  const renderStatus = (status: string | undefined) => {
    const label = getMeetingStatusLabel(status);
    const badgeClass = getMeetingStatusBadgeClass(status);
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${badgeClass}`}>
        {label}
      </span>
    );
  };

  return (
    <div className="p-6 sm:p-8 max-w-6xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Title */}
      <div className="pb-2 border-b border-neutral-200/80 dark:border-neutral-800">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
          Réunions
        </h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Recherchez et consultez toutes les réunions capturées et enregistrées dans REUNItool.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
            <input
              type="text"
              aria-label="Rechercher les réunions par titre, résumé ou participant"
              placeholder="Rechercher par titre, résumé ou participant..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500"
            />
          </div>

          {/* Platform select */}
          <select
            aria-label="Filtrer par plateforme"
            value={platformFilter}
            onChange={e => setPlatformFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="all">Toutes les plateformes</option>
            <option value="google_meet">Google Meet</option>
            <option value="zoom">Zoom</option>
            <option value="teams">Microsoft Teams</option>
            <option value="uploaded_audio">Audio importé</option>
            <option value="physical">Présentiel</option>
          </select>

          {/* Status select */}
          <select
            aria-label="Filtrer par statut"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="all">Tous les statuts</option>
            <option value="valide">Validé (officiel)</option>
            <option value="a_reviser">À réviser (en attente)</option>
            <option value="en_cours">En cours de traitement</option>
            <option value="brouillon">Brouillon</option>
            <option value="failed">Échec de traitement</option>
          </select>

          {/* Confidential select */}
          <select
            aria-label="Filtrer par confidentialité"
            value={confidentialFilter}
            onChange={e => setConfidentialFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="all">Confidentialité : Toutes</option>
            <option value="confidential_only">Confidentiel uniquement</option>
            <option value="standard">Standard</option>
          </select>
        </div>

        {/* Quick Filter Chips */}
        <div className="flex items-center gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 flex-wrap text-[11px]">
          <span className="text-neutral-400 font-medium">Filtres rapides :</span>
          <button
            type="button"
            onClick={() => { setStatusFilter('all'); setConfidentialFilter('all'); setPlatformFilter('all'); setSearch(''); }}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${statusFilter === 'all' && confidentialFilter === 'all' && platformFilter === 'all' ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200 dark:border-indigo-800' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'}`}
          >
            Toutes ({meetings.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'a_reviser' ? 'all' : 'a_reviser')}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${statusFilter === 'a_reviser' ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-semibold border border-amber-300 dark:border-amber-800' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'}`}
          >
            À réviser ({meetings.filter(m => (m.statut || m.status) === 'A_REVISER').length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'valide' ? 'all' : 'valide')}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${statusFilter === 'valide' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-semibold border border-emerald-300 dark:border-emerald-800' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'}`}
          >
            Validées ({meetings.filter(m => (m.statut || m.status) === 'VALIDE').length})
          </button>
          <button
            type="button"
            onClick={() => setConfidentialFilter(confidentialFilter === 'confidential_only' ? 'all' : 'confidential_only')}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${confidentialFilter === 'confidential_only' ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-semibold border border-rose-300 dark:border-rose-800' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'}`}
          >
            Confidentielles ({meetings.filter(m => m.confidential).length})
          </button>
        </div>
      </div>

      {/* Meetings Table View */}
      <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 dark:bg-neutral-950/70 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 font-medium">
              <tr>
                <th className="py-3 px-5">Séance</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Plateforme</th>
                <th className="py-3 px-4">Participants</th>
                <th className="py-3 px-5 text-right">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200/80 dark:divide-neutral-800 text-neutral-700 dark:text-neutral-300">
              {filteredMeetings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-xs text-neutral-400">
                    Aucune réunion trouvée correspondant à vos critères de recherche.
                  </td>
                </tr>
              ) : (
                filteredMeetings.map(meeting => (
                  <tr
                    key={meeting.id}
                    className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors group"
                  >
                    {/* Meeting Title & summary snippet */}
                    <td className="py-3.5 px-5 min-w-[260px] max-w-md">
                      <div className="flex items-center gap-2">
                        {meeting.confidential && (
                          <span title="Séance Confidentielle">
                            <Lock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          </span>
                        )}
                        <button type="button" className="workspace-table-link" onClick={() => onSelectMeeting(meeting.id)} aria-label={`Ouvrir le dossier ${meeting.title}`}>
                          {meeting.title}
                        </button>
                      </div>
                      <p className="text-[11px] text-neutral-400 truncate mt-0.5 max-w-sm">
                        {meeting.summary}
                      </p>
                    </td>

                    {/* Date & Duration */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-neutral-500 font-mono tabular-nums">
                      <div>{meeting.date}</div>
                      {meeting.duration_minutes && (
                        <div className="text-[10px] text-neutral-400">
                          {meeting.duration_minutes} min
                        </div>
                      )}
                    </td>

                    {/* Platform & Source */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="space-y-1">
                        <div>{renderPlatform(meeting.platform)}</div>
                        <div>{renderSourceBadge(meeting)}</div>
                      </div>
                    </td>

                    {/* Participants */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center -space-x-1 overflow-hidden">
                        {meeting.participants.slice(0, 3).map((p, i) => (
                          <div
                            key={i}
                            title={p}
                            className="w-5 h-5 rounded-full bg-neutral-200 dark:bg-neutral-700 border border-white dark:border-neutral-900 flex items-center justify-center text-[9px] font-semibold text-neutral-700 dark:text-neutral-300"
                          >
                            {p.charAt(0)}
                          </div>
                        ))}
                        {meeting.participants.length > 3 && (
                          <div className="w-5 h-5 rounded-full bg-neutral-100 dark:bg-neutral-800 border border-white dark:border-neutral-900 flex items-center justify-center text-[8px] font-medium text-neutral-500">
                            +{meeting.participants.length - 3}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-5 whitespace-nowrap text-right">
                      <div className="inline-flex justify-end">
                        {renderStatus(meeting.statut || meeting.status)}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
