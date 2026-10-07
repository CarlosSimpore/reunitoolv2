import React, { useState } from 'react';
import { FileText, ExternalLink, Calendar, Eye, Download, Search, CheckCircle2 } from 'lucide-react';
import { Meeting, GeneratedDocument } from '../../types/meeting';
import { GENERATED_DOCUMENTS_FIXTURES } from '../../services/demo-data';

interface DocumentsViewProps {
  meetings: Meeting[];
  onOpenPreview: (meeting: Meeting) => void;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  meetings,
  onOpenPreview
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  // Sync documents list from meetings or fixtures
  const documents: GeneratedDocument[] = meetings
    .filter(m => m.document_url)
    .map((m, idx) => {
      let label = 'Compte rendu standard';
      if (m.document_type === 'CASEM_SOLENNEL') label = 'CASEM / séance solennelle';
      if (m.document_type === 'RAPPORT_AMENDEMENTS') label = 'Rapport d\'amendements';

      return {
        id: `doc-${m.id}`,
        meeting_id: m.id,
        title: `${m.title} — Compte Rendu`,
        type: m.document_type || 'REUNION_STANDARD',
        label,
        document_url: m.document_url || 'https://docs.google.com',
        status: m.status === 'completed' ? 'ready' : 'generating',
        created_at: m.created_at,
        pages_count: 3 + (idx % 5)
      };
    });

  const filteredDocs = documents.filter(doc => {
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!doc.title.toLowerCase().includes(q) && !doc.label.toLowerCase().includes(q)) {
        return false;
      }
    }
    if (typeFilter !== 'all' && doc.type !== typeFilter) {
      return false;
    }
    return true;
  });

  return (
    <div className="p-6 sm:p-8 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-200">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
          Documents & Comptes Rendus
        </h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Tous les comptes rendus officiels générés automatiquement par vos workflows n8n dans Google Docs.
        </p>
      </div>

      {/* Filter and search */}
      <div className="flex flex-col sm:flex-row gap-3 p-3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search documents by title or type..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500"
          />
        </div>

        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          className="h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
        >
          <option value="all">Tous les types de documents</option>
          <option value="REUNION_STANDARD">Compte rendu standard</option>
          <option value="CASEM_SOLENNEL">CASEM / séance solennelle</option>
          <option value="RAPPORT_AMENDEMENTS">Rapport d'amendements</option>
        </select>
      </div>

      {/* Documents Grid / Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredDocs.length === 0 ? (
          <div className="col-span-2 py-12 text-center text-xs text-neutral-400 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
            Aucun document ne correspond à vos filtres.
          </div>
        ) : (
          filteredDocs.map(doc => {
            const correspondingMeeting = meetings.find(m => m.id === doc.meeting_id) || null;

            return (
              <div
                key={doc.id}
                className="p-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl space-y-4 shadow-xs hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-neutral-400">
                    <span className="font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {doc.label}
                    </span>
                    <span className="font-mono tabular-nums">
                      {doc.pages_count} pages
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-white leading-snug">
                    {doc.title}
                  </h3>

                  <p className="text-[11px] text-neutral-500">
                    Créé le {new Date(doc.created_at).toLocaleDateString('fr-FR')} via le pipeline n8n
                  </p>
                </div>

                <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2">
                  <button
                    onClick={() => correspondingMeeting && onOpenPreview(correspondingMeeting)}
                    className="px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>

                  <a
                    href={doc.document_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                  >
                    <span>Open in Google Docs</span>
                    <ExternalLink className="w-3 h-3 text-indigo-200" />
                  </a>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
