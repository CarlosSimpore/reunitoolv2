import React, { useState } from 'react';
import {
  User,
  Building,
  Radio,
  Puzzle,
  Chrome,
  Key,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  ShieldAlert,
  Server
} from 'lucide-react';
import { meetingRepository } from '../../services/nocodb-adapter';

interface SettingsViewProps {
  onResetData: () => void;
  onNavigateToExtension: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onResetData,
  onNavigateToExtension
}) => {
  const [activeSection, setActiveSection] = useState<'profile' | 'organization' | 'capture' | 'integrations'>('profile');

  // Form states
  const [userName, setUserName] = useState('Carlos Simpore');
  const [userEmail, setUserEmail] = useState('carlossimpore47@gmail.com');
  const [orgName, setOrgName] = useState('Direction Générale / Acme Group');
  const [language, setLanguage] = useState('fr');
  const [autoOpen, setAutoOpen] = useState(true);
  const [audioOnly, setAudioOnly] = useState(true);

  // Pairing code state
  const [pairingCode, setPairingCode] = useState<string>('');
  const [codeExpiry, setCodeExpiry] = useState<string>('');
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const fetchNewPairingCode = async () => {
    setIsGeneratingCode(true);
    try {
      const res = await fetch('/api/extension/pairing-code', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setPairingCode(data.code || '');
        setCodeExpiry(data.expiresAt || '');
      }
    } catch {
      // Server offline
    } finally {
      setIsGeneratingCode(false);
    }
  };

  React.useEffect(() => {
    fetchNewPairingCode();
  }, []);

  const copyToken = () => {
    if (pairingCode) {
      navigator.clipboard.writeText(pairingCode);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  return (
    <div className="p-6 sm:p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-200">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
          Settings
        </h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Gérez votre profil, vos préférences de capture et vos intégrations automatisées.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-800 gap-6 text-xs font-medium">
        {[
          { id: 'profile', label: 'Profile', icon: User },
          { id: 'organization', label: 'Organization', icon: Building },
          { id: 'capture', label: 'Meeting capture', icon: Radio },
          { id: 'integrations', label: 'Integrations', icon: Puzzle }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id as any)}
              className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                isActive
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {saveSuccess && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Paramètres enregistrés avec succès.</span>
        </div>
      )}

      {/* Profile Section */}
      {activeSection === 'profile' && (
        <form onSubmit={handleSave} className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-5">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
            User Profile
          </h2>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-indigo-700 to-violet-500 text-white font-bold text-lg flex items-center justify-center">
              CS
            </div>
            <div>
              <p className="text-xs font-semibold text-neutral-900 dark:text-white">
                Carlos Simpore
              </p>
              <p className="text-[11px] text-neutral-400">
                Organisateur & Administrateur Workspace
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Full name
              </label>
              <input
                type="text"
                value={userName}
                onChange={e => setUserName(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Email address
              </label>
              <input
                type="email"
                value={userEmail}
                onChange={e => setUserEmail(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
            >
              Save profile
            </button>
          </div>
        </form>
      )}

      {/* Organization Section */}
      {activeSection === 'organization' && (
        <form onSubmit={handleSave} className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-5">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
            Organization Settings
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Organization name
              </label>
              <input
                type="text"
                value={orgName}
                onChange={e => setOrgName(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden focus:border-indigo-500"
              />
            </div>

            <div className="p-3 bg-neutral-50 dark:bg-neutral-950 rounded-lg text-xs text-neutral-500 space-y-1 border border-neutral-200/80 dark:border-neutral-800">
              <p className="font-semibold text-neutral-700 dark:text-neutral-300">
                Gouvernance et confidentialité
              </p>
              <p>
                Les procès-verbaux de comités et CASEM sont centralisés sous le compte de votre organisation.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
            >
              Save organization
            </button>
          </div>
        </form>
      )}

      {/* Meeting Capture Preferences */}
      {activeSection === 'capture' && (
        <form onSubmit={handleSave} className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-5">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
            Meeting Capture Preferences
          </h2>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Preferred transcription language
              </label>
              <select
                value={language}
                onChange={e => setLanguage(e.target.value)}
                className="w-full sm:w-64 h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
              >
                <option value="fr">Français (France / Afrique de l'Ouest)</option>
                <option value="en">English (US / UK)</option>
                <option value="auto">Détection automatique Whisper</option>
              </select>
            </div>

            <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoOpen}
                  onChange={e => setAutoOpen(e.target.checked)}
                  className="rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-neutral-700 dark:text-neutral-300">
                  Auto-open meeting page after upload completes
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={audioOnly}
                  onChange={e => setAudioOnly(e.target.checked)}
                  className="rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-neutral-700 dark:text-neutral-300">
                  Audio-only default (recommandé pour réduire la taille et préserver la bande passante)
                </span>
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
            >
              Save capture preferences
            </button>
          </div>
        </form>
      )}

      {/* Integrations Section */}
      {activeSection === 'integrations' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Connected Integrations
            </h2>
            <p className="text-xs text-neutral-400">
              Les identifiants et clés API n'apparaissent jamais dans le navigateur et sont orchestrés de façon sécurisée via variables d'environnement.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {/* Chrome Extension Card */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Chrome className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Chrome Extension
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Prêt</span>
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Capture Google Meet, Zoom Web et Teams avec token de jumelage sécurisé.
                </p>
                <div className="pt-2 flex items-center justify-between">
                  <button
                    onClick={onNavigateToExtension}
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Instructions d'installation →
                  </button>
                </div>
              </div>

              {/* n8n Engine Card */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Server className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      n8n Webhook Pipeline
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Connected</span>
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Whisper, prompts de gouvernance et structuration exécutés sur votre instance n8n.
                </p>
                <div className="text-[10px] text-neutral-400 font-mono">
                  Proxy route: /api/meetings/process
                </div>
              </div>

              {/* NocoDB Card */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Puzzle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      NocoDB
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Synchronisé</span>
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Stockage centralisé des comptes rendus, décisions et métadonnées.
                </p>
                <div className="text-[10px] text-neutral-400 font-mono">
                  Table : m_meetings
                </div>
              </div>

              {/* Google Drive / Docs Card */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Google Drive & Docs
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-neutral-500 font-medium">
                    Managed by automation
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Génération automatisée des documents Google Docs avec permissions privées par défaut.
                </p>
              </div>
            </div>
          </div>

          {/* Extension Pairing Code Card */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-neutral-900 dark:text-white">
                  Code de jumelage Chrome Extension
                </h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Code temporaire à usage unique (10 min) validé côté serveur pour autoriser l'extension.
                </p>
              </div>
              <button
                onClick={fetchNewPairingCode}
                disabled={isGeneratingCode}
                className="text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 flex items-center gap-1 disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isGeneratingCode ? 'animate-spin' : ''}`} />
                <span>Générer un nouveau code</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                readOnly
                type="text"
                placeholder="Génération..."
                value={pairingCode}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/50 font-mono text-neutral-900 dark:text-white font-bold tracking-wider focus:outline-hidden"
              />
              <button
                onClick={copyToken}
                disabled={!pairingCode}
                className="px-3.5 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-50"
              >
                {copiedToken ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedToken ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
            {codeExpiry && (
              <p className="text-[10px] text-neutral-400 font-mono">
                Expire à : {new Date(codeExpiry).toLocaleTimeString()}
              </p>
            )}
          </div>

          {/* Reset Demo Data Card */}
          <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex items-center justify-between gap-4">
            <div className="text-xs">
              <p className="font-semibold text-neutral-900 dark:text-white">
                Données de démonstration
              </p>
              <p className="text-neutral-500">
                Réinitialisez les 6 réunions de test (CODIR, CASEM, Recette SAP, etc.) avec leurs statuts d'origine.
              </p>
            </div>
            <button
              onClick={() => {
                if (confirm('Réinitialiser toutes les données de test aux valeurs par défaut ?')) {
                  onResetData();
                }
              }}
              className="px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded-lg transition-colors shrink-0"
            >
              Réinitialiser les fixtures
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
