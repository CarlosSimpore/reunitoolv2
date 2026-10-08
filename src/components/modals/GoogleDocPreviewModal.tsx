import React from 'react';
import { ExternalLink, X, Printer, Download, CheckCircle2, Lock } from 'lucide-react';
import { Meeting } from '../../types/meeting';

interface GoogleDocPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  meeting: Meeting | null;
}

export const GoogleDocPreviewModal: React.FC<GoogleDocPreviewModalProps> = ({
  isOpen,
  onClose,
  meeting
}) => {
  if (!isOpen || !meeting) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-4xl max-h-[90vh] bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 rounded-xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top Google Docs bar */}
        <div className="h-14 px-6 bg-white dark:bg-neutral-950 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-7 h-7 rounded bg-blue-600 text-white font-serif font-bold text-xs flex items-center justify-center shrink-0">
              ≡
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                Document preview example — {meeting.title}
              </h3>
              <p className="text-[10px] text-neutral-400">
                {meeting.document_url ? 'Google Doc disponible' : 'En attente de génération par n8n'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {meeting.document_url ? (
              <a
                href={meeting.document_url}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <span>Open Google Doc</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <span className="text-[11px] text-neutral-400 italic px-2">
                Document URL non encore générée
              </span>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Paper Document Preview Simulation */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-10 flex justify-center bg-neutral-200/60 dark:bg-neutral-900/60">
          <div className="w-full max-w-2xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 shadow-md p-8 sm:p-12 text-neutral-900 dark:text-neutral-100 space-y-8 min-h-[700px]">
            {/* Document Header */}
            <div className="border-b border-neutral-200 dark:border-neutral-800 pb-6 space-y-3">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-500">
                  {meeting.document_type || 'REUNION_STANDARD'}
                </span>
                {meeting.confidential && (
                  <span className="px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded">
                    CONFIDENTIEL
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
                {meeting.title}
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Séance du {meeting.date} {meeting.time ? `à ${meeting.time}` : ''} · Durée : {meeting.duration_minutes || 45} minutes
              </p>
            </div>

            {/* Attendance & Roles */}
            {(meeting.president || meeting.organizer || meeting.secretary || meeting.participants.length > 0) && (
              <div className="grid grid-cols-2 gap-4 text-xs bg-neutral-50 dark:bg-neutral-900/40 p-4 rounded-lg border border-neutral-200/70 dark:border-neutral-800">
                {(meeting.president || meeting.organizer) && (
                  <div>
                    <p className="text-neutral-400 font-medium text-[11px]">Présidence</p>
                    <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                      {meeting.president || meeting.organizer}
                    </p>
                  </div>
                )}
                {meeting.secretary && (
                  <div>
                    <p className="text-neutral-400 font-medium text-[11px]">Secrétariat de séance</p>
                    <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                      {meeting.secretary}
                    </p>
                  </div>
                )}
                {meeting.participants.length > 0 && (
                  <div className="col-span-2 pt-2 border-t border-neutral-200/50 dark:border-neutral-800">
                    <p className="text-neutral-400 font-medium text-[11px] mb-1">Participants</p>
                    <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {meeting.participants.join(' · ')}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Executive Summary */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-neutral-800 pb-1">
                1. Synthèse Exécutive
              </h2>
              <div className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 space-y-2 whitespace-pre-line font-serif">
                {meeting.executive_summary || meeting.summary}
              </div>
            </div>

            {/* Key Decisions */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-neutral-800 pb-1">
                2. Relevé des Décisions Actées
              </h2>
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {meeting.decisions.length === 0 ? (
                  <p className="text-xs text-neutral-400 py-2">Aucune décision formelle enregistrée.</p>
                ) : (
                  meeting.decisions.map((dec, i) => (
                    <div key={i} className="py-2.5 space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400 font-mono">
                          D-{i + 1}
                        </span>
                        {dec.theme && (
                          <span className="text-[11px] text-neutral-400 font-medium">
                            [{dec.theme}]
                          </span>
                        )}
                      </div>
                      <p className="font-medium text-neutral-800 dark:text-neutral-200">
                        {dec.decision}
                      </p>
                      {dec.impact && (
                        <p className="text-[11px] text-neutral-500 italic">
                          Impact : {dec.impact}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recommendations / Actions */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-neutral-800 pb-1">
                3. Plan d'Actions & Recommandations
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-neutral-200 dark:border-neutral-800 rounded">
                  <thead className="bg-neutral-50 dark:bg-neutral-900 text-neutral-500 text-[11px]">
                    <tr>
                      <th className="p-2 font-medium">Action</th>
                      <th className="p-2 font-medium">Responsable</th>
                      <th className="p-2 font-medium">Échéance</th>
                      <th className="p-2 font-medium">Priorité</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-neutral-700 dark:text-neutral-300">
                    {meeting.recommendations.map((rec, i) => (
                      <tr key={i}>
                        <td className="p-2 font-medium">{rec.recommendation}</td>
                        <td className="p-2 whitespace-nowrap text-neutral-500">{rec.responsible || '—'}</td>
                        <td className="p-2 whitespace-nowrap font-mono tabular-nums text-neutral-500">{rec.due_date || '—'}</td>
                        <td className="p-2 whitespace-nowrap">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                            rec.priority === 'P1' ? 'bg-red-50 text-red-700' : 'bg-neutral-100 text-neutral-700'
                          }`}>
                            {rec.priority || 'P2'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Amendments if CASEM */}
            {meeting.amendments && meeting.amendments.length > 0 && (
              <div className="space-y-3 pt-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-white border-b border-neutral-100 dark:border-neutral-800 pb-1">
                  4. Registre des Amendements
                </h2>
                <div className="space-y-2">
                  {meeting.amendments.map((a, i) => (
                    <div key={i} className="p-3 rounded bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-200/80 dark:border-neutral-800 text-xs space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>Amendement #{a.number || i + 1} — {a.category}</span>
                        <span className="text-indigo-600 dark:text-indigo-400 font-mono text-[10px]">
                          {a.priority || 'P1'}
                        </span>
                      </div>
                      <p className="text-neutral-600 dark:text-neutral-400">Objet : {a.issue}</p>
                      <p className="text-neutral-800 dark:text-neutral-200 font-medium">Décision : {a.decision}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sign-off box */}
            <div className="pt-8 border-t border-neutral-200 dark:border-neutral-800 flex justify-between text-xs text-neutral-500">
              <div>
                <p>Le Président de Séance</p>
                <p className="font-semibold text-neutral-800 dark:text-neutral-200 mt-6">
                  {meeting.president || meeting.organizer || 'Carlos Simpore'}
                </p>
              </div>
              <div className="text-right">
                <p>La Secrétaire de Séance</p>
                <p className="font-semibold text-neutral-800 dark:text-neutral-200 mt-6">
                  {meeting.secretary || 'Éléonore Vance'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
