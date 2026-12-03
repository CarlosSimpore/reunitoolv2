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
  const isDemoMode = import.meta.env.VITE_DATA_MODE === 'demo';
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<SettingsSection>(defaultTab);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  const fetchAuditLogs = async () => {
    if (isDemoMode) return;
    setSettingsError(null);
    setIsLoadingAudit(true);
    try {
      const res = await fetch('/api/audit?limit=50', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.events || []);
      } else { throw new Error('Le journal n’a pas pu être chargé.'); }
    } catch (e) {
      setSettingsError(e instanceof Error ? e.message : 'Le chargement a échoué.');
    } finally {
      setIsLoadingAudit(false);
    }
  };

  // Profile data from authenticated session
  const userName = user ? `${user.prenom} ${user.nom}` : 'Utilisateur Connecté';
  const userEmail = user?.email || 'Non renseigné';
  const orgName = user?.organisation_nom || 'Organisation non renseignée';
  const userRole = user?.role || 'agent';
  const canManageOrganization = ['super_admin', 'directeur_cabinet'].includes(userRole);
  const settingsGroups = [
    {
      label: 'Mon compte',
      items: [
        { id: 'profile' as const, label: 'Profil', icon: User },
        { id: 'security' as const, label: 'Sécurité et audit', icon: Shield }
      ]
    },
    {
      label: 'Organisation',
      items: [
        { id: 'organization' as const, label: 'Organisation', icon: Building },
        ...(canManageOrganization
          ? [
              { id: 'structures' as const, label: 'Directions et structures', icon: Layers },
              { id: 'users' as const, label: 'Utilisateurs', icon: Users }
            ]
          : [])
      ]
    },
    {
      label: 'Outils',
      items: [
        ...(canManageOrganization
          ? [{ id: 'templates' as const, label: 'Modèles de comptes rendus', icon: FileText }]
          : []),
        { id: 'integrations' as const, label: 'Intégrations', icon: Puzzle }
      ]
    }
  ];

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
  const [newTemplateFile, setNewTemplateFile] = useState<File | null>(null);
  const [templateFileKey, setTemplateFileKey] = useState(0);
  const [newTemplateMd, setNewTemplateMd] = useState('Compte rendu de réunion\n\n1. Contexte\n2. Décisions prises\n3. Actions : responsable et échéance');
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);
  const [templateMessage, setTemplateMessage] = useState<string | null>(null);

  const fetchTemplates = async () => {
    if (isDemoMode) return;
    setSettingsError(null);
    setIsLoadingTemplates(true);
    try {
      const res = await fetch('/api/templates', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setTemplatesList(data.templates || []);
      } else { throw new Error('Les modèles n’ont pas pu être chargés.'); }
    } catch (e) {
      setSettingsError(e instanceof Error ? e.message : 'Le chargement a échoué.');
    } finally {
      setIsLoadingTemplates(false);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) { setSettingsError('La gestion de votre organisation est disponible dans votre espace connecté.'); return; }
    if (isDemoMode) { setSettingsError('Les modèles se configurent dans votre espace connecté.'); return; }
    if (!newTemplateNom.trim()) return;
    setIsCreatingTemplate(true);
    setTemplateMessage(null);
    try {
      const payload = new FormData();
      payload.set('nom', newTemplateNom.trim());
      payload.set('document_type', 'REUNION_STANDARD');
      payload.set('description', newTemplateMd.trim());
      if (newTemplateFile) payload.set('file', newTemplateFile);
      else payload.set('contenu_markdown', newTemplateMd);
      const res = await fetch('/api/templates', {method:'POST', credentials:'include', body:payload});
      if (res.ok) {
        setTemplateMessage('Modèle créé avec succès !');
        setNewTemplateNom('');
        setNewTemplateFile(null);
        setTemplateFileKey(key=>key+1);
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
  const [structuresError, setStructuresError] = useState('');
  const [newStructureNom, setNewStructureNom] = useState('');
  const [newStructureSigle, setNewStructureSigle] = useState('');
  const [newStructureDesc, setNewStructureDesc] = useState('');
  const [isCreatingStructure, setIsCreatingStructure] = useState(false);
  const [structureMessage, setStructureMessage] = useState<string | null>(null);

  const fetchStructures = async () => {
    if (isDemoMode) return;
    setSettingsError(null);
    setIsLoadingStructures(true);
    setStructuresError('');
    try {
      const res = await fetch('/api/structures', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setStructuresList((data.structures || []).filter((structure: StructureItem)=>structure.actif));
      } else { throw new Error('Les structures n’ont pas pu être chargées.'); }
    } catch (e) {
      setStructuresError(e instanceof Error ? e.message : 'Les structures sont indisponibles.');
      setStructuresList([]);
      setNewUserStructureId('');
    } finally {
      setIsLoadingStructures(false);
    }
  };

  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) { setSettingsError('La gestion de votre organisation est disponible dans votre espace connecté.'); return; }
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
    if (isDemoMode) return;
    setSettingsError(null);
    setIsLoadingUsers(true);
    try {
      const res = await fetch('/api/users', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUsersList(data.users || []);
      } else { throw new Error('Les utilisateurs n’ont pas pu être chargés.'); }
    } catch (e) {
      setSettingsError(e instanceof Error ? e.message : 'Le chargement a échoué.');
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) { setSettingsError('La gestion de votre organisation est disponible dans votre espace connecté.'); return; }
    if (!newUserEmail || !newUserPassword || !newUserNom || !newUserPrenom) return;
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
    if (isDemoMode) return;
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
      setSettingsError(e instanceof Error ? e.message : 'Le chargement a échoué.');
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
    if (isDemoMode) return;
    setSettingsError(null);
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
    if (!isDemoMode && activeSection === 'integrations') {
      fetchHealth();
      checkExtensionStatus().then(setExtStatus);
    }
  }, [activeSection]);

  const handleConnectExtension = async () => {
    setIsAutoSyncing(true); setSettingsError(null);
    try {
      const result = await connectExtensionWithOneClick();
      if (!result.success) throw new Error(result.error || 'La connexion de l’extension a échoué.');
      setExtStatus(await checkExtensionStatus());
    } catch (error) { setSettingsError(error instanceof Error ? error.message : 'La connexion de l’extension a échoué.'); }
    finally { setIsAutoSyncing(false); }
  };

  const fetchNewPairingCode = async () => {
    if (isDemoMode) return;
    setSettingsError(null);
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
      navigator.clipboard.writeText(pairingCode).then(() => { setCopiedToken(true); setTimeout(() => setCopiedToken(false), 2000); }).catch(() => setSettingsError('La copie du code a échoué. Sélectionnez-le pour le copier.'));
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 p-5 sm:space-y-7 sm:p-7 2xl:p-8 animate-in fade-in duration-200">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
          Paramètres
        </h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Votre profil, votre organisation et les services utiles à vos séances.
        </p>
      </div>

      {isDemoMode && <p className="workspace-notice">Espace de démonstration · La gestion des utilisateurs, des modèles et des intégrations est disponible dans votre espace connecté.</p>}
      {settingsError && <p className="workspace-error" role="alert">{settingsError}</p>}
      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start lg:gap-7 xl:gap-9">
        <label className="block lg:hidden">
          <span className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-300">Rubrique des paramètres</span>
          <select
            aria-label="Rubrique des paramètres"
            value={activeSection}
            onChange={event => setActiveSection(event.target.value as SettingsSection)}
            className="h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-800 shadow-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
          >
            {settingsGroups.map(group => (
              <optgroup key={group.label} label={group.label}>
                {group.items.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </optgroup>
            ))}
          </select>
        </label>

        <nav aria-label="Navigation des paramètres" className="hidden rounded-xl border border-neutral-200 bg-white p-2 shadow-xs dark:border-neutral-800 dark:bg-neutral-900 lg:block lg:sticky lg:top-6">
          {settingsGroups.map(group => (
            <div key={group.label} className="mb-3 last:mb-0">
              <h2 className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-400 dark:text-neutral-500">
                {group.label}
              </h2>
              <div className="space-y-0.5">
                {group.items.map(item => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setActiveSection(item.id)}
                      className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="min-w-0 space-y-6">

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
              <label htmlFor="settings-field-1" className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Nom complet
              </label>
              <input id="settings-field-1"
                readOnly
                type="text"
                value={userName}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/60 text-neutral-600 dark:text-neutral-300 cursor-not-allowed focus:outline-hidden"
              />
            </div>

            <div>
              <label htmlFor="settings-field-2" className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Adresse email
              </label>
              <input id="settings-field-2"
                readOnly
                type="email"
                value={userEmail}
                className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800/60 text-neutral-600 dark:text-neutral-300 cursor-not-allowed focus:outline-hidden"
              />
            </div>

            {user?.structure_nom && (
              <div className="sm:col-span-2">
                <label htmlFor="settings-field-3" className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                  Direction / Structure de rattachement
                </label>
                <input id="settings-field-3"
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
            <span>Pour modifier votre identité ou vos accès, contactez l’administrateur de votre organisation.</span>
          </div>

          <p className="workspace-notice">Les options de source audio et de capture se choisissent au démarrage de chaque enregistrement.</p>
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
              Votre organisation
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="settings-field-4" className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                Nom de l'organisation
              </label>
              <input id="settings-field-4"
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
                Renseignez les structures réelles de votre organisation, puis rattachez-y vos collaborateurs.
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
                <label htmlFor="settings-field-5" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Nom de la direction / structure
                </label>
                <input id="settings-field-5"
                  type="text"
                  placeholder="Ex : Direction des Systèmes d'Information"
                  value={newStructureNom}
                  onChange={e => setNewStructureNom(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label htmlFor="settings-field-6" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Sigle / Acronyme
                </label>
                <input id="settings-field-6"
                  type="text"
                  placeholder="Ex : DSI"
                  value={newStructureSigle}
                  onChange={e => setNewStructureSigle(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden uppercase"
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="settings-field-7" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Description / Missions du pôle (facultatif)
                </label>
                <input id="settings-field-7"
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

      {activeSection === 'integrations' && isDemoMode && <div className="workspace-empty"><h3>Découvrez le parcours avec des données fictives.</h3><p>Les connexions à l’extension et aux services externes se configurent dans votre espace réel.</p><button type="button" className="workspace-toolbar-button" onClick={() => { localStorage.removeItem('reunitool_demo_action_statuses'); onResetData(); }}>Réinitialiser les dossiers de démonstration</button></div>}
      {/* Truthful Integrations Section */}
      {activeSection === 'integrations' && !isDemoMode && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Santé des services & Intégrations
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Disponibilité des services signalée par le serveur de votre espace.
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
                      Service REUNItool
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
                  Accès à vos dossiers, aux enregistrements et aux comptes rendus.
                </p>
              </div>

              {/* 2. PostgreSQL Database */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Stockage des dossiers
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
                      Stockage de développement
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                      Erreur
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-neutral-500">
                  {healthState.status === 'success' && healthState.data.database === 'fallback'
                    ? 'Cet espace utilise un stockage local de développement.'
                    : 'Conservation des dossiers de votre organisation.'}
                </p>
              </div>

              {/* 3. n8n Pipeline */}
              <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-950/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Puzzle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Préparation des comptes rendus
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
                  Transcription et préparation du projet de compte rendu à partir de vos sources.
                </p>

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
                    {extStatus?.paired ? 'Connectée' : extStatus?.installed ? 'À connecter' : 'Non détectée'}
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
                    Selon votre configuration
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Les liens vers les documents générés apparaissent dans chaque dossier lorsqu’ils sont disponibles.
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
                    Installation disponible auprès de votre administrateur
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
                      Code temporaire pour connecter l’extension sur un poste restreint :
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
                        aria-label="Code de connexion temporaire de l’extension" value={pairingCode}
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
                  <span>Nouveau modèle de compte rendu</span>
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Importez un exemple Word ou PDF, ou décrivez la structure de votre compte rendu.
                </p>
              </div>

              <button
                type="submit"
                disabled={isDemoMode || isCreatingTemplate || !newTemplateNom.trim()}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Créer le modèle</span>
              </button>
            </div>

            {templateMessage && (
              <p role={templateMessage.startsWith('Erreur') ? 'alert' : 'status'} className={templateMessage.startsWith('Erreur') ? 'workspace-error' : 'workspace-notice'}>
                {templateMessage}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="settings-field-8" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Nom du modèle
                </label>
                <input id="settings-field-8"
                  type="text"
                  placeholder="Ex : Réunion de Cabinet Hebdomadaire"
                  value={newTemplateNom}
                  onChange={e => setNewTemplateNom(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label htmlFor="template-reference" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">Exemple Word ou PDF · facultatif</label>
                <input key={templateFileKey} id="template-reference" type="file" hidden accept=".pdf,.docx,.doc" onChange={event=>setNewTemplateFile(event.target.files?.[0] || null)} />
                <button type="button" className="workspace-toolbar-button" onClick={()=>document.getElementById('template-reference')?.click()}>Choisir un Word ou PDF</button>
                <span className="block text-xs text-neutral-500 mt-2 break-all">{newTemplateFile?.name || 'Aucun fichier choisi'}</span>
              </div>
            </div>
            <p className="text-xs text-neutral-500">Ce fichier sert de référence au traitement. Un Word modifiable facilite la réutilisation de la présentation ; la mise en page d’un PDF doit être vérifiée sur le résultat généré.</p>
            <div>
              <label htmlFor="settings-field-10" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Rubriques et consignes de rédaction
              </label>
              <textarea id="settings-field-10"
                rows={4}
                value={newTemplateMd}
                onChange={e => setNewTemplateMd(e.target.value)}
                className="w-full p-3 font-mono text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
              />
            </div>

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
                          {tpl.name || tpl.nom}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 font-mono">
                          {tpl.mime_type === 'application/pdf' ? 'PDF' : tpl.mime_type === 'text/markdown' ? 'Structure rédigée' : 'Word'}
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
                    <a className="workspace-text-link" href={`/api/templates/${tpl.id}/download`}>Télécharger la référence</a>
                    <pre className="text-[11px] font-mono p-2.5 bg-neutral-50 dark:bg-neutral-800/60 rounded border border-neutral-100 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 max-h-24 overflow-y-auto whitespace-pre-wrap">
                      {tpl.description || tpl.contenu_markdown}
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
                  Ajoutez un collaborateur, choisissez ses droits et rattachez-le à une structure existante si nécessaire.
                </p>
              </div>

              <button
                type="submit"
                disabled={isDemoMode || isCreatingUser || !newUserEmail || !newUserPassword || !newUserNom || !newUserPrenom}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Enregistrer</span>
              </button>
            </div>

            {userActionMessage && (
              <p role={userActionMessage.startsWith('Erreur') ? 'alert' : 'status'} className={userActionMessage.startsWith('Erreur') ? 'workspace-error' : 'workspace-notice'}>
                {userActionMessage}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="settings-field-11" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Nom
                </label>
                <input id="settings-field-11"
                  type="text"
                  placeholder="Dupont"
                  value={newUserNom}
                  onChange={e => setNewUserNom(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label htmlFor="settings-field-12" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Prénom
                </label>
                <input id="settings-field-12" required
                  type="text"
                  placeholder="Jean"
                  value={newUserPrenom}
                  onChange={e => setNewUserPrenom(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                />
              </div>

              <div>
                <label htmlFor="settings-field-13" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Adresse email
                </label>
                <input id="settings-field-13"
                  type="email"
                  placeholder="jean.dupont@reunitool.gouv.fr"
                  value={newUserEmail}
                  onChange={e => setNewUserEmail(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label htmlFor="settings-field-14" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Rôle ministériel
                </label>
                <select id="settings-field-14"
                  value={newUserRole}
                  onChange={e => setNewUserRole(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                >
                  <option value="agent">Agent Habilité</option>
                  <option value="charge_mission">Chargé de Mission</option>
                  <option value="directeur_cabinet">Directeur de Cabinet</option>
                  {userRole === 'super_admin' && <option value="super_admin">Super Administrateur</option>}
                </select>
              </div>

              <div>
                <label htmlFor="settings-field-15" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Direction / Structure de rattachement
                </label>
                <select id="settings-field-15" disabled={isDemoMode || isLoadingStructures || !structuresList.length || Boolean(structuresError)} aria-describedby="structure-source-help"
                  value={newUserStructureId}
                  onChange={e => setNewUserStructureId(e.target.value)}
                  className="w-full h-9 px-3 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-hidden"
                >
                  <option value="">{isLoadingStructures ? 'Chargement…' : 'Sans rattachement'}</option>
                  {structuresList.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.nom} {s.sigle ? `(${s.sigle})` : ''}
                    </option>
                  ))}
                </select>
                <p id="structure-source-help" className="text-xs text-neutral-500 mt-2">{isDemoMode ? 'Les directions seront celles définies dans votre organisation.' : structuresError || (structuresList.length ? 'Liste issue des structures actives de votre organisation.' : 'Aucune structure renseignée. Créez-la dans Directions & Structures ou laissez ce collaborateur sans rattachement.')}</p>
                {!isDemoMode && !isLoadingStructures && !structuresList.length && !structuresError && <button type="button" className="workspace-text-link" onClick={()=>setActiveSection('structures')}>Créer une structure</button>}
                {structuresError && <button type="button" className="workspace-text-link" onClick={fetchStructures}>Réessayer</button>}
              </div>

              <div>
                <label htmlFor="settings-field-16" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Mot de passe temporaire (min 8 car.)
                </label>
                <input id="settings-field-16"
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
                  Accès et traçabilité
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Votre rôle et votre organisation définissent votre périmètre de travail.
                </p>
              </div>
              <span className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                {formatRole(userRole)}
              </span>
            </div>

            <div className="workspace-notice">Les événements disponibles ci-dessous permettent de retrouver les modifications et les validations enregistrées par le serveur.</div>
          </div>

          {/* Audit Trail */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Historique de l’organisation ({auditLogs.length})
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
            ) : settingsError ? <p className="workspace-notice">L’historique n’est pas disponible actuellement. Réessayez avec le bouton Actualiser.</p> : auditLogs.length === 0 ? (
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
      </div>
    </div>
  );
};
