import React, { useState, useEffect } from 'react';
import {
  User,
  Building,
  Radio,
  Puzzle,
  Chrome,
  Key,
  Copy,
  Check,
  RefreshCw,
  Server,
  Database,
  AlertTriangle,
  Info,
  FileText,
  Users,
  Plus,
  Shield,
  ArrowUpRight,
  Layers
} from 'lucide-react';
import { IntegrationHealth, HealthFetchState } from '../../types/integration';
import {
  checkExtensionStatus,
  connectExtensionWithOneClick,
  CHROME_WEBSTORE_URL,
  ExtensionStatus
} from '../../lib/extension-bridge';

interface SettingsUser {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  role: string;
  organisation_id: string;
  organisation_nom?: string;
  structure_id?: string | null;
  structure_nom?: string | null;
}

export type SettingsSection =
  | 'profile'
  | 'organization'
  | 'structures'
  | 'users'
  | 'templates'
  | 'integrations'
  | 'security';

interface SettingsViewProps {
  user?: SettingsUser | null;
  onResetData: () => void;
  onNavigateToExtension?: () => void;
  defaultTab?: SettingsSection;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  onResetData,
  onNavigateToExtension,
  defaultTab = 'profile'
}) => {
  const [activeSection, setActiveSection] = useState<SettingsSection>(defaultTab);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  const fetchAuditLogs = async () => {
    setIsLoadingAudit(true);
    try {
      const res = await fetch('/api/audit?limit=50', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.events || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingAudit(false);
    }
  };

  // Profile data from authenticated session
  const userName = user ? `${user.prenom} ${user.nom}` : 'Utilisateur Connecté';
  const userEmail = user?.email || 'agent@reunitool.gouv.fr';
  const orgName = user?.organisation_nom || user?.organisation_id || 'Organisation Ministérielle';
  const userRole = user?.role || 'agent';

  const formatRole = (r: string) => {
    switch (r) {
      case 'super_admin': return 'Super Administrateur';
      case 'directeur_cabinet': return 'Directeur de Cabinet';
      case 'charge_mission': return 'Chargé de Mission';
      case 'agent': return 'Agent Habilité';
      default: return r;
    }
  };

  // Templates management state
  const [templatesList, setTemplatesList] = useState<any[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
  const [newTemplateNom, setNewTemplateNom] = useState('');
  const [newTemplateType, setNewTemplateType] = useState('Cabinet');
  const [newTemplateMd, setNewTemplateMd] = useState('# COMPTE RENDU DE SÉANCE\n\n## 1. Contexte\n## 2. Décisions prises\n## 3. Plan d\'actions');
  const [newTemplateIsDefault, setNewTemplateIsDefault] = useState(false);
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);
  const [templateMessage, setTemplateMessage] = useState<string | null>(null);

  const fetchTemplates = async () => {
    setIsLoadingTemplates(true);
    try {
      const res = await fetch('/api/templates', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setTemplatesList(data.templates || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingTemplates(false);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateNom.trim()) return;
    setIsCreatingTemplate(true);
    setTemplateMessage(null);
    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          nom: newTemplateNom,
          type_reunion: newTemplateType,
          contenu_markdown: newTemplateMd,
          est_defaut: newTemplateIsDefault
        })
      });
      if (res.ok) {
        setTemplateMessage('Modèle créé avec succès !');
        setNewTemplateNom('');
        fetchTemplates();
      } else {
        const err = await res.json();
        setTemplateMessage(`Erreur: ${err.error || 'Échec création'}`);
      }
    } catch {
      setTemplateMessage('Erreur réseau');
    } finally {
      setIsCreatingTemplate(false);
    }
  };

  // Structures management state
  interface StructureItem {
    id: string;
    organisation_id?: string;
    nom: string;
    sigle?: string | null;
    description?: string | null;
    actif?: boolean;
    created_at?: string;
  }

  const [structuresList, setStructuresList] = useState<StructureItem[]>([]);
  const [isLoadingStructures, setIsLoadingStructures] = useState(false);
  const [newStructureNom, setNewStructureNom] = useState('');
  const [newStructureSigle, setNewStructureSigle] = useState('');
  const [newStructureDesc, setNewStructureDesc] = useState('');
  const [isCreatingStructure, setIsCreatingStructure] = useState(false);
  const [structureMessage, setStructureMessage] = useState<string | null>(null);

  const fetchStructures = async () => {
    setIsLoadingStructures(true);
    try {
      const res = await fetch('/api/structures', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setStructuresList(data.structures || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingStructures(false);
    }
  };

  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStructureNom.trim()) return;
    setIsCreatingStructure(true);
    setStructureMessage(null);
    try {
      const res = await fetch('/api/structures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          nom: newStructureNom.trim(),
          sigle: newStructureSigle.trim() || undefined,
          description: newStructureDesc.trim() || undefined
        })
      });
      if (res.ok) {
        setStructureMessage('Structure créée avec succès !');
        setNewStructureNom('');
        setNewStructureSigle('');
        setNewStructureDesc('');
        fetchStructures();
      } else {
        const err = await res.json();
        setStructureMessage(`Erreur: ${err.error || 'Échec création'}`);
      }
    } catch {
      setStructureMessage('Erreur réseau');
    } finally {
      setIsCreatingStructure(false);
    }
  };

  // Users management state
  const [usersList, setUsersList] = useState<any[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserNom, setNewUserNom] = useState('');
  const [newUserPrenom, setNewUserPrenom] = useState('');
  const [newUserRole, setNewUserRole] = useState('agent');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserStructureId, setNewUserStructureId] = useState('');
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [userActionMessage, setUserActionMessage] = useState<string | null>(null);

  const fetchUsers = async () => {
    setIsLoadingUsers(true);
    try {
      const res = await fetch('/api/users', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUsersList(data.users || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail || !newUserPassword || !newUserNom) return;
    setIsCreatingUser(true);
    setUserActionMessage(null);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: newUserEmail,
          nom: newUserNom,
          prenom: newUserPrenom,
          role: newUserRole,
          structure_id: newUserStructureId || undefined,
          password: newUserPassword
        })
      });
      if (res.ok) {
        setUserActionMessage('Utilisateur créé avec succès !');
        setNewUserEmail('');
        setNewUserNom('');
        setNewUserPrenom('');
        setNewUserPassword('');
        setNewUserStructureId('');
        fetchUsers();
      } else {
        const err = await res.json();
        setUserActionMessage(`Erreur: ${err.error || 'Échec création'}`);
      }
    } catch {
      setUserActionMessage('Erreur réseau');
    } finally {
      setIsCreatingUser(false);
    }
  };

  const handleToggleUserStatus = async (userId: string, currentStatus: boolean) => {
    try {
      const res = await fetch(`/api/users/${userId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ actif: !currentStatus })
      });
      if (res.ok) {
        fetchUsers();
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (activeSection === 'structures') {
      fetchStructures();
    }
    if (activeSection === 'templates') {
      fetchTemplates();
    }
    if (activeSection === 'users') {
      fetchUsers();
      fetchStructures();
    }
    if (activeSection === 'security') {
      fetchAuditLogs();
    }
  }, [activeSection]);

  // Client-side preferences persisted in localStorage
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem('reunitool_pref_lang') || 'fr';
    } catch {
      return 'fr';
    }
  });

  const [autoOpen, setAutoOpen] = useState(() => {
    try {
      return localStorage.getItem('reunitool_pref_auto_open') === 'true';
    } catch {
      return true;
    }
  });

  const [audioOnly, setAudioOnly] = useState(() => {
    try {
      return localStorage.getItem('reunitool_pref_audio_only') !== 'false';
    } catch {
      return true;
    }
  });

  const [prefSavedMessage, setPrefSavedMessage] = useState(false);

  // Chrome Extension state
  const [extStatus, setExtStatus] = useState<ExtensionStatus | null>(null);
  const [isAutoSyncing, setIsAutoSyncing] = useState<boolean>(false);
  const [isManualPairingOpen, setIsManualPairingOpen] = useState<boolean>(false);

  // Pairing code state - explicitly on demand only
  const [pairingCode, setPairingCode] = useState<string>('');
  const [codeExpiry, setCodeExpiry] = useState<string>('');
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // Real integration health from /api/health
  const [healthState, setHealthState] = useState<HealthFetchState>({ status: 'loading' });

  const fetchHealth = async () => {
    try {
      setHealthState({ status: 'loading' });
      const res = await fetch('/api/health');
      if (res.ok) {
        const data: IntegrationHealth = await res.json();
        setHealthState({ status: 'success', data });
      } else {
        setHealthState({ status: 'error', message: `Erreur HTTP ${res.status}` });
      }
    } catch (err: any) {
      setHealthState({ status: 'error', message: err?.message || 'Serveur indisponible' });
    }
  };

  useEffect(() => {
    if (activeSection === 'integrations') {
      fetchHealth();
      checkExtensionStatus().then(setExtStatus);
    }
  }, [activeSection]);

  const handleConnectExtension = async () => {
    setIsAutoSyncing(true);
    const res = await connectExtensionWithOneClick();
    if (res.success) {
      const updated = await checkExtensionStatus();
      setExtStatus(updated);
    } else {
      alert(res.error || 'Erreur lors de la connexion de l’extension');
    }
    setIsAutoSyncing(false);
  };

  const fetchNewPairingCode = async () => {
    setIsGeneratingCode(true);
    setGenerateError(null);
    try {
      const res = await fetch('/api/extension/pairing-code', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setPairingCode(data.code || '');
        setCodeExpiry(data.expiresAt || '');
      } else {
        setGenerateError('Impossible de générer le code (accès refusé ou route indisponible)');
      }
    } catch {
      setGenerateError('Le serveur local est injoignable');
    } finally {
      setIsGeneratingCode(false);
    }
  };

  const copyToken = () => {
    if (pairingCode) {
      navigator.clipboard.writeText(pairingCode);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    }
  };

  const handleSaveCapturePrefs = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem('reunitool_pref_lang', language);
      localStorage.setItem('reunitool_pref_auto_open', String(autoOpen));
      localStorage.setItem('reunitool_pref_audio_only', String(audioOnly));
      setPrefSavedMessage(true);
      setTimeout(() => setPrefSavedMessage(false), 2000);
    } catch (err) {
      console.warn('Storage unavailable', err);
    }
  };

  const isDemoMode = typeof import.meta !== 'undefined' && import.meta.env?.VITE_DATA_MODE === 'demo';

  return (
    <div className="p-6 sm:p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-200">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
          Paramètres
        </h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Gérez votre profil, vos préférences locales de capture et consultez la santé réelle des intégrations.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-800 gap-6 text-xs font-medium overflow-x-auto">
        {[
          { id: 'profile' as const, label: 'Profil', icon: User },
          { id: 'organization' as const, label: 'Organisation', icon: Building },
          ...(['super_admin', 'directeur_cabinet'].includes(userRole)
            ? [
                { id: 'structures' as const, label: 'Directions & Structures', icon: Layers },
                { id: 'users' as const, label: 'Utilisateurs', icon: Users }
              ]
            : []),
          ...(['super_admin', 'directeur_cabinet'].includes(userRole)
            ? [{ id: 'templates' as const, label: 'Modèles de documents', icon: FileText }]
            : []),
          { id: 'integrations' as const, label: 'Intégrations', icon: Puzzle },
          { id: 'security' as const, label: 'Sécurité & Audit', icon: Shield }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id as any)}
              className={`pb-3 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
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

      {/* Profile Section (Read-only without fake save) */}
      {activeSection === 'profile' && (
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Profil utilisateur
            </h2>
            <span className="text-[11px] font-mono text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded">
              Lecture seule
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 font-bold text-lg flex items-center justify-center uppercase">
              {(user?.prenom?.[0] || 'U')}{(user?.nom?.[0] || 'S')}
            </div>
            <div>
              <p className="text-xs font-semibold text-neutral-900 dark:text-white">
                {userName}
              </p>
              <p className="text-[11px] text-neutral-400">
                {formatRole(userRole)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Nom complet
              </label>
              <input
                readOnly
                type="text"
                value={userName}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/60 text-neutral-600 dark:text-neutral-300 cursor-not-allowed focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Adresse email
              </label>
              <input
                readOnly
                type="email"
                value={userEmail}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/60 text-neutral-600 dark:text-neutral-300 cursor-not-allowed focus:outline-hidden"
              />
            </div>

            {user?.structure_nom && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                  Direction / Structure de rattachement
                </label>
                <input
                  readOnly
                  type="text"
                  value={user.structure_nom}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/60 text-neutral-600 dark:text-neutral-300 cursor-not-allowed focus:outline-hidden"
                />
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center gap-2 text-xs text-neutral-500">
            <Info className="w-4 h-4 text-neutral-400 shrink-0" />
            <span>L'édition de profil utilisateur sera synchronisée avec l'annuaire ministériel (SSO).</span>
          </div>

          <form onSubmit={handleSaveCapturePrefs} className="pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-neutral-900 dark:text-white uppercase tracking-wider">
                Préférences locales de capture
              </h3>
              {prefSavedMessage && (
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  Préférences enregistrées
                </span>
              )}
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Langue de transcription préférée
                </label>
                <select
                  value={language}
                  onChange={e => setLanguage(e.target.value)}
                  className="w-full sm:w-64 h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                >
                  <option value="fr">Français (France / Afrique de l'Ouest)</option>
                  <option value="en">English (US / UK)</option>
                  <option value="auto">Détection automatique</option>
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
                    Ouvrir automatiquement le détail de la séance après enregistrement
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
                    Capture audio souveraine (Opus 64 kbps optimisé pour Whisper)
                  </span>
                </label>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition-colors"
              >
                Enregistrer les préférences
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Organization Section */}
      {activeSection === 'organization' && (
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Organisation & Périmètre
            </h2>
            <span className="text-[11px] font-mono text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded">
              Multi-tenant RLS
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Nom de l'organisation
              </label>
              <input
                readOnly
                type="text"
                value={orgName}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/60 text-neutral-600 dark:text-neutral-300 cursor-not-allowed focus:outline-hidden"
              />
            </div>

            <div className="p-3.5 bg-neutral-50 dark:bg-neutral-950 rounded-lg text-xs space-y-2 border border-neutral-200/80 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-neutral-700 dark:text-neutral-300">
                  Directions & Structures administratives
                </p>
                {['super_admin', 'directeur_cabinet'].includes(userRole) && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('structures')}
                    className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 underline cursor-pointer"
                  >
                    Gérer les structures &rarr;
                  </button>
                )}
              </div>
              <p className="text-neutral-500 text-[11px]">
                REUNItool prend en charge la hiérarchie institutionnelle complète (Cabinet, Secrétariat Général, Directions Générales et Opérationnelles) avec affectation fine des agents et des séances de travail.
              </p>
            </div>

            <div className="p-3 bg-neutral-50 dark:bg-neutral-950 rounded-lg text-xs text-neutral-500 space-y-1 border border-neutral-200/80 dark:border-neutral-800">
              <p className="font-semibold text-neutral-700 dark:text-neutral-300">
                Gouvernance et confidentialité (v2.5)
              </p>
              <p>
                Toutes les séances de travail et procès-verbaux sont cloisonnés au niveau PostgreSQL par organisation via <code className="font-mono text-[10px] bg-neutral-200/70 dark:bg-neutral-800 px-1 py-0.5 rounded">app.current_org_id</code>. Les réunions confidentielles sont réservées au Directeur de Cabinet et au Super Administrateur.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Structures Section */}
      {activeSection === 'structures' && (
        <div className="space-y-6">
          {/* Create new structure form */}
          <form onSubmit={handleCreateStructure} className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Nouvelle Direction ou Structure</span>
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Définissez les directions métiers ou services administratifs de votre organisation.
                </p>
              </div>

              <button
                type="submit"
                disabled={isCreatingStructure || !newStructureNom.trim()}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Créer la structure</span>
              </button>
            </div>

            {structureMessage && (
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                {structureMessage}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Nom de la direction / structure
                </label>
                <input
                  type="text"
                  placeholder="Ex : Direction des Systèmes d'Information"
                  value={newStructureNom}
                  onChange={e => setNewStructureNom(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Sigle / Acronyme
                </label>
                <input
                  type="text"
                  placeholder="Ex : DSI"
                  value={newStructureSigle}
                  onChange={e => setNewStructureSigle(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden uppercase"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Description / Missions du pôle (facultatif)
                </label>
                <input
                  type="text"
                  placeholder="Périmètre d'action, rattachement hiérarchique..."
                  value={newStructureDesc}
                  onChange={e => setNewStructureDesc(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                />
              </div>
            </div>
          </form>

          {/* List existing structures */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Structures et Directions actives ({structuresList.length})
              </h3>
              <button
                type="button"
                onClick={fetchStructures}
                className="px-2.5 py-1 text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded flex items-center gap-1 border border-neutral-200 dark:border-neutral-700 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingStructures ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
            </div>

            {isLoadingStructures ? (
              <p className="text-xs text-neutral-400 py-6 text-center">Chargement des structures...</p>
            ) : structuresList.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">Aucune structure configurée dans votre organisation.</p>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {structuresList.map(s => (
                  <div key={s.id} className="py-3.5 flex items-center justify-between first:pt-0 last:pb-0">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                          {s.nom}
                        </span>
                        {s.sigle && (
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-semibold">
                            {s.sigle}
                          </span>
                        )}
                      </div>
                      {s.description && (
                        <p className="text-[11px] text-neutral-500">
                          {s.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-mono text-neutral-400">
                        {s.created_at ? new Date(s.created_at).toLocaleDateString() : ''}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        Actif
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Truthful Integrations Section */}
      {activeSection === 'integrations' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Santé des services & Intégrations
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Statuts réels vérifiés dynamiquement via <code className="font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">GET /api/health</code>.
                </p>
              </div>
              <button
                onClick={fetchHealth}
                className="px-2.5 py-1 text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded flex items-center gap-1 border border-neutral-200 dark:border-neutral-700"
              >
                <RefreshCw className={`w-3 h-3 ${healthState.status === 'loading' ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
            </div>

            {/* Integration Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {/* 1. REUNItool Backend API */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Server className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Backend REUNItool
                    </span>
                  </div>
                  {healthState.status === 'loading' ? (
                    <span className="text-[11px] text-neutral-400">Vérification...</span>
                  ) : healthState.status === 'success' && healthState.data.server === 'ok' ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      Opérationnel
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                      Indisponible
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-neutral-500">
                  Serveur proxy Express, validation binaire des flux audio et gestion des sessions.
                </p>
              </div>

              {/* 2. PostgreSQL Database */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      PostgreSQL (RLS)
                    </span>
                  </div>
                  {healthState.status === 'loading' ? (
                    <span className="text-[11px] text-neutral-400">Vérification...</span>
                  ) : healthState.status === 'success' && healthState.data.database === 'ok' ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      Connecté
                    </span>
                  ) : healthState.status === 'success' && healthState.data.database === 'fallback' ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Fallback développement
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                      Erreur
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-neutral-500">
                  {healthState.status === 'success' && healthState.data.database === 'fallback'
                    ? 'DATABASE_URL non configuré ; le système utilise le stockage local de développement.'
                    : 'Base relationnelle souveraine avec politiques Row Level Security multi-tenant.'}
                </p>
              </div>

              {/* 3. n8n Pipeline */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Puzzle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Pipeline n8n
                    </span>
                  </div>
                  {healthState.status === 'loading' ? (
                    <span className="text-[11px] text-neutral-400">Vérification...</span>
                  ) : healthState.status === 'success' && healthState.data.n8n_configured ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                      Configuré
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                      Non configuré
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-neutral-500">
                  Webhook intake de transmission des fichiers audio vers Whisper et le modèle de synthèse.
                </p>
                {healthState.status === 'success' && !healthState.data.callback_secret_configured && (
                  <div className="flex items-center gap-1.5 text-[10px] text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>Secret de callback webhook non configuré dans l'environnement</span>
                  </div>
                )}
              </div>

              {/* 4. Chrome Extension */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Chrome className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Extension Chrome
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    Jumelage disponible
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Capte les réunions Meet, Zoom et Teams en flux audio haute fidélité (son de l'onglet + micro local mixés).
                </p>
              </div>

              {/* 5. Google Drive & Docs */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-2.5 md:col-span-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-neutral-500" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Google Drive & Docs
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                    Géré par n8n
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  La création des Google Docs et l'export DOCX sont exécutés directement par le workflow d'automatisation n8n sans dépendance OAuth côté client.
                </p>
              </div>
            </div>
          </div>

          {/* Extension Chrome & Visioconférences Integration Card */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Chrome className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-neutral-900 dark:text-white">
                    Extension REUNItool pour visioconférences
                  </h3>
                  <p className="text-[11px] text-neutral-400 mt-0.5">
                    Google Meet · Zoom · Microsoft Teams
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {extStatus?.installed && extStatus?.paired ? (
                  <span className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>Extension connectée</span>
                  </span>
                ) : extStatus?.installed ? (
                  <button
                    type="button"
                    onClick={handleConnectExtension}
                    disabled={isAutoSyncing}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isAutoSyncing ? 'animate-spin' : ''}`} />
                    <span>{isAutoSyncing ? 'Connexion de l’extension…' : 'Connecter l’extension'}</span>
                  </button>
                ) : CHROME_WEBSTORE_URL ? (
                  <a
                    href={CHROME_WEBSTORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <span>Installer l’extension</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-[11px] text-neutral-400 italic">
                    Web Store URL non configurée
                  </span>
                )}
              </div>
            </div>

            {/* Optional manual pairing toggle for air-gapped / recovery mode */}
            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80">
              <button
                type="button"
                onClick={() => setIsManualPairingOpen(!isManualPairingOpen)}
                className="text-[11px] text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 flex items-center gap-1 cursor-pointer"
              >
                <span>{isManualPairingOpen ? '▼' : '▶'} Options de jumelage manuel</span>
              </button>

              {isManualPairingOpen && (
                <div className="mt-3 p-3.5 rounded-lg bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-700/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-neutral-600 dark:text-neutral-300">
                      Code temporaire (10 minutes) en cas d'utilisation hors-ligne ou sur poste restreint :
                    </span>
                    <button
                      type="button"
                      onClick={fetchNewPairingCode}
                      disabled={isGeneratingCode}
                      className="px-2.5 py-1 text-xs font-medium bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200 rounded hover:bg-neutral-300 dark:hover:bg-neutral-600 transition-colors"
                    >
                      {pairingCode ? 'Régénérer' : 'Générer un code'}
                    </button>
                  </div>
                  {generateError && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">{generateError}</p>
                  )}
                  {pairingCode && (
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        type="text"
                        value={pairingCode}
                        className="w-full h-8 px-2 text-xs rounded border border-neutral-200 dark:border-neutral-700 font-mono font-bold tracking-widest bg-white dark:bg-neutral-900"
                      />
                      <button
                        type="button"
                        onClick={copyToken}
                        className="px-2.5 h-8 bg-indigo-600 hover:bg-indigo-700 text-white text-xs rounded flex items-center gap-1 transition-colors"
                      >
                        {copiedToken ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedToken ? 'Copié' : 'Copier'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Reset Demo Data Card - STRICTLY visible only in demo mode */}
          {isDemoMode && (
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex items-center justify-between gap-4">
              <div className="text-xs">
                <p className="font-semibold text-neutral-900 dark:text-white">
                  Données de démonstration
                </p>
                <p className="text-neutral-500">
                  Réinitialise les réunions de démonstration locales.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (confirm('Réinitialiser les réunions de démonstration ?')) {
                    onResetData();
                  }
                }}
                className="px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded-lg transition-colors shrink-0"
              >
                Réinitialiser les fixtures
              </button>
            </div>
          )}
        </div>
      )}

      {/* Templates Section */}
      {activeSection === 'templates' && (
        <div className="space-y-6">
          {/* Create new template form */}
          <form onSubmit={handleCreateTemplate} className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Nouveau Modèle de Document</span>
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Définissez un gabarit ministériel pour structurer les comptes rendus et synthèses.
                </p>
              </div>

              <button
                type="submit"
                disabled={isCreatingTemplate || !newTemplateNom.trim()}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Créer le modèle</span>
              </button>
            </div>

            {templateMessage && (
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                {templateMessage}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Nom du gabarit
                </label>
                <input
                  type="text"
                  placeholder="Ex : Réunion de Cabinet Hebdomadaire"
                  value={newTemplateNom}
                  onChange={e => setNewTemplateNom(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Type de séance
                </label>
                <input
                  type="text"
                  placeholder="Ex : Cabinet, CODIR, Bilatérale..."
                  value={newTemplateType}
                  onChange={e => setNewTemplateType(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Structure Markdown par défaut
              </label>
              <textarea
                rows={4}
                value={newTemplateMd}
                onChange={e => setNewTemplateMd(e.target.value)}
                className="w-full p-3 font-mono text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer select-none text-xs">
              <input
                type="checkbox"
                checked={newTemplateIsDefault}
                onChange={e => setNewTemplateIsDefault(e.target.checked)}
                className="rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-neutral-700 dark:text-neutral-300">
                Définir comme modèle par défaut de l'organisation
              </span>
            </label>
          </form>

          {/* List existing templates */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Modèles enregistrés ({templatesList.length})
            </h3>

            {isLoadingTemplates ? (
              <p className="text-xs text-neutral-400 py-4 text-center">Chargement des modèles...</p>
            ) : templatesList.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4 text-center">Aucun modèle pour le moment.</p>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {templatesList.map(tpl => (
                  <div key={tpl.id} className="py-3.5 space-y-2 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                          {tpl.nom}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-mono">
                          {tpl.type_reunion}
                        </span>
                        {tpl.est_defaut && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-semibold">
                            Défaut
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-neutral-400">
                        {new Date(tpl.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <pre className="text-[11px] font-mono p-2.5 bg-neutral-50 dark:bg-neutral-800/60 rounded border border-neutral-100 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 max-h-24 overflow-y-auto whitespace-pre-wrap">
                      {tpl.contenu_markdown}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Users Section */}
      {activeSection === 'users' && (
        <div className="space-y-6">
          {/* Create user form */}
          <form onSubmit={handleCreateUser} className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Créer un Utilisateur</span>
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Ajoutez un collaborateur ministériel avec un rôle et des permissions sécurisées par RLS.
                </p>
              </div>

              <button
                type="submit"
                disabled={isCreatingUser || !newUserEmail || !newUserPassword || !newUserNom}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Enregistrer</span>
              </button>
            </div>

            {userActionMessage && (
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                {userActionMessage}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Nom
                </label>
                <input
                  type="text"
                  placeholder="Dupont"
                  value={newUserNom}
                  onChange={e => setNewUserNom(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Prénom
                </label>
                <input
                  type="text"
                  placeholder="Jean"
                  value={newUserPrenom}
                  onChange={e => setNewUserPrenom(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Adresse email
                </label>
                <input
                  type="email"
                  placeholder="jean.dupont@reunitool.gouv.fr"
                  value={newUserEmail}
                  onChange={e => setNewUserEmail(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Rôle ministériel
                </label>
                <select
                  value={newUserRole}
                  onChange={e => setNewUserRole(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                >
                  <option value="agent">Agent Habilité</option>
                  <option value="charge_mission">Chargé de Mission</option>
                  <option value="directeur_cabinet">Directeur de Cabinet</option>
                  <option value="super_admin">Super Administrateur</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Direction / Structure de rattachement
                </label>
                <select
                  value={newUserStructureId}
                  onChange={e => setNewUserStructureId(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                >
                  <option value="">-- Sans structure spécifique --</option>
                  {structuresList.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.nom} {s.sigle ? `(${s.sigle})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Mot de passe temporaire (min 8 car.)
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={newUserPassword}
                  onChange={e => setNewUserPassword(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                  required
                  minLength={8}
                />
              </div>
            </div>
          </form>

          {/* List existing users */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Utilisateurs ({usersList.length})
            </h3>

            {isLoadingUsers ? (
              <p className="text-xs text-neutral-400 py-4 text-center">Chargement des utilisateurs...</p>
            ) : usersList.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4 text-center">Aucun utilisateur.</p>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {usersList.map(u => (
                  <div key={u.id} className="py-3 flex items-center justify-between first:pt-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 font-bold text-xs flex items-center justify-center uppercase">
                        {(u.prenom?.[0] || '')}{(u.nom?.[0] || 'U')}
                      </div>
                      <div>
                        <p className="text-xs font-medium text-neutral-900 dark:text-white">
                          {u.prenom} {u.nom}
                        </p>
                        <p className="text-[11px] text-neutral-400">
                          {u.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {u.structure_nom && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 font-medium">
                          {u.structure_sigle || u.structure_nom}
                        </span>
                      )}
                      <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        {formatRole(u.role)}
                      </span>

                      <button
                        onClick={() => handleToggleUserStatus(u.id, u.actif)}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                          u.actif
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                        title="Cliquer pour changer le statut"
                      >
                        {u.actif ? 'Actif' : 'Inactif'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Security & Audit Section */}
      {activeSection === 'security' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Posture de Sécurité & Conformité
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Garanties d'intégrité, chiffrement souverain et isolation cryptographique multi-tenant.
                </p>
              </div>
              <span className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                RLS Actif & Vérifié
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-1">
                <p className="text-[11px] font-medium text-neutral-500">Isolation des données</p>
                <p className="text-xs font-semibold text-neutral-900 dark:text-white">PostgreSQL RLS strict</p>
                <p className="text-[10px] text-neutral-400">Cloisonnement au niveau base par organisation_id</p>
              </div>
              <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-1">
                <p className="text-[11px] font-medium text-neutral-500">Chiffrement des mots de passe</p>
                <p className="text-xs font-semibold text-neutral-900 dark:text-white">Argon2id v19</p>
                <p className="text-[10px] text-neutral-400">m=64Mo, t=3 passes, p=4 parallélisme</p>
              </div>
              <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-1">
                <p className="text-[11px] font-medium text-neutral-500">Authentification API</p>
                <p className="text-xs font-semibold text-neutral-900 dark:text-white">Cookie HttpOnly / SHA-256</p>
                <p className="text-[10px] text-neutral-400">Zéro token d'accès stocké en clair</p>
              </div>
            </div>
          </div>

          {/* Audit Trail */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Journal d'audit ministériel ({auditLogs.length})
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Traçabilité des actions, validations officielles et modifications de comptes rendus.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchAuditLogs}
                className="px-2.5 py-1 text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded flex items-center gap-1 border border-neutral-200 dark:border-neutral-700"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingAudit ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
            </div>

            {isLoadingAudit ? (
              <p className="text-xs text-neutral-400 py-6 text-center">Chargement du journal d'audit...</p>
            ) : auditLogs.length === 0 ? (
              <p className="text-xs text-neutral-400 py-6 text-center">Aucun événement d'audit enregistré.</p>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
                {auditLogs.map((log: any) => (
                  <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div className="flex items-start gap-2.5">
                      <span className="font-mono text-[10px] text-neutral-400 shrink-0 pt-0.5">
                        {new Date(log.created_at).toLocaleDateString()} {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <div>
                        <p className="font-medium text-neutral-900 dark:text-white">
                          {log.description}
                        </p>
                        {log.reunion_titre && (
                          <p className="text-[11px] text-neutral-400">
                            Séance : {log.reunion_titre}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto pl-16 sm:pl-0">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                        {log.type_action}
                      </span>
                      {log.utilisateur_nom && (
                        <span className="text-[10px] text-neutral-500 font-medium">
                          {log.utilisateur_nom}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
