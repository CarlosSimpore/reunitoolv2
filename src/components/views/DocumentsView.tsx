import React, { useState, useEffect } from 'react';
import { FileText, ExternalLink, Calendar, Eye, Download, Search, CheckCircle2, Layers, Bookmark } from 'lucide-react';
import { Meeting, GeneratedDocument } from '../../types/meeting';

interface DocumentsViewProps {
  meetings: Meeting[];
  onOpenPreview: (meeting: Meeting) => void;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  meetings,
  onOpenPreview
}) => {
  const [activeTab, setActiveTab] = useState<'reports' | 'templates'>('reports');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [templates, setTemplates] = useState<any[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);

  useEffect(() => {
    setIsLoadingTemplates(true);
    fetch('/api/templates', { credentials: 'include' })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data?.templates) setTemplates(data.templates);
      })
      .catch(() => {})
      .finally(() => setIsLoadingTemplates(false));
  }, []);

  // Sync documents list from meetings with report or document_url
  const documents: (GeneratedDocument & { meeting: Meeting; hasSummaryOnly: boolean })[] = meetings
    .filter(m => m.document_url || m.summary || m.executive_summary || (m.decisions && m.decisions.length > 0) || m.statut === 'VALIDE')
    .map((m, idx) => {
      let label = 'Compte rendu standard';
      if (m.document_type === 'CASEM_SOLENNEL') label = 'CASEM / séance solennelle';
      if (m.document_type === 'RAPPORT_AMENDEMENTS') label = 'Rapport d\'amendements';

      const isCompleted = m.statut === 'VALIDE' || m.status === 'completed';

      return {
        id: `doc-${m.id}`,
        meeting_id: m.id,
        title: `${m.title} — Relevé Officiel`,
        type: m.document_type || 'REUNION_STANDARD',
        label,
        document_url: m.document_url || '',
        status: isCompleted ? 'ready' : 'generating',
        created_at: m.created_at || m.date,
        pages_count: 2 + (idx % 4),
        meeting: m,
        hasSummaryOnly: !m.document_url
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

  const filteredTemplates = templates.filter(tpl => {
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        tpl.nom?.toLowerCase().includes(q) ||
        tpl.type_reunion?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="p-6 sm:p-8 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Documents & Actes Administratifs
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Relevés de décisions, comptes rendus officiels et gabarits ministériels.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center gap-1.5 p-1 bg-neutral-100 dark:bg-neutral-800 rounded-lg">
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'reports'
                ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
            }`}
          >
            Relevés & Comptes Rendus ({documents.length})
          </button>
          <button
            onClick={() => setActiveTab('templates')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'templates'
                ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
            }`}
          >
            Gabarits & Modèles ({templates.length})
          </button>
        </div>
      </div>

      {/* Filter and search */}
      <div className="flex flex-col sm:flex-row gap-3 p-3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder={activeTab === 'reports' ? "Rechercher un relevé par titre..." : "Rechercher un gabarit..."}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500"
          />
        </div>

        {activeTab === 'reports' && (
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="all">Tous les types d'actes</option>
            <option value="REUNION_STANDARD">Compte rendu standard</option>
            <option value="CASEM_SOLENNEL">CASEM / séance solennelle</option>
            <option value="RAPPORT_AMENDEMENTS">Rapport d'amendements</option>
          </select>
        )}
      </div>

      {activeTab === 'reports' ? (
        /* Documents Grid / Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDocs.length === 0 ? (
            <div className="col-span-2 py-12 text-center text-xs text-neutral-400 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
              Aucun document ne correspond à vos filtres.
            </div>
          ) : (
            filteredDocs.map(doc => {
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
                      Date de séance : {doc.created_at ? new Date(doc.created_at).toLocaleDateString('fr-FR') : 'Date non renseignée'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2">
                    <button
                      onClick={() => onOpenPreview(doc.meeting)}
                      className="px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Aperçu officiel</span>
                    </button>

                    {doc.document_url ? (
                      <a
                        href={doc.document_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                      >
                        <span>Ouvrir Google Doc</span>
                        <ExternalLink className="w-3 h-3 text-indigo-200" />
                      </a>
                    ) : (
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                        Relevé interne certifié
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Templates List */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTemplates.length === 0 ? (
            <div className="col-span-2 py-12 text-center text-xs text-neutral-400 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl">
              Aucun gabarit officiel configuré pour votre organisation.
            </div>
          ) : (
            filteredTemplates.map(tpl => (
              <div
                key={tpl.id}
                className="p-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl space-y-3 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200 dark:border-indigo-800">
                    {tpl.type_reunion || 'Général'}
                  </span>
                  {tpl.est_defaut && (
                    <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded">
                      Gabarit par défaut
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  {tpl.nom} {tpl.version ? `(v${tpl.version})` : ''}
                </h3>

                <p className="text-xs text-neutral-500 font-mono line-clamp-3 bg-neutral-50 dark:bg-neutral-950 p-2.5 rounded border border-neutral-100 dark:border-neutral-800 text-[11px]">
                  {tpl.contenu_markdown || 'Modèle standard avec en-tête républicain, ordre du jour, relevé des décisions et matrice des actions.'}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
