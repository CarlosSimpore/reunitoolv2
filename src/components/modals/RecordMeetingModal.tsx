import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  Pause,
  Play,
  Square,
  AlertCircle,
  X,
  UploadCloud,
  RotateCw,
  Trash2,
  Camera,
  CheckCircle2,
  FileAudio,
  Volume2,
  ArrowRight,
  RotateCcw
} from 'lucide-react';

interface PhotoNote {
  id: string;
  file: File;
  previewUrl: string;
  rotation: number;
}

interface RecordMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMeetingRecorded: (meetingId: string) => void;
  onNavigateToExtension?: () => void;
}

type ModalPhase = 'setup' | 'recording' | 'review';

// Minimal IndexedDB storage for crash-proof web recording
const DB_NAME = 'reunitool_web_recorder_db';
const STORE_NAME = 'web_recording_chunks';

async function openWebRecorderDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveWebChunk(blob: Blob): Promise<void> {
  try {
    const db = await openWebRecorderDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).add({ blob, timestamp: Date.now() });
  } catch (err) {
    console.warn('[Web Recorder] IndexedDB chunk save warning:', err);
  }
}

async function clearWebChunks(): Promise<void> {
  try {
    const db = await openWebRecorderDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
  } catch {}
}

export const RecordMeetingModal: React.FC<RecordMeetingModalProps> = ({
  isOpen,
  onClose,
  onMeetingRecorded
}) => {
  const [phase, setPhase] = useState<ModalPhase>('setup');
  const [meetingTitle, setMeetingTitle] = useState(() => {
    const dateStr = new Date().toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    return `Séance de cabinet du ${dateStr}`;
  });
  const [meetingType, setMeetingType] = useState('CABINET');
  const [isConfidential, setIsConfidential] = useState(false);
  const [participantsInput, setParticipantsInput] = useState('');
  const [isPaused, setIsPaused] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioFrequencies, setAudioFrequencies] = useState<number[]>(new Array(16).fill(5));
  const [photoNotes, setPhotoNotes] = useState<PhotoNote[]>([]);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // References
  const timerRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Real Web Audio AnalyserNode loop
  const startAnalyserLoop = () => {
    if (!analyserRef.current) return;
    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const updateLoop = () => {
      analyser.getByteFrequencyData(dataArray);
      const bands: number[] = [];
      const step = Math.floor(bufferLength / 16);
      for (let i = 0; i < 16; i++) {
        const val = dataArray[i * step] || 0;
        bands.push(Math.max(6, Math.min(100, Math.round((val / 255) * 100))));
      }
      setAudioFrequencies(bands);
      animFrameRef.current = requestAnimationFrame(updateLoop);
    };

    animFrameRef.current = requestAnimationFrame(updateLoop);
  };

  const stopAnalyserLoop = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setAudioFrequencies(new Array(16).fill(5));
  };

  // Timer effect
  useEffect(() => {
    if (phase === 'recording' && !isPaused) {
      timerRef.current = setInterval(() => {
        setRecordingSeconds(s => s + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [phase, isPaused]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (audioPreviewUrl) {
        URL.revokeObjectURL(audioPreviewUrl);
      }
      photoNotes.forEach(p => URL.revokeObjectURL(p.previewUrl));
    };
  }, []);

  if (!isOpen) return null;

  const formatDuration = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Phase 1 -> Phase 2: Start recording immediately
  const startRecording = async () => {
    setError(null);
    try {
      await clearWebChunks();
      recordedChunksRef.current = [];

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      mediaStreamRef.current = stream;

      const audioCtx = new AudioContext();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyserRef.current = analyser;
      startAnalyserLoop();

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';

      const recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 64000
      });

      recorder.ondataavailable = async e => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
          await saveWebChunk(e.data);
        }
      };

      recorder.start(5000);
      mediaRecorderRef.current = recorder;

      setPhase('recording');
      setIsPaused(false);
      setRecordingSeconds(0);
    } catch (err: any) {
      setError(`Accès au microphone refusé ou indisponible : ${err?.message || err}`);
    }
  };

  const handlePauseResume = () => {
    if (!mediaRecorderRef.current) return;
    if (isPaused) {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      startAnalyserLoop();
    } else {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      stopAnalyserLoop();
    }
  };

  const handleAddPhotos = (files: FileList | null) => {
    if (!files) return;
    const newPhotos: PhotoNote[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.type === 'image/jpeg' || file.type === 'image/png') {
        newPhotos.push({
          id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          rotation: 0
        });
      }
    }
    setPhotoNotes(prev => [...prev, ...newPhotos]);
  };

  const handleRotatePhoto = (id: string) => {
    setPhotoNotes(prev =>
      prev.map(p => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const handleRemovePhoto = (id: string) => {
    setPhotoNotes(prev => {
      const target = prev.find(p => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter(p => p.id !== id);
    });
  };

  // Phase 2 -> Phase 3: Stop live capture and enter Review & Enrich phase
  const finishRecording = () => {
    stopAnalyserLoop();

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop());
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
    }

    const audioBlob =
      recordedChunksRef.current.length > 0
        ? new Blob(recordedChunksRef.current, { type: 'audio/webm;codecs=opus' })
        : new Blob([], { type: 'audio/webm' });

    if (audioBlob.size === 0) {
      setError("L'enregistrement audio est vide. Veuillez vérifier votre microphone.");
      setPhase('setup');
      return;
    }

    setRecordedAudioBlob(audioBlob);
    const previewUrl = URL.createObjectURL(audioBlob);
    setAudioPreviewUrl(previewUrl);
    setPhase('review');
  };

  // Reset to record again
  const handleReset = () => {
    if (confirm('Voulez-vous annuler cet enregistrement et recommencer une nouvelle séance ?')) {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      photoNotes.forEach(p => URL.revokeObjectURL(p.previewUrl));
      setPhotoNotes([]);
      setRecordedAudioBlob(null);
      setAudioPreviewUrl(null);
      setRecordingSeconds(0);
      setPhase('setup');
      clearWebChunks().catch(() => {});
    }
  };

  // Phase 3 -> Upload to Backend
  const submitAndProcess = async () => {
    if (!recordedAudioBlob || recordedAudioBlob.size === 0) {
      setError('Aucun flux audio à téléverser.');
      return;
    }

    setUploadProgress(0);
    setError(null);

    try {
      const formData = new FormData();
      const sessionId = crypto.randomUUID();
      const nowIso = new Date().toISOString();

      formData.append('event', 'meeting.recording.ready');
      formData.append('source', 'magnetophone_web');
      formData.append('platform', 'physical');
      formData.append('type_canal', 'magnetophone_web');
      formData.append('session_id', sessionId);
      formData.append('meeting_id', sessionId);
      formData.append('titre_reunion', meetingTitle || 'Séance en présentiel');
      formData.append('title', meetingTitle || 'Séance en présentiel');
      formData.append('date_reunion', nowIso);
      formData.append('started_at', nowIso);
      formData.append('ended_at', new Date().toISOString());
      formData.append('is_confidentiel', String(isConfidential));
      formData.append('capture_mode', 'audio');
      formData.append('mime_type', recordedAudioBlob.type);
      formData.append('document_type', meetingType);

      const parsedParticipants = participantsInput
        .split(/[,;\n]/)
        .map(p => p.trim())
        .filter(Boolean);
      formData.append('participants', JSON.stringify(parsedParticipants));

      // Canonical binary fields
      formData.append('media_file', recordedAudioBlob, `reunion_physique_${Date.now()}.webm`);
      formData.append('audio_file', recordedAudioBlob, `reunion_physique_${Date.now()}.webm`);
      formData.append('file', recordedAudioBlob, `reunion_physique_${Date.now()}.webm`);

      // Photo notes attachment (paperboards, tables, whiteboards)
      photoNotes.forEach((photo, idx) => {
        formData.append(`photo_note_${idx}`, photo.file, photo.file.name);
      });

      // XHR upload with real progress tracking
      await new Promise<{ meetingId: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/meetings/process');

        xhr.upload.onprogress = e => {
          if (e.lengthComputable) {
            setUploadProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            setUploadProgress(100);
            try {
              const res = JSON.parse(xhr.responseText);
              resolve({ meetingId: res.meeting_id || res.id || sessionId });
            } catch {
              resolve({ meetingId: sessionId });
            }
          } else {
            let msg = `Erreur serveur (${xhr.status})`;
            try {
              const d = JSON.parse(xhr.responseText);
              if (d.error) msg = d.error;
            } catch {}
            reject(new Error(msg));
          }
        };

        xhr.onerror = () => reject(new Error('Erreur réseau lors de la transmission'));
        xhr.send(formData);
      });

      await clearWebChunks();
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      photoNotes.forEach(p => URL.revokeObjectURL(p.previewUrl));

      onClose();
      onMeetingRecorded(sessionId);
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la transmission');
      setUploadProgress(null);
    }
  };

  const handleClose = () => {
    if (phase === 'recording') {
      if (confirm("Voulez-vous interrompre l'enregistrement en cours ?")) {
        stopAnalyserLoop();
        if (mediaStreamRef.current) mediaStreamRef.current.getTracks().forEach(t => t.stop());
        if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
        onClose();
      }
    } else if (phase === 'review' && !uploadProgress) {
      if (confirm("Voulez-vous quitter ? L'enregistrement non transmis sera perdu.")) {
        onClose();
      }
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/30">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-3 h-3 rounded-full ${
                phase === 'recording' && !isPaused
                  ? 'bg-red-500 animate-ping'
                  : phase === 'recording' && isPaused
                  ? 'bg-amber-500'
                  : phase === 'review'
                  ? 'bg-emerald-500'
                  : 'bg-indigo-600'
              }`}
            />
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                {phase === 'setup' && 'Magnétophone Web (Réunion en salle)'}
                {phase === 'recording' && 'Séance en cours d’enregistrement'}
                {phase === 'review' && 'Clôture de la séance & Pièces jointes'}
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {phase === 'setup' && 'Capture audio direct · Opus 64 kbps haute fidélité'}
                {phase === 'recording' && (isPaused ? 'Enregistrement suspendu' : 'Microphone direct actif')}
                {phase === 'review' && 'Vérifiez l’audio et joignez les photos des tableaux avant transmission'}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1 rounded text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hidden File Inputs for Camera / Upload */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png"
          className="hidden"
          onChange={e => handleAddPhotos(e.target.files)}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png"
          capture="environment"
          className="hidden"
          onChange={e => handleAddPhotos(e.target.files)}
        />

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/50 flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PHASE 1: DÉMARRAGE EXPRESS (0 friction, pas de pièces demandées avant)     */}
          {/* ========================================================================= */}
          {phase === 'setup' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Intitulé de la séance
                </label>
                <input
                  type="text"
                  value={meetingTitle}
                  onChange={e => setMeetingTitle(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
                  placeholder="Ex : Réunion de cadrage / Comité de direction"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Type de séance & Gabarit d'acte
                </label>
                <select
                  value={meetingType}
                  onChange={e => setMeetingType(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
                >
                  <option value="CABINET">Séance de cabinet (Relevé synthétique des décisions)</option>
                  <option value="COMITE_TECHNIQUE">Comité technique / Groupe de travail</option>
                  <option value="CASEM_SOLENNEL">CASEM / Conseil d'administration (PV officiel)</option>
                  <option value="DIRECTION">Réunion de direction / Coordination générale</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="confidential-check"
                  checked={isConfidential}
                  onChange={e => setIsConfidential(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 rounded border-neutral-300 focus:ring-indigo-500 cursor-pointer"
                />
                <label
                  htmlFor="confidential-check"
                  className="text-xs text-neutral-700 dark:text-neutral-300 font-medium cursor-pointer"
                >
                  Marquer comme réunion confidentielle (Accès RLS restreint DirCab & SuperAdmin)
                </label>
              </div>

              <div className="p-3 bg-neutral-50 dark:bg-neutral-950/40 rounded-lg border border-neutral-200/80 dark:border-neutral-800 text-xs text-neutral-500 space-y-1">
                <p className="font-semibold text-neutral-700 dark:text-neutral-300">
                  Démarrage immédiat
                </p>
                <p>
                  Les participants réels et les photos de tableaux blancs/paperboards pourront être complétés sereinement à la fin de la séance avant l’envoi à l’IA.
                </p>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={startRecording}
                  className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-xs flex items-center gap-2 transition-transform active:scale-95 cursor-pointer"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
                  <span>Démarrer l’enregistrement</span>
                </button>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PHASE 2: SÉANCE EN COURS (Audio en direct + capture photo à chaud)         */}
          {/* ========================================================================= */}
          {phase === 'recording' && (
            <div className="text-center py-2 space-y-5">
              <div className="space-y-1">
                <div className="font-mono text-5xl font-bold tracking-tight text-neutral-900 dark:text-white tabular-nums">
                  {formatDuration(recordingSeconds)}
                </div>
                <p className="text-xs text-neutral-400 font-medium">
                  {isPaused ? 'Enregistrement suspendu (Pause café)' : 'Capture microphone direct · Opus 64 kbps'}
                </p>
              </div>

              {/* Real Web Audio Analyser Visualizer */}
              <div className="flex items-end justify-center gap-1.5 h-14 px-6 bg-neutral-50 dark:bg-neutral-950/40 rounded-xl p-3 border border-neutral-100 dark:border-neutral-800">
                {audioFrequencies.map((h, i) => (
                  <div
                    key={i}
                    className={`w-2.5 rounded-t transition-all duration-75 ${
                      isPaused ? 'bg-amber-400' : 'bg-red-500'
                    }`}
                    style={{
                      height: `${h}%`,
                      opacity: isPaused ? 0.35 : Math.max(0.4, h / 100)
                    }}
                  />
                ))}
              </div>

              {/* Photo à chaud optionnelle pendant la séance */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-50 dark:bg-neutral-950/40 border border-neutral-200 dark:border-neutral-800">
                <div className="text-left text-xs">
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300 block">
                    Photo d’un tableau ou paperboard en direct ?
                  </span>
                  <span className="text-[11px] text-neutral-400">
                    {photoNotes.length === 0
                      ? 'Optionnel · Vous pourrez aussi les ajouter à la fin'
                      : `${photoNotes.length} photo(s) capturée(s)`}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="px-2.5 py-1 text-[11px] font-medium bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 text-neutral-700 dark:text-neutral-200 rounded flex items-center gap-1 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1 text-[11px] font-medium bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 text-neutral-700 dark:text-neutral-200 rounded flex items-center gap-1 cursor-pointer"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Fichier</span>
                  </button>
                </div>
              </div>

              {/* Thumbnails if any photos added during live session */}
              {photoNotes.length > 0 && (
                <div className="grid grid-cols-4 gap-2 pt-1 text-left">
                  {photoNotes.map(photo => (
                    <div
                      key={photo.id}
                      className="relative rounded-md border border-neutral-200 dark:border-neutral-700 overflow-hidden bg-neutral-100 aspect-square group"
                    >
                      <img
                        src={photo.previewUrl}
                        alt="Note"
                        style={{ transform: `rotate(${photo.rotation}deg)` }}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(photo.id)}
                        className="absolute top-1 right-1 p-1 rounded bg-red-600/90 text-white hover:bg-red-700"
                        title="Supprimer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Controls */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={handlePauseResume}
                  className="py-2.5 px-4 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-900 dark:text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-4 h-4 fill-current text-green-600" />
                      <span>Reprendre</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4 text-amber-600" />
                      <span>Pause (Aparté)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={finishRecording}
                  className="py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" />
                  <span>Terminer la séance</span>
                </button>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* PHASE 3: DEBRIEF & PIÈCES JOINTES (Moment idéal pour paperboard & vérif)  */}
          {/* ========================================================================= */}
          {phase === 'review' && (
            <div className="space-y-4">
              {/* Audio preview card */}
              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950/40 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-neutral-800 dark:text-neutral-200">
                    <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Contrôle de l’enregistrement audio</span>
                  </div>
                  <span className="font-mono text-neutral-500 font-semibold">
                    Durée : {formatDuration(recordingSeconds)}
                  </span>
                </div>
                {audioPreviewUrl && (
                  <audio
                    src={audioPreviewUrl}
                    controls
                    className="w-full h-8 rounded outline-hidden"
                  />
                )}
              </div>

              {/* Adjust title and participants */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    Intitulé de la séance
                  </label>
                  <input
                    type="text"
                    value={meetingTitle}
                    onChange={e => setMeetingTitle(e.target.value)}
                    className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
                    placeholder="Ex : Comité de direction"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    Participants présents (séparés par des virgules)
                  </label>
                  <input
                    type="text"
                    value={participantsInput}
                    onChange={e => setParticipantsInput(e.target.value)}
                    className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
                    placeholder="Ex : Dr. Diallo (DG), Mme Touré (DAF), M. Camara"
                  />
                </div>
              </div>

              {/* Photo notes & whiteboard attachments section */}
              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                      Photos des Tableaux & Paperboards
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      Les notes manuscrites et schémas sont intégrés au compte rendu par l’IA.
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="px-2.5 py-1 text-[11px] font-medium bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300 rounded flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Appareil</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2.5 py-1 text-[11px] font-medium bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300 rounded flex items-center gap-1.5 cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Fichiers</span>
                    </button>
                  </div>
                </div>

                {/* Drag and drop box */}
                <div
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => {
                    e.preventDefault();
                    handleAddPhotos(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-neutral-300 dark:border-neutral-700 rounded-lg p-3 text-center cursor-pointer hover:border-indigo-500 hover:bg-indigo-50/20 transition-colors"
                >
                  <p className="text-xs text-neutral-500">
                    Glissez-déposez ici les photos du tableau, notes manuscrites ou paperboards (JPEG/PNG)
                  </p>
                </div>

                {/* Photo thumbnails */}
                {photoNotes.length > 0 && (
                  <div className="grid grid-cols-4 gap-2.5 mt-2">
                    {photoNotes.map(photo => (
                      <div
                        key={photo.id}
                        className="relative group rounded-md border border-neutral-200 dark:border-neutral-700 overflow-hidden bg-neutral-100 aspect-square"
                      >
                        <img
                          src={photo.previewUrl}
                          alt="Note"
                          style={{ transform: `rotate(${photo.rotation}deg)` }}
                          className="w-full h-full object-cover transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              handleRotatePhoto(photo.id);
                            }}
                            className="p-1 rounded bg-white/80 text-neutral-800 hover:bg-white"
                            title="Pivoter 90°"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              handleRemovePhoto(photo.id);
                            }}
                            className="p-1 rounded bg-red-600/90 text-white hover:bg-red-700"
                            title="Supprimer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Upload Progress Bar if processing */}
              {uploadProgress !== null && (
                <div className="space-y-1.5 pt-2">
                  <div className="flex justify-between text-xs text-neutral-600 dark:text-neutral-300 font-medium">
                    <span>Téléversement vers le serveur souverain...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Final Actions */}
              <div className="pt-3 flex items-center justify-between border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={uploadProgress !== null}
                  className="px-3 py-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Recommencer</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={uploadProgress !== null}
                    className="px-3.5 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={submitAndProcess}
                    disabled={uploadProgress !== null}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs flex items-center gap-2 transition-transform active:scale-95 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Transmettre & Traiter par l’IA</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
