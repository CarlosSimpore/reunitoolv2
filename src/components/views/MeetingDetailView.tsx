import React, { useState, useEffect, useRef } from 'react';
import { mutateWorkspaceJson } from '../../lib/workspace-mutations';
import { filterTranscript, timestampSeconds } from '../../lib/transcript';
import { meetingRepository } from '../../services/meeting-repository';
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
  Download,
  FileText,
  User,
  Users,
  ShieldCheck,
  ChevronRight,
  Printer,
  Edit3,
  Save,
  Columns,
  Paperclip,
  Trash2,
  Upload,
  File,
  History,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Layers,
  ListTodo
} from 'lucide-react';
import {
  Meeting,
  Recommendation,
  TranscriptSegment,
  AuditEvent,
  getMeetingStatusLabel,
  getMeetingStatusBadgeClass
} from '../../types/meeting';

interface MeetingDetailViewProps {
  meeting: Meeting;
  onBack: () => void;
  onMeetingChanged?: () => void;
  onOpenGoogleDoc: () => void;
  onShare: () => void;
  onToggleActionStatus: (meetingId: string, actionId: string) => void;
}

type DetailTab = 'overview' | 'cr' | 'transcript' | 'decisions' | 'actions' | 'attachments' | 'history';

function getAuditEventBadge(type: string) {
  switch (type) {
    case 'meeting_created':
      return { label: 'Création', color: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border-blue-200 dark:border-blue-800' };
    case 'audio_added':
      return { label: 'Audio', color: 'bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border-purple-200 dark:border-purple-800' };
    case 'attachment_added':
    case 'attachment_updated':
    case 'attachment_deleted':
      return { label: 'Pièce jointe', color: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800' };
    case 'processing_started':
      return { label: 'Traitement IA', color: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' };
    case 'ai_result_received':
      return { label: 'Résultats IA', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' };
    case 'cr_edited':
      return { label: 'Compte rendu', color: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800' };
    case 'cr_validated':
      return { label: 'Validation officielle', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' };
    case 'template_changed':
      return { label: 'Gabarit', color: 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700' };
    case 'action_updated':
      return { label: 'Action', color: 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300 border-orange-200 dark:border-orange-800' };
    default:
      return { label: type, color: 'bg-neutral-50 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700' };
  }
}

export const MeetingDetailView: React.FC<MeetingDetailViewProps> = ({
  meeting,
  onBack,
  onMeetingChanged,
  onOpenGoogleDoc,
  onShare,
  onToggleActionStatus
}) => {
  const isDemoMode = import.meta.env.VITE_DATA_MODE === 'demo';
  const [mutationError, setMutationError] = useState<string | null>(null);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const [mutationMessage, setMutationMessage] = useState<string | null>(null);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');

  useEffect(() => { if (mutationError) feedbackRef.current?.scrollIntoView({ block: 'nearest' }); }, [mutationError]);

  // Search & Filters
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [speakerFilter, setSpeakerFilter] = useState<string>('all');
  const [copiedDecisionId, setCopiedDecisionId] = useState<string | null>(null);
  const [copiedTranscriptIndex, setCopiedTranscriptIndex] = useState<number | null>(null);

  // Attachments and Document Template State
  const [meetingFiles, setMeetingFiles] = useState<any[]>(meeting.files || []);
  const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(meeting.document_template_id || '');
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<'photo_note' | 'document_reference' | 'agenda' | 'presentation'>('document_reference');

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);

  // Agenda / Ordre du jour
  const [ordreDuJour, setOrdreDuJour] = useState(meeting.ordre_du_jour || '');
  const [isEditingAgenda, setIsEditingAgenda] = useState(false);
  const [isSavingAgenda, setIsSavingAgenda] = useState(false);

  // Compte Rendu Editor & Versions
  const [isEditingCr, setIsEditingCr] = useState(false);
  const [crSummary, setCrSummary] = useState(meeting.executive_summary || meeting.summary || '');
  const [crVersion, setCrVersion] = useState<number | null>(meeting.compte_rendu_version ?? null);
  const savedCr = useRef(meeting.executive_summary || meeting.summary || '');
  const savedAgenda = useRef(meeting.ordre_du_jour || '');
  const [isOfficialLocked, setIsOfficialLocked] = useState(meeting.statut === 'VALIDE');
  const [isSavingCr, setIsSavingCr] = useState(false);
  const [showSplitView, setShowSplitView] = useState(Boolean(meeting.transcript?.trim() || meeting.transcript_segments?.some(segment => segment.text?.trim())));

  // Audio player ref & seeking
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const seekToTimestamp = (timestampOrSeconds: string | number) => {
    if (!audioRef.current) return;
    const sec = timestampSeconds(timestampOrSeconds);
    if (sec === null) return;
    audioRef.current.currentTime = sec;
    audioRef.current.play().catch(() => {});
  };

  // Actions list
  const [actionsList, setActionsList] = useState<Recommendation[]>(meeting.recommendations || []);

  // Audit Events
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  const fetchAuditEvents = async () => {
    if (isDemoMode) return;
    setAuditError(null);
    setIsLoadingAudit(true);
    try {
      const res = await fetch(`/api/meetings/${meeting.id}/audit`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setAuditEvents(data.events || []);
      } else { throw new Error('Impossible de charger l’historique de cette séance.'); }
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Historique indisponible.');
    } finally {
      setIsLoadingAudit(false);
    }
  };

  useEffect(() => {
    if (isDemoMode) return;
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

    fetchAuditEvents();
  }, [meeting.id]);

  useEffect(() => {
    setActionsList(meeting.recommendations || []);
  }, [meeting.recommendations]);

  const hasAudio = Boolean(
    meeting.recording_url ||
    meetingFiles.some(f => f.type_fichier === 'audio_source' || f.type_fichier === 'audio' || f.mime_type?.startsWith('audio/'))
  );

  const audioFile = meetingFiles.find(f => f.type_fichier === 'audio_source' || f.type_fichier === 'audio' || f.mime_type?.startsWith('audio/'));
  const audioSrc = meeting.recording_url || (audioFile ? `/api/meetings/${meeting.id}/files/${audioFile.id}/download` : null);

  const currentTemplate = availableTemplates.find(t => t.id === selectedTemplateId) || (meeting.template?.id ? availableTemplates.find(t => t.id === meeting.template?.id) : null);
  const assignedTemplateName = currentTemplate
    ? `${currentTemplate.nom || currentTemplate.name}${currentTemplate.version ? ` — version ${currentTemplate.version}` : ''}`
    : (meeting.template?.name ? `${meeting.template.name}` : 'Aucun modèle sélectionné');

  const handleUploadMeetingFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setMutationError(null);
    if (isDemoMode) { setMutationMessage('L’ajout de fichiers réels est disponible dans votre espace connecté.'); return; }
    if (!e.target.files || !e.target.files[0]) return;
    const f = e.target.files[0];
    setIsUploadingFile(true);
    const form = new FormData();
    form.append('file', f);
    form.append('type_fichier', uploadCategory);
    // Security preference: only audio and photos default to true; documents default to false
    form.append('inclure_ia', uploadCategory === 'photo_note' ? 'true' : 'false');

    try {
      const res = await fetch(`/api/meetings/${meeting.id}/files`, {
        method: 'POST',
        credentials: 'include',
        body: form
      });
      if (res.ok) {
        const data = await res.json();
        setMeetingFiles(prev => [...prev, data.attachment]);
        fetchAuditEvents();
      } else { throw new Error('Le fichier n’a pas été ajouté. Réessayez.'); }
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Le fichier n’a pas été ajouté.');
    } finally {
      setIsUploadingFile(false);
    }
  };

  const handleToggleIncludeIa = async (fileId: string, currentVal?: boolean) => {
    if (isDemoMode) { setMutationMessage('La sélection de sources réelles est disponible dans votre espace connecté.'); return; }
    setMutationError(null);
    const newVal = currentVal === false ? true : false;
    try {
      const res = await fetch(`/api/meetings/${meeting.id}/files/${fileId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ inclure_ia: newVal })
      });
      if (res.ok) {
        setMeetingFiles(prev =>
          prev.map(f => (f.id === fileId ? { ...f, inclure_ia: newVal } : f))
        );
        fetchAuditEvents();
      } else { throw new Error('La sélection du fichier n’a pas été enregistrée.'); }
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Le fichier n’a pas été modifié.');
    }
  };

  const handleDeleteMeetingFile = async (fileId: string) => {
    if (isDemoMode) { setMutationMessage('Les pièces jointes de ce dossier sont des exemples.'); return; }
    setMutationError(null);
    if (!confirm('Supprimer cette pièce jointe ?')) return;
    try {
      const res = await fetch(`/api/meetings/${meeting.id}/files/${fileId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (res.ok) {
        setMeetingFiles(prev => prev.filter(f => f.id !== fileId));
        fetchAuditEvents();
      } else { throw new Error('La suppression du fichier a échoué.'); }
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Le fichier n’a pas été supprimé.');
    }
  };

  const handleTriggerProcess = async () => {
    if (isDemoMode) { setProcessingStatus('Le traitement de sources réelles est disponible dans votre espace connecté.'); return; }
    if (!hasAudio) {
      setMutationError('Ajoutez un enregistrement audio à ce dossier avant de lancer le traitement.');
      return;
    }
    setIsProcessing(true);
    setProcessingStatus('Transmission de la séance au traitement IA...');
    try {
      const res = await fetch(`/api/meetings/${meeting.id}/process`, {
        method: 'POST',
        credentials: 'include'
      });
      if (res.ok) {
        setProcessingStatus('Séance transmise avec succès au traitement IA. Les résultats seront consolidés automatiquement.');
        fetchAuditEvents();
      } else {
        const err = await res.json();
        setProcessingStatus(`Erreur : ${err.error || 'Échec de transmission'}`);
      }
    } catch {
      setProcessingStatus('Erreur de connexion lors du traitement');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveTemplate = async () => {
    setMutationError(null); setMutationMessage(null);
    try {
      if (isDemoMode) await meetingRepository.update(meeting.id, { document_template_id: selectedTemplateId || undefined });
      else await mutateWorkspaceJson(`/api/meetings/${meeting.id}`, { document_template_id: selectedTemplateId || null });
      onMeetingChanged?.();
      setMutationMessage(isDemoMode ? 'Modèle modifié dans cette démonstration.' : 'Modèle de document enregistré.');
      fetchAuditEvents();
    } catch (error) { setMutationError(error instanceof Error ? error.message : 'Le modèle n’a pas été enregistré.'); }
  };

  const handleSaveAgenda = async () => {
    setIsSavingAgenda(true); setMutationError(null); setMutationMessage(null);
    try {
      if (isDemoMode) await meetingRepository.update(meeting.id, { ordre_du_jour: ordreDuJour });
      else await mutateWorkspaceJson(`/api/meetings/${meeting.id}`, { ordre_du_jour: ordreDuJour });
      onMeetingChanged?.();
      savedAgenda.current = ordreDuJour;
      setIsEditingAgenda(false);
      setMutationMessage('Ordre du jour enregistré.');
      fetchAuditEvents();
    } catch (error) { setMutationError(error instanceof Error ? error.message : 'L’ordre du jour n’a pas été enregistré.'); }
    finally { setIsSavingAgenda(false); }
  };

  const handleToggleAction = async (actionId: string, currentStatus?: string) => {
    if (pendingActionId) return;
    const nextStatus = currentStatus === 'done' ? 'todo' : 'done';
    setPendingActionId(actionId); setMutationError(null); setMutationMessage(null);
    try {
      if (!isDemoMode) await mutateWorkspaceJson(`/api/meetings/${meeting.id}/actions/${actionId}`, { statut: nextStatus === 'done' ? 'TERMINE' : 'A_FAIRE' });
      await onToggleActionStatus(meeting.id, actionId);
      setActionsList(prev => prev.map(action => action.id === actionId ? { ...action, status: nextStatus } : action));
      setMutationMessage(isDemoMode ? 'Action modifiée dans cette démonstration.' : 'État de l’action enregistré.');
      fetchAuditEvents();
    } catch (error) { setMutationError(error instanceof Error ? error.message : 'L’action n’a pas été modifiée.'); }
    finally { setPendingActionId(null); }
  };

  const saveCompteRendu = async (lockOfficial = false) => {
    if (isSavingCr) return;
    setIsSavingCr(true); setMutationError(null); setMutationMessage(null);
    try {
      if (isDemoMode) {
        await meetingRepository.update(meeting.id, { summary: crSummary, executive_summary: crSummary, ...(lockOfficial ? { statut: 'VALIDE' } : {}) });
      } else {
        const result = await mutateWorkspaceJson<{ compte_rendu?: { version?: number } }>(`/api/meetings/${meeting.id}/compte-rendu`, { synthese_executive: crSummary, lockOfficial });
        setCrVersion(typeof result?.compte_rendu?.version === 'number' ? result.compte_rendu.version : null);
      }
      onMeetingChanged?.();
      savedCr.current = crSummary;
      setIsEditingCr(false);
      if (lockOfficial) setIsOfficialLocked(true);
      setMutationMessage(isDemoMode ? (lockOfficial ? 'Validation simulée dans ce dossier fictif.' : 'Texte enregistré dans cette démonstration.') : (lockOfficial ? 'Compte rendu validé par le serveur.' : 'Nouvelle version enregistrée.'));
      fetchAuditEvents();
    } catch (error) { setMutationError(error instanceof Error ? error.message : 'Le compte rendu n’a pas été enregistré.'); }
    finally { setIsSavingCr(false); }
  };

  const copyToClipboard = async (text: string, id: string, type: 'decision' | 'transcript') => {
    try { await navigator.clipboard.writeText(text); } catch { setMutationError('La copie a échoué. Sélectionnez le texte pour le copier.'); return; }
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
      const q = transcriptSearch.trim().toLocaleLowerCase('fr');
      const matchText = segment.text.toLowerCase().includes(q);
      const matchSpeaker = Boolean(segment.speaker && segment.speaker.toLowerCase().includes(q));
      return matchText || matchSpeaker;
    }
    return true;
  });

  const renderPriorityBadge = (priority?: string) => {
    switch (priority) {
      case 'P1':
      case 'P1-Critique':
        return (
          <span className="font-mono text-[11px] font-semibold text-red-600 dark:text-red-400">
            P1 · Urgent
          </span>
        );
      case 'P2':
      case 'P2-Haute':
        return (
          <span className="font-mono text-[11px] font-medium text-amber-600 dark:text-amber-400">
            P2 · Normal
          </span>
        );
      case 'P3':
      case 'P3-Moyenne':
        return (
          <span className="font-mono text-[11px] text-neutral-500">
            P3 · Moyen terme
          </span>
        );
      default:
        return <span className="font-mono text-[11px] text-neutral-400">Normal</span>;
    }
  };

  const canonicalStatus = meeting.statut || meeting.status;
  const statusLabel = getMeetingStatusLabel(canonicalStatus);
  const statusBadgeClass = getMeetingStatusBadgeClass(canonicalStatus);

  return (
    <div className="p-6 sm:p-8 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-150">
      {isDemoMode && <p className="workspace-notice">Dossier fictif · Les modifications restent dans cette démonstration.</p>}
      {/* Back button & Confidentiality Warning */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour aux réunions</span>
        </button>

        <div className="flex items-center gap-2">
          {meeting.confidential && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-900">
              <Lock className="w-3 h-3" />
              <span>Séance Confidentielle</span>
            </span>
          )}
        </div>
      </div>

      {/* Prominent Confidentiality Banner if confidential */}
      {meeting.confidential && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-semibold shadow-xs">
          <Lock className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>Confidentiel · Accès restreint (Directeur de Cabinet & Super Administrateur)</span>
        </div>
      )}

      {/* Meeting Central Header Card */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 sm:p-7 shadow-xs space-y-5">
        <div className="workspace-dossier-head flex flex-col sm:items-start justify-between gap-4">
          <div className="space-y-2.5 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white leading-tight">
                {meeting.title}
              </h1>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusBadgeClass}`}>
                {statusLabel}
              </span>
            </div>

            {/* Clear metadata line */}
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
              <span className="capitalize">{meeting.platform?.replace('_', ' ') || 'Plateforme'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-neutral-700 dark:text-neutral-300">
                Modèle : {assignedTemplateName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-neutral-600 dark:text-neutral-400">
                Organisateur : <strong>{meeting.organizer || meeting.president || 'Non renseigné'}</strong>
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Traiter la réunion button */}
            <button
              onClick={handleTriggerProcess}
              disabled={!hasAudio || isProcessing}
              title={hasAudio ? 'Lancer la transcription et l\'analyse automatique' : 'Aucun fichier audio rattaché à cette séance'}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors ${
                hasAudio
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                  : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500 cursor-not-allowed border border-neutral-200 dark:border-neutral-700'
              }`}
            >
              {isProcessing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Traiter par l'IA</span>
            </button>

            <button
              onClick={() => { setActiveTab('cr'); window.setTimeout(() => window.print(), 100); }}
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
              <span>Partager</span>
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
          </div>
        </div>

        {/* Processing notification banner if active */}
        {processingStatus && (
          <div role="status" className={processingStatus.startsWith('Erreur') ? 'workspace-error flex items-center gap-2' : 'workspace-notice flex items-center gap-2'}>
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{processingStatus}</span>
          </div>
        )}

        {/* Participants strip */}
        <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-xs text-neutral-500 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-neutral-400" />
            <span className="font-medium text-neutral-700 dark:text-neutral-300">
              Participants ({meeting.participants?.length || 0}) :
            </span>
            <span className="text-neutral-600 dark:text-neutral-400">
              {meeting.participants && meeting.participants.length > 0
                ? meeting.participants.join(' · ')
                : 'Aucun participant renseigné'}
            </span>
          </div>
        </div>
      </div>

      {/* Persistent Audio Player Banner across all tabs */}
      {audioSrc && (
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-3.5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 sticky top-4 z-10 backdrop-blur-md bg-white/95 dark:bg-neutral-900/95">
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 dark:bg-indigo-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Play className="w-4 h-4 ml-0.5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <span>Enregistrement Audio de la Séance</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500">Source audio</span>
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Cliquez sur un horodatage dans la transcription pour écouter l'intervention</p>
            </div>
          </div>
          <div className="w-full sm:flex-1 sm:max-w-md">
            <audio ref={audioRef} controls className="w-full h-8" src={audioSrc} />
          </div>
        </div>
      )}

      {/* 7 Canonical Tabs Navigation */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 flex gap-6 text-xs font-medium overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('overview')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'overview'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Vue d’ensemble</span>
        </button>

        <button
          onClick={() => setActiveTab('cr')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'cr'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Compte rendu</span>
        </button>

        <button
          onClick={() => setActiveTab('transcript')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'transcript'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <span>Transcription</span>
          <span className="font-mono text-[10px] text-neutral-400">
            ({meeting.transcript_segments?.length || (meeting.transcript ? 'Texte' : '0')})
          </span>
        </button>

        <button
          onClick={() => setActiveTab('decisions')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'decisions'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <span>Décisions</span>
          <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
            {meeting.decisions?.length || 0}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('actions')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'actions'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <ListTodo className="w-3.5 h-3.5" />
          <span>Actions</span>
          <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
            {actionsList.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('attachments')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'attachments'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <Paperclip className="w-3.5 h-3.5" />
          <span>Pièces jointes</span>
          <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
            {meetingFiles.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'history'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Historique</span>
          <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
            {auditEvents.length}
          </span>
        </button>
      </div>

      {mutationError && <p ref={feedbackRef} className="workspace-error" role="alert">{mutationError}</p>}
      {mutationMessage && <p className="workspace-notice" role="status">{mutationMessage}</p>}
      {/* TAB 1: VUE D'ENSEMBLE */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Ordre du jour (Agenda) */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Ordre du jour</span>
              </h2>
              <div>
                {!isEditingAgenda ? (
                  <button
                    onClick={() => setIsEditingAgenda(true)}
                    className="px-2.5 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg flex items-center gap-1.5 border border-neutral-200 dark:border-neutral-700 transition-colors"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Modifier</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => { setOrdreDuJour(savedAgenda.current); setIsEditingAgenda(false); }}
                      className="px-2.5 py-1 text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                    >
                      Annuler
                    </button>
                    <button
                      disabled={isSavingAgenda}
                      onClick={handleSaveAgenda}
                      className="px-3 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-1.5 shadow-xs"
                    >
                      <Save className="w-3 h-3" />
                      <span>Enregistrer</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {isEditingAgenda ? (
              <textarea
                aria-label="Ordre du jour de la séance" value={ordreDuJour}
                onChange={e => setOrdreDuJour(e.target.value)}
                rows={3}
                placeholder="Renseignez l'ordre du jour ou les points abordés..."
                className="w-full p-2.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
              />
            ) : (
              <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                {ordreDuJour || 'Aucun ordre du jour spécifié pour cette séance.'}
              </p>
            )}
          </section>

          {/* Synthèse exécutive preview */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Points saillants de la séance</span>
              </h2>
              <button
                onClick={() => setActiveTab('cr')}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
              >
                <span>Accéder au Compte Rendu complet</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <div className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 whitespace-pre-line">
              {crSummary || 'Le compte rendu est en attente de génération par le moteur de transcription.'}
            </div>
          </section>

          {/* Extraits Décisions & Actions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Décisions */}
            <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Décisions clés ({meeting.decisions?.length || 0})
                </h3>
                <button
                  onClick={() => setActiveTab('decisions')}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Voir tout →
                </button>
              </div>
              <div className="space-y-3 divide-y divide-neutral-100 dark:divide-neutral-800">
                {(meeting.decisions || []).slice(0, 3).map((dec, idx) => (
                  <div key={idx} className="pt-2 first:pt-0 space-y-1">
                    <span className="font-mono text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                      D-{idx + 1}
                    </span>
                    <p className="text-xs font-medium text-neutral-900 dark:text-white">
                      {dec.decision}
                    </p>
                  </div>
                ))}
                {(!meeting.decisions || meeting.decisions.length === 0) && (
                  <p className="text-xs text-neutral-400 py-3 text-center">Aucune décision extraite</p>
                )}
              </div>
            </section>

            {/* Actions */}
            <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Actions prioritaires ({actionsList.length})
                </h3>
                <button
                  onClick={() => setActiveTab('actions')}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Gérer les actions →
                </button>
              </div>
              <div className="space-y-2.5">
                {actionsList.slice(0, 3).map(rec => (
                  <div
                    key={rec.id}
                    className="flex items-start gap-2.5 p-2 rounded-lg bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-100 dark:border-neutral-800"
                  >
                    <input
                      type="checkbox"
                      checked={rec.status === 'done'}
                    disabled={pendingActionId !== null}
                    aria-label={`Marquer « ${rec.recommendation} » comme ${rec.status === 'done' ? 'à faire' : 'terminée'}`}
                      onChange={() => handleToggleAction(rec.id, rec.status)}
                      className="mt-0.5 rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-medium ${rec.status === 'done' ? 'line-through text-neutral-400' : 'text-neutral-900 dark:text-white'}`}>
                        {rec.recommendation}
                      </p>
                      <p className="text-[10px] text-neutral-400">
                        {rec.responsible || 'Non assigné'} {rec.due_date ? `· ${rec.due_date}` : ''}
                      </p>
                    </div>
                  </div>
                ))}
                {actionsList.length === 0 && (
                  <p className="text-xs text-neutral-400 py-3 text-center">Aucune action enregistrée</p>
                )}
              </div>
            </section>
          </div>

          {/* Fiche d'informations séance */}
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-3">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Informations de la séance
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-neutral-400">Date & Heure : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {meeting.date} {meeting.time || ''}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Lieu / Plateforme : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200 capitalize">
                  {meeting.location || meeting.platform?.replace('_', ' ')}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Organisateur : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {meeting.organizer || meeting.president || 'Non renseigné'}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Secrétaire de séance : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {meeting.secretary || 'Non renseigné'}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Gabarit officiel appliqué : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {assignedTemplateName}
                </span>
              </div>
              <div>
                <span className="text-neutral-400">Pièces jointes rattachées : </span>
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {meetingFiles.length} fichier(s)
                </span>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: COMPTE RENDU */}
      {activeTab === 'cr' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Compte Rendu de Séance
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  {crVersion ? `Version ${crVersion}` : isDemoMode ? 'Exemple de compte rendu' : 'Compte rendu de séance'}
                </span>
                {isOfficialLocked && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    {isDemoMode ? 'Validation simulée' : 'Compte rendu validé'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSplitView(v => !v)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors border ${
                    showSplitView
                      ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800 font-semibold'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 border-neutral-200 dark:border-neutral-700'
                  }`}
                  title="Afficher la transcription à côté du compte rendu"
                >
                  <Columns className="w-3.5 h-3.5" />
                  <span>{showSplitView ? 'Vue standard' : 'Vue bicolonne'}</span>
                </button>

                {!isOfficialLocked && (
                  <div className="flex items-center gap-2">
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
                          onClick={() => { setCrSummary(savedCr.current); setIsEditingCr(false); }}
                          className="px-2.5 py-1 text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                        >
                          Annuler
                        </button>
                        <button
                          disabled={isSavingCr}
                          onClick={() => saveCompteRendu()}
                          className="px-3 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs flex items-center gap-1.5"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Enregistrer le texte</span>
                        </button>
                      </div>
                    )}

                    <button
                      disabled={isSavingCr || !crSummary.trim()}
                      onClick={() => { if (confirm(isDemoMode ? 'Simuler la validation de ce dossier fictif ?' : 'Valider ce compte rendu ? Il ne pourra plus être modifié.')) saveCompteRendu(true); }}
                      className="px-3 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs flex items-center gap-1.5 transition-colors"
                      title="Valider et verrouiller la version officielle"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{isSavingCr ? 'Enregistrement…' : isDemoMode ? 'Simuler la validation' : 'Valider le compte rendu'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {showSplitView ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                {/* Left: Compte Rendu */}
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>{isOfficialLocked ? 'Compte rendu validé' : 'Projet de compte rendu'}</span>
                  </div>
                  {isEditingCr ? (
                    <textarea
                      aria-label="Texte du compte rendu" value={crSummary}
                      onChange={e => setCrSummary(e.target.value)}
                      rows={18}
                      className="w-full p-3 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500 leading-relaxed font-sans"
                      placeholder="Rédigez ou amendez la synthèse du compte rendu..."
                    />
                  ) : (
                    <div className="p-4 rounded-lg bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-700 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 whitespace-pre-line space-y-2 font-sans max-h-[600px] overflow-y-auto">
                      {crSummary || 'Aucun compte rendu rédigé pour le moment.'}
                    </div>
                  )}
                </div>

                {/* Right: Verbatim Transcription */}
                <div className="space-y-3 border-t lg:border-t-0 lg:border-l border-neutral-200 dark:border-neutral-800 lg:pl-6 pt-4 lg:pt-0">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Play className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>Échanges de la séance</span>
                    </div>
                    <span className="text-[11px] text-neutral-400">{audioSrc ? "Sélectionnez un temps pour écouter" : "Enregistrement indisponible"}</span>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2" />
                    <input
                      type="text"
                      aria-label="Filtrer la transcription" placeholder="Filtrer la transcription..."
                      value={transcriptSearch}
                      onChange={e => setTranscriptSearch(e.target.value)}
                      className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden"
                    />
                  </div>

                  {speakersList.length > 0 && (
                    <select aria-label="Filtrer les échanges par intervenant" value={speakerFilter}
                      onChange={e => setSpeakerFilter(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950/60 text-neutral-900 dark:text-white">
                      <option value="all">Tous les intervenants</option>
                      {speakersList.map(speaker => <option key={speaker} value={speaker}>{speaker}</option>)}
                    </select>
                  )}
                  <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                    {filteredSegments.length > 0 ? (
                      filteredSegments.map((segment, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-neutral-50/80 dark:bg-neutral-800/40 border border-neutral-100 dark:border-neutral-700/50 space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-neutral-800 dark:text-neutral-200">{segment.speaker || 'Intervenant'}</span>
                            {(segment.timestamp || segment.time) && (audioSrc && timestampSeconds((segment.timestamp || segment.time)!) !== null ? (
                              <button
                                type="button"
                                onClick={() => seekToTimestamp((segment.timestamp || segment.time)!)}
                                className="inline-flex items-center gap-1 font-mono text-[10px] text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 bg-indigo-50 dark:bg-indigo-950 px-1.5 py-0.5 rounded cursor-pointer"
                                title="Écouter à partir de ce moment"
                              >
                                <Play className="w-2.5 h-2.5" />
                                <span>{segment.timestamp || segment.time}</span>
                              </button>
                            ) : <span className="font-mono text-[10px] text-neutral-500">{segment.timestamp || segment.time}</span>)}
                          </div>
                          <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{segment.text}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-neutral-400 py-4 text-center">
                        {meeting.transcript && !meeting.transcript_segments?.length
                          ? (filterTranscript(meeting.transcript, transcriptSearch) ?? 'Aucun passage ne correspond à votre recherche.')
                          : (transcriptSearch.trim() || speakerFilter !== 'all' ? 'Aucun passage ne correspond à vos filtres.' : 'Aucune transcription disponible.')}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              isEditingCr ? (
                <textarea
                  aria-label="Texte du compte rendu" value={crSummary}
                  onChange={e => setCrSummary(e.target.value)}
                  rows={12}
                  className="w-full p-3 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500 leading-relaxed font-sans"
                  placeholder="Rédigez ou amendez la synthèse du compte rendu..."
                />
              ) : (
                <div className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 whitespace-pre-line space-y-2 font-sans">
                  {crSummary || 'Aucun compte rendu rédigé pour le moment.'}
                </div>
              )
            )}
          </section>
        </div>
      )}

      {/* TAB 3: TRANSCRIPTION */}
      {activeTab === 'transcript' && (
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-4 border-b border-neutral-200/80 dark:border-neutral-800">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
              <input
                type="text"
                aria-label="Rechercher dans la transcription" placeholder="Rechercher des termes dans la transcription..."
                value={transcriptSearch}
                onChange={e => setTranscriptSearch(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center gap-2">
              {speakersList.length > 0 && (
                <select
                  aria-label="Filtrer par intervenant" value={speakerFilter}
                  onChange={e => setSpeakerFilter(e.target.value)}
                  className="h-8 px-2.5 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
                >
                  <option value="all">Tous les intervenants</option>
                  {speakersList.map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}

              <button
                onClick={() => copyToClipboard(meeting.transcript || (meeting.transcript_segments || []).map(segment => segment.text).join('\n'), 'full', 'transcript')}
                className="h-8 px-3 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg flex items-center gap-1.5 transition-colors"
              >
                <Copy className="w-3 h-3 text-neutral-400" />
                <span>Copier le texte</span>
              </button>
            </div>
          </div>

          <div className="space-y-6 font-sans">
            {meeting.transcript_segments && meeting.transcript_segments.length > 0 ? (
              filteredSegments.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-400">
                  Aucun segment ne correspond à votre filtre.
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
                        {(segment.timestamp || segment.time) && (audioSrc && timestampSeconds((segment.timestamp || segment.time)!) !== null ? (
                          <button
                            type="button"
                            onClick={() => seekToTimestamp((segment.timestamp || segment.time)!)}
                            className="inline-flex items-center gap-1 font-mono tabular-nums text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 text-[11px] bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 px-1.5 py-0.5 rounded transition-colors cursor-pointer"
                            title="Écouter à partir de ce moment"
                          >
                            <Play className="w-2.5 h-2.5" />
                            <span>{segment.timestamp || segment.time}</span>
                          </button>
                        ) : <span className="font-mono text-[11px] text-neutral-500">{segment.timestamp || segment.time}</span>)}
                      </div>

                      <button
                        onClick={() => copyToClipboard(segment.text, String(idx), 'transcript')}
                        className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-opacity"
                        title="Copier le segment"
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
              <div className="p-4 rounded-lg bg-neutral-50 dark:bg-neutral-950 font-mono text-xs whitespace-pre-wrap text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {meeting.transcript ? (filterTranscript(meeting.transcript, transcriptSearch) ?? 'Aucun passage ne correspond à votre recherche.') : 'Aucune transcription disponible pour cette réunion.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DÉCISIONS */}
      {activeTab === 'decisions' && (
        <div className="space-y-3">
          {(!meeting.decisions || meeting.decisions.length === 0) ? (
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-8 text-center text-xs text-neutral-400">
              Aucune décision spécifique n'a été extraite pour cette séance.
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

      {/* TAB 5: ACTIONS */}
      {activeTab === 'actions' && (
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200/80 dark:border-neutral-800">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Plan d'actions et recommandations
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Cochez pour marquer une action comme réalisée (persistance directe).
              </p>
            </div>
            <span className="font-mono text-xs text-neutral-400 tabular-nums">
              {actionsList.filter(r => r.status === 'done').length} / {actionsList.length} terminées
            </span>
          </div>

          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {actionsList.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4 text-center">
                Aucune action enregistrée pour cette séance.
              </p>
            ) : (
              actionsList.map(rec => (
                <div
                  key={rec.id}
                  className="py-3.5 flex items-start gap-3 group first:pt-0 last:pb-0"
                >
                  <input
                    type="checkbox"
                    checked={rec.status === 'done'}
                    disabled={pendingActionId !== null}
                    aria-label={`Marquer « ${rec.recommendation} » comme ${rec.status === 'done' ? 'à faire' : 'terminée'}`}
                    onChange={() => handleToggleAction(rec.id, rec.status)}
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

      {/* TAB 6: PIÈCES JOINTES & MODÈLE */}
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
                aria-label="Modèle de document" value={selectedTemplateId}
                onChange={e => setSelectedTemplateId(e.target.value)}
                className="flex-1 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg p-2.5 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-1 focus:ring-indigo-500"
              >
                <option value="">
                  {availableTemplates.length === 0
                    ? 'Aucun modèle disponible'
                    : 'Modèle par défaut de l\'organisation'}
                </option>
                {availableTemplates.map(tpl => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.nom} {tpl.version ? `(v${tpl.version})` : ''} - {tpl.type_reunion || 'Général'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Audio player if audio recording exists */}
          {audioSrc && (
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-3">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <Play className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Enregistrement Audio de la Séance</span>
              </h2>
              <div className="p-3 bg-neutral-50 dark:bg-neutral-800/60 rounded-lg border border-neutral-200 dark:border-neutral-700">
                <audio controls className="w-full h-8" src={audioSrc} />
              </div>
            </div>
          )}

          {/* Files & Attachments */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Pièces Jointes & Notes de Séance</span>
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Tous les fichiers sont strictement rattachés à cette séance. Activez ou désactivez leur inclusion dans l'analyse IA.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Catégorie de pièce jointe" value={uploadCategory}
                  onChange={e => setUploadCategory(e.target.value as any)}
                  className="h-8 px-2 text-xs border border-neutral-300 dark:border-neutral-700 rounded-lg bg-neutral-50 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200"
                >
                  <option value="document_reference">Document de référence</option>
                  <option value="photo_note">Photo de note / tableau</option>
                  <option value="agenda">Ordre du jour</option>
                  <option value="presentation">Présentation / Support</option>
                </select>

                <label className="cursor-pointer h-8 px-3 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-1.5 transition-colors shadow-xs">
                  {isUploadingFile ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Ajouter</span>
                  <input
                    type="file"
                    onChange={handleUploadMeetingFile}
                    disabled={isUploadingFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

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

                    <div className="flex items-center gap-3">
                      {/* Toggle Inclure IA button */}
                      <div className="flex flex-col items-end">
                        <button
                          onClick={() => handleToggleIncludeIa(file.id, file.inclure_ia)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors flex items-center gap-1.5 ${
                            file.inclure_ia === true
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 border-neutral-200 dark:border-neutral-700'
                          }`}
                          title="Définir si ce document doit être analysé lors du traitement IA"
                        >
                          <span>Utiliser pour l’analyse IA : {file.inclure_ia === true ? 'Activé' : 'Inactif'}</span>
                        </button>
                        {file.inclure_ia === true && (
                          <span className="text-[10px] text-neutral-400 mt-0.5">
                            Ce fichier sera transmis au moteur d’analyse.
                          </span>
                        )}
                      </div>

                      <a
                        href={`/api/meetings/${meeting.id}/files/${file.id}/download`}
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
        </div>
      )}

      {/* TAB 7: HISTORIQUE / AUDIT TRAIL */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-200/80 dark:border-neutral-800">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Journal d'audit de la séance</span>
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Modifications et validations enregistrées pour ce dossier, avec leur auteur et leur date.
              </p>
            </div>
            <button
              onClick={fetchAuditEvents}
              disabled={isLoadingAudit}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Actualiser
            </button>
          </div>

          {auditError ? <p className="workspace-error" role="alert">{auditError}</p> : isDemoMode ? <p className="workspace-notice">Les événements réels du journal sont disponibles dans votre espace connecté.</p> : isLoadingAudit ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-neutral-400" />
            </div>
          ) : auditEvents.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-400">
              Aucun événement d'audit enregistré pour cette séance.
            </div>
          ) : (
            <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-neutral-200 dark:before:bg-neutral-800">
              {auditEvents.map(evt => {
                const badge = getAuditEventBadge(evt.type_action);
                return (
                  <div key={evt.id} className="relative space-y-1">
                    {/* Bullet */}
                    <div className="absolute -left-6 top-1.5 w-2.5 h-2.5 rounded-full bg-indigo-600 ring-4 ring-white dark:ring-neutral-900" />

                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${badge.color}`}>
                        {badge.label}
                      </span>
                      <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                        {evt.description}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-neutral-400 font-mono">
                      <span>{evt.utilisateur_nom || evt.utilisateur_email || 'Système'}</span>
                      <span>·</span>
                      <span>{new Date(evt.created_at).toLocaleString('fr-FR')}</span>
                    </div>

                    {evt.details && Object.keys(evt.details).length > 0 && (
                      <div className="text-[11px] text-neutral-500 bg-neutral-50 dark:bg-neutral-800/50 p-2 rounded border border-neutral-100 dark:border-neutral-800 mt-1 font-mono">
                        {JSON.stringify(evt.details)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
