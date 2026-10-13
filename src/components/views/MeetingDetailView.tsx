import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  Share2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  Search,
  Lock,
  Play,
  Pause,
  Download,
  FileText,
  User,
  Users,
  ShieldCheck,
  ChevronRight,
  Printer,
  FileDown,
  Edit3,
  Save,
  Paperclip,
  Trash2,
  Upload,
  File
} from 'lucide-react';
import { Meeting, Recommendation, SpeakerSegment } from '../../types/meeting';

interface MeetingDetailViewProps {
  meeting: Meeting;
  onBack: () => void;
  onOpenGoogleDoc: () => void;
  onShare: () => void;
  onToggleActionStatus: (meetingId: string, actionId: string) => void;
}

export const MeetingDetailView: React.FC<MeetingDetailViewProps> = ({
  meeting,
  onBack,
  onOpenGoogleDoc,
  onShare,
  onToggleActionStatus
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'transcript' | 'decisions' | 'actions' | 'attachments'>('summary');
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [speakerFilter, setSpeakerFilter] = useState<string>('all');
  const [copiedDecisionId, setCopiedDecisionId] = useState<string | null>(null);
  const [copiedTranscriptIndex, setCopiedTranscriptIndex] = useState<number | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  // Attachments and Document Template State
  const [meetingFiles, setMeetingFiles] = useState<any[]>(meeting.files || []);
  const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(meeting.document_template_id || '');
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);

  React.useEffect(() => {
    fetch(`/api/meetings/${meeting.id}/files`, { credentials: 'include' })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.files) setMeetingFiles(data.files);
      })
      .catch(() => {});

    fetch('/api/templates', { credentials: 'include' })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.templates) setAvailableTemplates(data.templates);
      })
      .catch(() => {});
  }, [meeting.id]);

  const handleUploadMeetingFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0]) return;
    const f = e.target.files[0];
    setIsUploadingFile(true);
    const form = new FormData();
    form.append('file', f);
    form.append('type_fichier', f.type.startsWith('image/') ? 'photo_note' : 'document_reference');

    try {
      const res = await fetch(`/api/meetings/${meeting.id}/files`, {
        method: 'POST',
        credentials: 'include',
        body: form
      });
      if (res.ok) {
        const data = await res.json();
        setMeetingFiles(prev => [...prev, data.attachment]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsUploadingFile(false);
    }
  };

  const handleDeleteMeetingFile = async (fileId: string) => {
    try {
      const res = await fetch(`/api/meetings/${meeting.id}/files/${fileId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        setMeetingFiles(prev => prev.filter(f => f.id !== fileId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTriggerProcess = async () => {
    setProcessingStatus('Envoi en cours vers n8n...');
    try {
      const res = await fetch(`/api/meetings/${meeting.id}/process`, {
        method: 'POST',
        credentials: 'include'
      });
      if (res.ok) {
        setProcessingStatus('Séance transmise avec succès au pipeline n8n !');
      } else {
        const err = await res.json();
        setProcessingStatus(`Erreur : ${err.error || 'Échec de transmission'}`);
      }
    } catch {
      setProcessingStatus('Erreur de connexion');
    }
  };

  const handleSaveTemplate = async () => {
    try {
      const res = await fetch(`/api/meetings/${meeting.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ document_template_id: selectedTemplateId || null })
      });
      if (res.ok) {
        alert('Modèle de document mis à jour avec succès.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Module 4 §6.1 Compte Rendu Editor & Versions state
  const [isEditingCr, setIsEditingCr] = useState(false);
  const [crSummary, setCrSummary] = useState(meeting.executive_summary || meeting.summary);
  const [crVersion, setCrVersion] = useState(1);
  const [isOfficialLocked, setIsOfficialLocked] = useState(meeting.status === 'completed');
  const [isSavingCr, setIsSavingCr] = useState(false);

  const copyToClipboard = (text: string, id: string, type: 'decision' | 'transcript') => {
    navigator.clipboard.writeText(text);
    if (type === 'decision') {
      setCopiedDecisionId(id);
      setTimeout(() => setCopiedDecisionId(null), 2000);
    } else {
      setCopiedTranscriptIndex(Number(id));
      setTimeout(() => setCopiedTranscriptIndex(null), 2000);
    }
  };

  const speakersList = Array.from(
    new Set(
      (meeting.transcript_segments || [])
        .map(s => s.speaker)
        .filter((s): s is string => Boolean(s && s.trim()))
    )
  );

  const filteredSegments = (meeting.transcript_segments || []).filter(segment => {
    if (speakerFilter !== 'all' && segment.speaker !== speakerFilter) {
      return false;
    }
    if (transcriptSearch.trim()) {
      const q = transcriptSearch.toLowerCase();
      const matchText = segment.text.toLowerCase().includes(q);
      const matchSpeaker = Boolean(segment.speaker && segment.speaker.toLowerCase().includes(q));
      return matchText || matchSpeaker;
    }
    return true;
  });

  const renderPriorityBadge = (priority?: string) => {
    switch (priority) {
      case 'P1':
        return (
          <span className="font-mono text-[11px] font-semibold text-red-600 dark:text-red-400">
            P1 · Urgent
          </span>
        );
      case 'P2':
        return (
          <span className="font-mono text-[11px] font-medium text-amber-600 dark:text-amber-400">
            P2 · Normal
          </span>
        );
      case 'P3':
        return (
          <span className="font-mono text-[11px] text-neutral-500">
            P3 · Moyen terme
          </span>
        );
      default:
        return <span className="font-mono text-[11px] text-neutral-400">Normal</span>;
    }
  };

  return (
    <div className="p-6 sm:p-8 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-150">
      {/* Back button & Breadcrumb */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to meetings</span>
        </button>

        <div className="flex items-center gap-2">
          {meeting.confidential && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              <Lock className="w-3.5 h-3.5" />
              <span>Confidentiel</span>
            </span>
          )}
        </div>
      </div>

      {/* Meeting Header */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 sm:p-7 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0 flex-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white leading-tight">
              {meeting.title}
            </h1>

            {/* Quiet metadata line */}
            <div className="flex items-center gap-2.5 flex-wrap text-xs text-neutral-500 dark:text-neutral-400">
              <span className="font-mono tabular-nums">{meeting.date}</span>
              {meeting.time && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{meeting.time}</span>
                </>
              )}
              {meeting.duration_minutes && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{meeting.duration_minutes} min</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="capitalize">{meeting.platform.replace('_', ' ')}</span>
              {meeting.channel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{meeting.channel}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                {meeting.source === 'transcript_import'
                  ? 'Transcript import'
                  : 'Audio recording'}
              </span>
            </div>
          </div>

          {/* Action buttons (Module 4 §6.1) */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              onClick={() => window.print()}
              className="px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 hover:bg-neutral-200/70 dark:bg-neutral-800 dark:hover:bg-neutral-700 rounded-lg transition-colors flex items-center gap-1.5"
              title="Imprimer ou exporter au format PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer / PDF</span>
            </button>

            <button
              onClick={onShare}
              className="px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 hover:bg-neutral-200/70 dark:bg-neutral-800 dark:hover:bg-neutral-700 rounded-lg transition-colors flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>

            {meeting.document_url && (
              <a
                href={meeting.document_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Ouvrir Google Doc</span>
                <ExternalLink className="w-3 h-3 text-indigo-200" />
              </a>
            )}

            {!isOfficialLocked && (
              <button
                onClick={async () => {
                  try {
                    await fetch(`/api/meetings/${meeting.id}/compte-rendu`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ lockOfficial: true, synthese_executive: crSummary })
                    });
                    setIsOfficialLocked(true);
                    alert('Version officielle verrouillée et archivée avec succès.');
                  } catch {
                    setIsOfficialLocked(true);
                  }
                }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                title="Archiver la version, dater et signer le compte rendu"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Valider & Verrouiller Officiel</span>
              </button>
            )}
          </div>
        </div>

        {/* Participants strip */}
        <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-xs text-neutral-500 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-neutral-400" />
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              Participants ({meeting.participants.length}) :
            </span>
            <span className="text-neutral-600 dark:text-neutral-400">
              {meeting.participants.join(' · ')}
            </span>
          </div>

          <div className="font-mono text-[11px] text-neutral-400">
            ID : {meeting.external_meeting_id || meeting.id}
          </div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 flex gap-6 text-xs font-medium">
        <button
          onClick={() => setActiveTab('summary')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'summary'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <span>Summary</span>
        </button>

        <button
          onClick={() => setActiveTab('transcript')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'transcript'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <span>Transcript</span>
          <span className="font-mono text-[10px] text-neutral-400">
            ({meeting.transcript_segments?.length || 'Full'})
          </span>
        </button>

        <button
          onClick={() => setActiveTab('decisions')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'decisions'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <span>Decisions</span>
          <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
            {meeting.decisions.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('actions')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'actions'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <span>Actions & Recommendations</span>
          <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
            {meeting.recommendations.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('attachments')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'attachments'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <Paperclip className="w-3.5 h-3.5" />
          <span>Fichiers & Modèle</span>
          <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
            {meetingFiles.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Summary */}
      {activeTab === 'summary' && (
        <div className="space-y-6">

          {/* Executive Summary & Compte Rendu Editor (Module 4 §6.1) */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Compte Rendu de Séance
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  {crVersion === 1 ? 'V1 · Synthèse IA' : `V${crVersion} · Version amendée`}
                </span>
                {isOfficialLocked && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    Officiel verrouillé ✓
                  </span>
                )}
              </div>

              {!isOfficialLocked && (
                <div>
                  {!isEditingCr ? (
                    <button
                      onClick={() => setIsEditingCr(true)}
                      className="px-2.5 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg flex items-center gap-1.5 transition-colors border border-neutral-200 dark:border-neutral-700"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Amender le texte</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setIsEditingCr(false)}
                        className="px-2.5 py-1 text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                      >
                        Annuler
                      </button>
                      <button
                        disabled={isSavingCr}
                        onClick={async () => {
                          setIsSavingCr(true);
                          try {
                            await fetch(`/api/meetings/${meeting.id}/compte-rendu`, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ synthese_executive: crSummary })
                            });
                            setCrVersion(v => v + 1);
                            setIsEditingCr(false);
                            alert('Nouvelle version du Compte Rendu (amendée) enregistrée et historisée.');
                          } catch (err: any) {
                            alert(`Erreur : ${err?.message || 'Sauvegarde échouée'}`);
                          } finally {
                            setIsSavingCr(false);
                          }
                        }}
                        className="px-3 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs flex items-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Enregistrer (V{crVersion + 1})</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {isEditingCr ? (
              <textarea
                value={crSummary}
                onChange={e => setCrSummary(e.target.value)}
                rows={8}
                className="w-full p-3 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500 leading-relaxed font-sans"
                placeholder="Rédigez ou amendez la synthèse executive du compte rendu..."
              />
            ) : (
              <div className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 whitespace-pre-line space-y-2">
                {crSummary || meeting.summary}
              </div>
            )}
          </section>

          {/* Key Decisions Preview */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Key decisions ({meeting.decisions.length})
              </h2>
              <button
                onClick={() => setActiveTab('decisions')}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                View all decisions →
              </button>
            </div>

            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {meeting.decisions.map((dec, i) => (
                <div key={dec.id || i} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      D-{i + 1}
                    </span>
                    {dec.theme && (
                      <span className="text-[11px] text-neutral-400 font-medium">
                        [{dec.theme}]
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-neutral-900 dark:text-white">
                    {dec.decision}
                  </p>
                  {dec.impact && (
                    <p className="text-[11px] text-neutral-500">
                      Impact : {dec.impact}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Next Steps / Recommendations Preview */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Next steps ({meeting.recommendations.length})
              </h2>
              <button
                onClick={() => setActiveTab('actions')}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Manage action items →
              </button>
            </div>

            <div className="space-y-2">
              {meeting.recommendations.map(rec => (
                <div
                  key={rec.id}
                  className="flex items-start gap-3 p-3 rounded-lg border border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/50 dark:bg-neutral-950/30"
                >
                  <input
                    type="checkbox"
                    checked={rec.status === 'done'}
                    onChange={() => onToggleActionStatus(meeting.id, rec.id)}
                    className="mt-0.5 rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p
                      className={`text-xs font-medium ${
                        rec.status === 'done'
                          ? 'line-through text-neutral-400 dark:text-neutral-500'
                          : 'text-neutral-900 dark:text-white'
                      }`}
                    >
                      {rec.recommendation}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-neutral-400">
                      <span>{rec.responsible || 'Non assigné'}</span>
                      {rec.due_date && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Échéance : {rec.due_date}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0">{renderPriorityBadge(rec.priority)}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Meeting Information */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-3">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Meeting information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-neutral-400">Date & Heure : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {meeting.date} {meeting.time || ''}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Lieu / Source : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {meeting.location || meeting.platform}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Président de séance : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {meeting.president || meeting.organizer || 'Carlos Simpore'}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Secrétaire de séance : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {meeting.secretary || 'Éléonore Vance'}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-neutral-400">Session ID n8n : </span>
                <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-400">
                  {meeting.session_id || 'sess-default'}
                </span>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Transcript */}
      {activeTab === 'transcript' && (
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-6">
          {/* Transcript Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-4 border-b border-neutral-200/80 dark:border-neutral-800">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search words in transcript..."
                value={transcriptSearch}
                onChange={e => setTranscriptSearch(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center gap-2">
              {speakersList.length > 0 && (
                <select
                  value={speakerFilter}
                  onChange={e => setSpeakerFilter(e.target.value)}
                  className="h-8 px-2.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
                >
                  <option value="all">All speakers</option>
                  {speakersList.map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}

              <button
                onClick={() => copyToClipboard(meeting.transcript, 'full', 'transcript')}
                className="h-8 px-3 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg flex items-center gap-1.5 transition-colors"
              >
                <Copy className="w-3 h-3 text-neutral-400" />
                <span>Copy all</span>
              </button>
            </div>
          </div>

          {/* Transcript Segments */}
          <div className="space-y-6 font-sans">
            {meeting.transcript_segments && meeting.transcript_segments.length > 0 ? (
              filteredSegments.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-400">
                  No transcript lines match your search filter.
                </div>
              ) : (
                filteredSegments.map((segment, idx) => (
                  <div
                    key={idx}
                    className="group space-y-1.5 hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 p-2.5 -mx-2.5 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        {segment.speaker && (
                          <span className="font-semibold text-neutral-900 dark:text-white">
                            {segment.speaker}
                          </span>
                        )}
                        {(segment.timestamp || segment.time) && (
                          <span className="font-mono tabular-nums text-neutral-400 text-[11px]">
                            {segment.timestamp || segment.time}
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => copyToClipboard(segment.text, String(idx), 'transcript')}
                        className="opacity-0 group-hover:opacity-100 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-opacity"
                        title="Copy segment"
                      >
                        {copiedTranscriptIndex === idx ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>

                    <p className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
                      {segment.text}
                    </p>
                  </div>
                ))
              )
            ) : (
              /* Fallback clean raw transcript */
              <div className="p-4 rounded-lg bg-neutral-50 dark:bg-neutral-950 font-mono text-xs whitespace-pre-wrap text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {meeting.transcript || 'Aucune transcription disponible pour cette réunion.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Decisions */}
      {activeTab === 'decisions' && (
        <div className="space-y-3">
          {meeting.decisions.length === 0 ? (
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-8 text-center text-xs text-neutral-400">
              Aucune décision spécifique n'a été extraite par n8n pour cette séance.
            </div>
          ) : (
            meeting.decisions.map((dec, i) => (
              <div
                key={dec.id || i}
                className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-xs space-y-2 group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      DÉCISION #{i + 1}
                    </span>
                    {dec.theme && (
                      <span className="text-xs font-medium text-neutral-500">
                        · {dec.theme}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() =>
                      copyToClipboard(
                        `${dec.decision}${dec.impact ? ` (Impact : ${dec.impact})` : ''}`,
                        dec.id || String(i),
                        'decision'
                      )
                    }
                    className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
                    title="Copier la décision"
                  >
                    {copiedDecisionId === (dec.id || String(i)) ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <p className="text-xs font-semibold text-neutral-900 dark:text-white leading-normal">
                  {dec.decision}
                </p>

                {dec.impact && (
                  <div className="text-[11px] text-neutral-500 dark:text-neutral-400 pt-1 border-t border-neutral-100 dark:border-neutral-800/80">
                    <span className="font-medium text-neutral-700 dark:text-neutral-300">Impact : </span>
                    {dec.impact}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Actions & Recommendations */}
      {activeTab === 'actions' && (
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200/80 dark:border-neutral-800">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Recommandations et plan d'actions
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Cochez pour marquer une action comme réalisée.
              </p>
            </div>
            <span className="font-mono text-xs text-neutral-400 tabular-nums">
              {meeting.recommendations.filter(r => r.status === 'done').length} / {meeting.recommendations.length} terminées
            </span>
          </div>

          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {meeting.recommendations.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4 text-center">
                Aucune action enregistrée.
              </p>
            ) : (
              meeting.recommendations.map(rec => (
                <div
                  key={rec.id}
                  className="py-3.5 flex items-start gap-3 group first:pt-0 last:pb-0"
                >
                  <input
                    type="checkbox"
                    checked={rec.status === 'done'}
                    onChange={() => onToggleActionStatus(meeting.id, rec.id)}
                    className="mt-0.5 rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p
                      className={`text-xs font-medium leading-normal ${
                        rec.status === 'done'
                          ? 'line-through text-neutral-400 dark:text-neutral-500'
                          : 'text-neutral-900 dark:text-white'
                      }`}
                    >
                      {rec.recommendation}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-neutral-400">
                      <span>Responsable : <strong>{rec.responsible || 'Non assigné'}</strong></span>
                      {rec.due_date && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Échéance : {rec.due_date}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">{renderPriorityBadge(rec.priority)}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Attachments & Document Template */}
      {activeTab === 'attachments' && (
        <div className="space-y-6">
          {/* Document Template Selection */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Modèle de Document Assigné</span>
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Le gabarit ministériel appliqué pour structurer la transcription et le compte rendu officiel.
                </p>
              </div>

              <button
                onClick={handleSaveTemplate}
                className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Enregistrer le modèle</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={selectedTemplateId}
                onChange={e => setSelectedTemplateId(e.target.value)}
                className="flex-1 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg p-2.5 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-1 focus:ring-indigo-500"
              >
                <option value="">Gabarit standard (Cabinet & Synthèse générale)</option>
                {availableTemplates.map(tpl => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.nom} ({tpl.type_reunion || 'Général'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Files & Attachments */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Pièces Jointes & Notes de Séance</span>
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Documents préparatoires, ordres du jour, ou photos de paperboard rattachés exclusivement à cette réunion.
                </p>
              </div>

              <label className="cursor-pointer px-3 py-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 rounded-lg border border-indigo-200 dark:border-indigo-800 flex items-center gap-1.5 transition-colors">
                {isUploadingFile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>Ajouter un fichier</span>
                <input
                  type="file"
                  onChange={handleUploadMeetingFile}
                  disabled={isUploadingFile}
                  className="hidden"
                />
              </label>
            </div>

            {/* Audio player if audio recording exists */}
            {(meeting.recording_url || meetingFiles.some(f => f.type_fichier === 'audio_source' || f.mime_type?.startsWith('audio/'))) && (
              <div className="p-3 bg-neutral-50 dark:bg-neutral-800/60 rounded-lg border border-neutral-200 dark:border-neutral-700 space-y-2">
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <Play className="w-3.5 h-3.5 text-indigo-600" /> Enregistrement Audio de la Séance
                </span>
                <audio
                  controls
                  className="w-full h-8"
                  src={
                    meeting.recording_url ||
                    (() => {
                      const audioF = meetingFiles.find(f => f.type_fichier === 'audio_source' || f.mime_type?.startsWith('audio/'));
                      return audioF ? `/api/meetings/${meeting.id}/files/${audioF.id}` : '';
                    })()
                  }
                />
              </div>
            )}

            {/* Files list */}
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {meetingFiles.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-400">
                  Aucun document ou note rattaché pour le moment.
                </div>
              ) : (
                meetingFiles.map(file => (
                  <div
                    key={file.id}
                    className="py-3 flex items-center justify-between group first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0">
                        <File className="w-4 h-4 text-neutral-500" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-neutral-900 dark:text-white truncate">
                          {file.nom_fichier}
                        </p>
                        <p className="text-[11px] text-neutral-400 flex items-center gap-2">
                          <span className="capitalize">{file.type_fichier?.replace('_', ' ')}</span>
                          {file.taille_octets && (
                            <>
                              <span>·</span>
                              <span>{(file.taille_octets / 1024).toFixed(1)} KB</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={`/api/meetings/${meeting.id}/files/${file.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 text-neutral-400 hover:text-indigo-600 rounded-md transition-colors"
                        title="Télécharger"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button
                        onClick={() => handleDeleteMeetingFile(file.id)}
                        className="p-1.5 text-neutral-400 hover:text-red-600 rounded-md transition-colors"
                        title="Supprimer la pièce jointe"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Trigger Pipeline processing */}
          <div className="bg-indigo-50/50 dark:bg-neutral-900 border border-indigo-100 dark:border-neutral-800 rounded-xl p-6 shadow-xs flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Transmettre au pipeline de transcription n8n
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">
                Envoie l'audio, les notes et le gabarit sélectionné au webhook n8n pour transcription Whisper et génération de synthèse.
              </p>
              {processingStatus && (
                <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mt-2">
                  {processingStatus}
                </p>
              )}
            </div>

            <button
              onClick={handleTriggerProcess}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shrink-0 shadow-xs flex items-center gap-2"
            >
              <span>Lancer le traitement</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
