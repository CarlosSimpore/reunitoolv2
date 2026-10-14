import React, { useState } from 'react';
import {
  Chrome,
  Download,
  CheckCircle2,
  Radio,
  Square,
  UploadCloud,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Info,
  ArrowRight,
  FolderArchive
} from 'lucide-react';

interface ExtensionInstallViewProps {}

export const ExtensionInstallView: React.FC<ExtensionInstallViewProps> = () => {
  // Simulator state for the embedded interactive Chrome Extension mockup
  const [simState, setSimState] = useState<'idle' | 'recording' | 'uploading' | 'done'>('idle');
  const [simSeconds, setSimSeconds] = useState(145);
  const [simProgress, setSimProgress] = useState(42);

  const startSimRecording = () => {
    setSimState('recording');
  };

  const stopSimRecording = () => {
    setSimState('uploading');
    setSimProgress(25);
    setTimeout(() => setSimProgress(65), 800);
    setTimeout(() => setSimProgress(100), 1600);
    setTimeout(() => setSimState('done'), 2000);
  };

  const resetSim = () => {
    setSimState('idle');
    setSimProgress(42);
  };

  const downloadExtensionInstructions = () => {
    const text = `# Reunitool Chrome Extension Manifest V3
The full source code for the Chrome Extension is in the /chrome-extension folder of this project.

## How to install in Chrome:
1. Open Google Chrome.
2. Navigate to chrome://extensions/ in the URL bar.
3. Enable 'Developer mode' toggle in the top-right corner.
4. Click 'Load unpacked' and select the /chrome-extension directory.
5. Pin the Reunitool icon to your toolbar!
6. Join any Google Meet (https://meet.google.com), Zoom Web, or Teams Web.
`;
    const blob = new Blob([text], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'README-Extension-Install.md';
    a.click();
  };

  return (
    <div className="p-6 sm:p-8 max-w-5xl mx-auto space-y-10 animate-in fade-in duration-200">
      {/* Title */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
          <Chrome className="w-3.5 h-3.5" />
          <span>Chrome Manifest V3 Extension</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white">
          Capture de Réunions en 1 Clic
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-2xl leading-relaxed">
          Installez l'extension Chrome Reunitool pour capturer directement vos onglets Google Meet, Zoom Web et Teams Web, sans bot intrusif participant à l'appel.
        </p>
      </div>

      {/* Interactive Mockup & 6-Step Installation Guide */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Step-by-Step Instructions */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-white">
              Installation & Utilisation
            </h2>

            <ol className="space-y-4 text-xs">
              <li className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-neutral-100 dark:bg-neutral-800 font-mono text-neutral-700 dark:text-neutral-300 flex items-center justify-center font-bold shrink-0">
                  1
                </span>
                <div>
                  <strong className="text-neutral-900 dark:text-white">Dossier Manifest V3 inclus</strong>
                  <p className="text-neutral-500 mt-0.5">
                    Le code complet de l'extension se trouve dans le répertoire <code className="px-1 py-0.5 bg-neutral-100 dark:bg-neutral-800 rounded font-mono">/chrome-extension</code>.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-neutral-100 dark:bg-neutral-800 font-mono text-neutral-700 dark:text-neutral-300 flex items-center justify-center font-bold shrink-0">
                  2
                </span>
                <div>
                  <strong className="text-neutral-900 dark:text-white">Charger l'extension non empaquetée</strong>
                  <p className="text-neutral-500 mt-0.5">
                    Ouvrez <code className="px-1 py-0.5 bg-neutral-100 dark:bg-neutral-800 rounded font-mono">chrome://extensions/</code>, activez le <em>Mode développeur</em> puis cliquez sur <em>Charger l'extension non empaquetée</em>.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-neutral-100 dark:bg-neutral-800 font-mono text-neutral-700 dark:text-neutral-300 flex items-center justify-center font-bold shrink-0">
                  3
                </span>
                <div>
                  <strong className="text-neutral-900 dark:text-white">Épingler l'icône Reunitool</strong>
                  <p className="text-neutral-500 mt-0.5">
                    Épinglez Reunitool dans votre barre d'extensions Chrome pour y accéder immédiatement.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-neutral-100 dark:bg-neutral-800 font-mono text-neutral-700 dark:text-neutral-300 flex items-center justify-center font-bold shrink-0">
                  4
                </span>
                <div>
                  <strong className="text-neutral-900 dark:text-white">Rejoindre Google Meet, Zoom Web ou Teams</strong>
                  <p className="text-neutral-500 mt-0.5">
                    L'extension détecte automatiquement la séance en cours et pré-remplit le titre et la plateforme.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-neutral-100 dark:bg-neutral-800 font-mono text-neutral-700 dark:text-neutral-300 flex items-center justify-center font-bold shrink-0">
                  5
                </span>
                <div>
                  <strong className="text-neutral-900 dark:text-white">Cliquer sur "Start recording"</strong>
                  <p className="text-neutral-500 mt-0.5">
                    L'enregistrement démarre avec capture audio sécurisée de l'onglet et préservation de votre écoute sonore.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-neutral-100 dark:bg-neutral-800 font-mono text-neutral-700 dark:text-neutral-300 flex items-center justify-center font-bold shrink-0">
                  6
                </span>
                <div>
                  <strong className="text-neutral-900 dark:text-white">Stop → Traitement n8n immédiat</strong>
                  <p className="text-neutral-500 mt-0.5">
                    À l'arrêt, l'audio est poussé vers le webhook n8n et votre compte rendu Google Docs apparaît dans Reunitool.
                  </p>
                </div>
              </li>
            </ol>

            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center gap-3">
              <button
                onClick={downloadExtensionInstructions}
                className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors flex items-center gap-2"
              >
                <FolderArchive className="w-4 h-4" />
                <span>Consulter / Exporter le guide extension</span>
              </button>
            </div>
          </div>

          {/* Desktop Apps Restriction Box (Explicit Prompt Requirement) */}
          <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-amber-50/50 dark:bg-amber-950/20 text-xs text-amber-900 dark:text-amber-300 space-y-1">
            <div className="flex items-center gap-2 font-semibold">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Support des applications de bureau</span>
            </div>
            <p className="leading-relaxed">
              Capture directe des séances dans le navigateur (Google Meet, Zoom Web, Teams Web). Pour les applications lourdes de bureau (Zoom Desktop, Teams Desktop), utilisez le bouton <strong>Importer</strong> dans la barre supérieure.
            </p>
          </div>
        </div>

        {/* Chrome Extension Interactive Popup Simulator */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Aperçu du Popup Extension Chrome
            </span>
            <span className="text-[10px] text-neutral-400 font-mono">
              340 × 420 px
            </span>
          </div>

          {/* Simulator Container */}
          <div className="w-full max-w-[340px] mx-auto bg-white dark:bg-neutral-900 border-2 border-neutral-300 dark:border-neutral-700 rounded-2xl shadow-xl overflow-hidden text-neutral-900 dark:text-neutral-100">
            {/* Browser extension top frame */}
            <div className="h-10 px-4 bg-neutral-100 dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-indigo-600 text-white flex items-center justify-center font-bold text-[10px]">
                  R
                </div>
                <span className="text-xs font-bold tracking-tight">Reunitool</span>
              </div>
              <span className="w-2 h-2 rounded-full bg-emerald-500" title="Connecté"></span>
            </div>

            {/* Popup Dynamic Content */}
            <div className="p-5 min-h-[300px] flex flex-col justify-between">
              {/* STATE 1: IDLE */}
              {simState === 'idle' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      <span>Google Meet détecté</span>
                    </div>
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-white leading-snug">
                      Point de coordination ministériel
                    </h3>
                    <p className="text-[11px] text-neutral-400">
                      https://meet.google.com/abc-defg-hij
                    </p>
                  </div>

                  <div className="p-3 bg-neutral-50 dark:bg-neutral-800/50 rounded-lg text-[11px] text-neutral-500 space-y-1">
                    <p className="font-medium text-neutral-700 dark:text-neutral-300">
                      Capture audio prête
                    </p>
                    <p>Enregistrement direct au format Opus via tabCapture.</p>
                  </div>

                  <div className="space-y-2">
                    <button
                      onClick={startSimRecording}
                      className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                    >
                      <Radio className="w-3.5 h-3.5 animate-pulse" />
                      <span>Lancer l'enregistrement</span>
                    </button>

                    <button
                      onClick={() => alert('Ouvre l\'application web Reunitool')}
                      className="w-full py-2 text-center text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                    >
                      Ouvrir Reunitool →
                    </button>
                  </div>
                </div>
              )}

              {/* STATE 2: RECORDING */}
              {simState === 'recording' && (
                <div className="space-y-6 text-center animate-in fade-in duration-150">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 text-xs font-semibold">
                    <span className="w-2 h-2 rounded-full bg-red-600 animate-ping"></span>
                    <span>Enregistrement en cours</span>
                  </div>

                  <div className="space-y-1">
                    <div className="font-mono text-3xl font-bold tracking-tight tabular-nums">
                      00:32:18
                    </div>
                    <p className="text-xs font-medium text-neutral-500">
                      Google Meet · Point de coordination ministériel
                    </p>
                  </div>

                  {/* Audio waveform minimal */}
                  <div className="flex items-center justify-center gap-1 h-8">
                    {[40, 70, 90, 60, 85, 50, 95, 65, 45].map((h, i) => (
                      <div
                        key={i}
                        className="w-1 bg-indigo-600 dark:bg-indigo-400 rounded-full animate-pulse"
                        style={{ height: `${h}%`, animationDelay: `${i * 120}ms` }}
                      />
                    ))}
                  </div>

                  <button
                    onClick={stopSimRecording}
                    className="w-full py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium text-xs flex items-center justify-center gap-2 shadow-xs transition-colors"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Arrêter l'enregistrement</span>
                  </button>
                </div>
              )}

              {/* STATE 3: UPLOADING */}
              {simState === 'uploading' && (
                <div className="space-y-6 text-center py-4 animate-in fade-in duration-150">
                  <UploadCloud className="w-10 h-10 text-indigo-600 dark:text-indigo-400 mx-auto animate-bounce" />

                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">
                      Téléversement de la séance...
                    </h4>
                    <p className="font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                      {simProgress}%
                    </p>
                  </div>

                  <div className="h-1.5 w-full bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${simProgress}%` }}
                    />
                  </div>

                  <p className="text-[11px] text-neutral-400">
                    Vous pouvez fermer cet onglet une fois le transfert terminé.
                  </p>
                </div>
              )}

              {/* STATE 4: DONE */}
              {simState === 'done' && (
                <div className="space-y-6 text-center py-4 animate-in fade-in duration-150">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">
                      Séance transmise à REUNItool
                    </h4>
                    <p className="text-xs text-neutral-400">
                      n8n a pris en charge la transcription et la synthèse.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <button
                      onClick={() => alert('Redirection vers la réunion')}
                      className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs shadow-xs"
                    >
                      Consulter la séance
                    </button>
                    <button
                      onClick={resetSim}
                      className="text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
                    >
                      Réinitialiser le simulateur
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
