import React, { useState, useRef } from 'react';
import { UploadCloud, FileAudio, FileText, CheckCircle2, AlertCircle, Loader2, X, Lock } from 'lucide-react';
import { MeetingPlatform } from '../../types/meeting';
import { meetingGateway } from '../../services/meeting-gateway';

interface UploadMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMeetingUploaded: (meetingId: string) => void;
}

export const UploadMeetingModal: React.FC<UploadMeetingModalProps> = ({
  isOpen,
  onClose,
  onMeetingUploaded
}) => {
  const [activeTab, setActiveTab] = useState<'audio' | 'transcript'>('audio');
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<MeetingPlatform>('uploaded_audio');
  const [confidential, setConfidential] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [transcriptText, setTranscriptText] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  // Upload & processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStep, setCurrentStep] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selected = e.dataTransfer.files[0];
      setFile(selected);
      if (!title) {
        setTitle(selected.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      if (!title) {
        setTitle(selected.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Veuillez renseigner un titre pour la réunion.');
      return;
    }

    if (activeTab === 'audio' && !file) {
      setError('Veuillez sélectionner un fichier audio ou vidéo à téléverser.');
      return;
    }

    if (activeTab === 'transcript' && !transcriptText.trim()) {
      setError('Veuillez coller le texte de la transcription.');
      return;
    }

    setIsProcessing(true);
    setProgressPercent(15);
    setCurrentStep('Initialisation du transfert vers n8n...');

    try {
      if (activeTab === 'audio' && file) {
        const { meeting } = await meetingGateway.processRecording(
          {
            source: 'web_upload',
            platform,
            title: title.trim(),
            confidential,
            audioFile: file
          },
          (step, percent) => {
            setCurrentStep(step);
            setProgressPercent(percent);
          }
        );

        // Keep modal showing progress for a moment then redirect
        setTimeout(() => {
          setIsProcessing(false);
          onClose();
          onMeetingUploaded(meeting.id);
        }, 1200);
      } else {
        const { meeting } = await meetingGateway.processTranscript({
          source: 'manual_import',
          platform,
          title: title.trim(),
          confidential,
          transcription: transcriptText.trim()
        });

        setTimeout(() => {
          setIsProcessing(false);
          onClose();
          onMeetingUploaded(meeting.id);
        }, 1000);
      }
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l\'envoi vers n8n.');
      setIsProcessing(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setFile(null);
    setTranscriptText('');
    setIsProcessing(false);
    setError(null);
    setProgressPercent(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
              Importer une séance
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Transféré au webhook n8n pour transcription et analyse.
            </p>
          </div>
          <button
            onClick={resetForm}
            disabled={isProcessing}
            className="p-1 rounded text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        {!isProcessing && (
          <div className="flex border-b border-neutral-200 dark:border-neutral-800 px-6 pt-2 bg-neutral-50/50 dark:bg-neutral-950/40">
            <button
              onClick={() => setActiveTab('audio')}
              className={`pb-2.5 px-3 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'audio'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <FileAudio className="w-3.5 h-3.5" />
              <span>Fichier Audio / Vidéo</span>
            </button>
            <button
              onClick={() => setActiveTab('transcript')}
              className={`pb-2.5 px-3 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'transcript'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Import Transcription brute</span>
            </button>
          </div>
        )}

        {/* Form or Processing view */}
        <div className="p-6">
          {isProcessing ? (
            <div className="py-8 space-y-6 text-center">
              <div className="w-12 h-12 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 flex items-center justify-center mx-auto text-indigo-600 dark:text-indigo-400">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>

              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  {currentStep || 'Traitement en cours...'}
                </h4>
                <p className="text-xs text-neutral-500">
                  Transmis au proxy local et pris en charge par le workflow n8n.
                </p>
              </div>

              {/* Progress Bar */}
              <div className="space-y-2 max-w-sm mx-auto">
                <div className="h-2 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-300 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-neutral-400 font-mono tabular-nums">
                  <span>{progressPercent < 100 ? 'Téléversement réel' : 'Processing...'}</span>
                  <span>{progressPercent}%</span>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/50 flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Titre de la séance
                </label>
                <input
                  type="text"
                  placeholder="Ex : Réunion de cadrage Q4, Séance solennelle..."
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500"
                />
              </div>

              {/* Platform & Confidentiality */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Source / Plateforme
                  </label>
                  <select
                    value={platform}
                    onChange={e => setPlatform(e.target.value as MeetingPlatform)}
                    className="w-full h-9 px-2 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
                  >
                    <option value="uploaded_audio">Audio importé</option>
                    <option value="google_meet">Google Meet</option>
                    <option value="zoom">Zoom</option>
                    <option value="teams">Microsoft Teams</option>
                    <option value="physical">Séance en présentiel</option>
                  </select>
                </div>

                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-neutral-700 dark:text-neutral-300">
                    <input
                      type="checkbox"
                      checked={confidential}
                      onChange={e => setConfidential(e.target.checked)}
                      className="rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <Lock className="w-3.5 h-3.5 text-neutral-400" />
                    <span>Séance Confidentielle</span>
                  </label>
                </div>
              </div>

              {/* Audio Drag & Drop or Text Area */}
              {activeTab === 'audio' ? (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Fichier d'enregistrement
                  </label>
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                      isDragging
                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-950/30'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="audio/*,video/mp4,video/webm,.mp3,.wav,.m4a,.ogg,.webm"
                      className="hidden"
                      onChange={handleFileSelect}
                    />
                    {file ? (
                      <div className="flex items-center justify-center gap-2 text-xs font-medium text-neutral-900 dark:text-white">
                        <FileAudio className="w-5 h-5 text-indigo-600" />
                        <span className="truncate max-w-xs">{file.name}</span>
                        <span className="text-neutral-400 font-mono text-[11px]">
                          ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <UploadCloud className="w-6 h-6 text-neutral-400 mx-auto" />
                        <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                          Glissez-déposez votre enregistrement ici
                        </p>
                        <p className="text-[11px] text-neutral-400">
                          MP3, WAV, M4A, OGG, WEBM, MP4 jusqu'à 250 MB
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Texte de transcription brute
                  </label>
                  <textarea
                    rows={6}
                    placeholder="Collez ici la transcription textuelle brute (ex: VTT, Whisper brut ou notes de séance)..."
                    value={transcriptText}
                    onChange={e => setTranscriptText(e.target.value)}
                    className="w-full p-2.5 text-xs font-mono rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500"
                  />
                </div>
              )}

              {/* Actions */}
              <div className="flex justify-end gap-2.5 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3.5 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Envoyer au pipeline n8n</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
