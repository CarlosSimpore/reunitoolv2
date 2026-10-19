import React from 'react';
import {
  Radio,
  ShieldCheck,
  Lock,
  ArrowRight,
  Mic,
  Cpu,
  FileCheck2,
  Users,
  CheckCircle2,
  Server,
  Layers,
  Sparkles,
  Building2
} from 'lucide-react';

interface LandingPageViewProps {
  onNavigateToLogin: () => void;
  onNavigateToRegister: () => void;
}

export const LandingPageView: React.FC<LandingPageViewProps> = ({
  onNavigateToLogin,
  onNavigateToRegister
}) => {
  return (
    <div className="min-h-screen w-screen overflow-x-hidden bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col font-sans selection:bg-indigo-500/20 selection:text-indigo-600">
      {/* 1. Header / Navbar */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-white/80 dark:bg-neutral-900/80 border-b border-neutral-200 dark:border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-neutral-900 dark:text-white">
                REUNI<span className="text-indigo-600 dark:text-indigo-400">tool</span>
              </span>
              <span className="hidden sm:inline-block ml-2 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium border border-indigo-200 dark:border-indigo-800/60">
                v2.5 Souverain
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-neutral-600 dark:text-neutral-300">
            <a href="#features" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
              Fonctionnalités
            </a>
            <a href="#security" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
              Sécurité & Souveraineté
            </a>
            <a href="#architecture" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
              Architecture
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={onNavigateToLogin}
              className="px-3.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:text-indigo-600 dark:hover:text-indigo-400 border border-neutral-300 dark:border-neutral-700 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              Se connecter
            </button>
            <button
              onClick={onNavigateToRegister}
              className="px-4 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm shadow-indigo-600/30 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>Inscrire une organisation</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section className="relative pt-16 pb-20 md:pt-24 md:pb-28 overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          {/* Institutional Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-medium mb-6">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Plateforme souveraine de transcription & gouvernance ministérielle</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-neutral-950 dark:text-white leading-[1.15] mb-6">
            L'intelligence souveraine au service de vos{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600">
              séances institutionnelles
            </span>
          </h1>

          <p className="max-w-3xl mx-auto text-sm sm:text-base text-neutral-600 dark:text-neutral-300 leading-relaxed mb-8">
            Enregistrement audio discret, transcription verbatim synchronisée, extraction automatique des décisions et génération certifiée de comptes rendus officiels.
            Conçu pour les ministères, directions générales et institutions publiques avec isolation stricte des données (PostgreSQL Row-Level Security).
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-12">
            <button
              onClick={onNavigateToRegister}
              className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span>Inscrire votre organisation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onNavigateToLogin}
              className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-neutral-800 dark:text-neutral-200 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800/80 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Accéder à votre espace
            </button>
          </div>

          {/* Institutional Trust Bullets */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-left max-w-4xl mx-auto pt-6 border-t border-neutral-200 dark:border-neutral-800/80">
            <div className="flex items-center gap-2 p-2 rounded-lg bg-white/50 dark:bg-neutral-900/50 border border-neutral-200/60 dark:border-neutral-800/60">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
                100% Audio-Only (Opus 64 kbps)
              </span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-white/50 dark:bg-neutral-900/50 border border-neutral-200/60 dark:border-neutral-800/60">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
                PostgreSQL Row-Level Security
              </span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-white/50 dark:bg-neutral-900/50 border border-neutral-200/60 dark:border-neutral-800/60">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
                Sessions chiffrées HttpOnly
              </span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-white/50 dark:bg-neutral-900/50 border border-neutral-200/60 dark:border-neutral-800/60">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
                Hébergement souverain & S3
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Features Pillars */}
      <section id="features" className="py-16 bg-white dark:bg-neutral-900 border-y border-neutral-200 dark:border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <h2 className="text-xs uppercase tracking-wider font-bold text-indigo-600 dark:text-indigo-400 mb-2">
              Fonctionnalités Clés
            </h2>
            <p className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
              Une chaîne de traitement complète du direct au compte rendu officiel
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Card 1 */}
            <div className="p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                  <Mic className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-2">
                  Capture & Intake Universel
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Enregistreur audio web avec notes et photos de tableaux en direct, import tous formats (AAC, WAV, MP3, M4A, WebM) et extension Chrome pour visioconférences (Meet, Zoom, Teams) sécurisée en 1 clic.
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-neutral-200/60 dark:border-neutral-800/60 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                <span>Sans latence ni fuite vidéo</span>
              </div>
            </div>

            {/* Card 2 */}
            <div className="p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-4">
                  <Cpu className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-2">
                  Transcription & Vue Bicolonne
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Transcription verbatim segmentée par locuteur avec horodatage interactif. Le lecteur audio persistant permet de sauter précisément au passage audio correspondant en un clic.
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-neutral-200/60 dark:border-neutral-800/60 text-[11px] font-medium text-purple-600 dark:text-purple-400 flex items-center gap-1">
                <span>Recherche et navigation par timestamp</span>
              </div>
            </div>

            {/* Card 3 */}
            <div className="p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-2">
                  Synthèse & Actions Kanban
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Extraction automatisée des décisions clés, points d'alerte et tableau d'actions opérationnelles avec responsables, échéances et priorités ministérielles (P1-Critique à P4-Basse).
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-neutral-200/60 dark:border-neutral-800/60 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <span>Suivi d'exécution post-séance</span>
              </div>
            </div>

            {/* Card 4 */}
            <div className="p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-2">
                  Modèles & Validation Officielle
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Association de gabarits institutionnels Word/Markdown, cycle de révision collaboratif (`A_REVISER` $\rightarrow$ `VALIDE`), verrouillage officiel et piste d'audit certifiée.
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-neutral-200/60 dark:border-neutral-800/60 text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <span>Conforme aux chartes de cabinet</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Security & Multi-Tenant Isolation */}
      <section id="security" className="py-16 bg-neutral-50 dark:bg-neutral-950">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-8 sm:p-12 shadow-sm">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-8">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
                  <Lock className="w-4 h-4" />
                  <span>Isolation Multi-Tenant Inviolable</span>
                </div>
                <h2 className="text-2xl font-bold text-neutral-900 dark:text-white">
                  PostgreSQL Row-Level Security & Chiffrement
                </h2>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-[11px] font-mono text-neutral-500">
                app.current_org_id = tenant_uuid
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-neutral-600 dark:text-neutral-400">
              <div className="space-y-2">
                <div className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-500" />
                  <span>Cloisonnement par organisation</span>
                </div>
                <p>
                  Chaque ministère ou direction ne peut accéder qu'à ses propres réunions, fichiers et documents. Les politiques RLS sont évaluées directement par le moteur PostgreSQL, interdisant toute fuite inter-organisation.
                </p>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>Habilitations & Rôles stricts</span>
                </div>
                <p>
                  Gestion granulaire des rôles : Directeur de cabinet, Chargé de mission, Agent de saisie, Auditeur. Les réunions confidentielles sont protégées contre tout accès non habilité.
                </p>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-purple-500" />
                  <span>Piste d'audit inviolable</span>
                </div>
                <p>
                  Chaque création de réunion, modification de compte rendu, téléchargement de pièce jointe ou appairage d'extension est tracé et horodaté dans le journal d'audit institutionnel.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Call to Action */}
      <section className="py-16 bg-gradient-to-b from-neutral-50 to-indigo-50/40 dark:from-neutral-950 dark:to-indigo-950/20 border-t border-neutral-200 dark:border-neutral-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white mb-4">
            Prêt à équiper votre ministère ou institution ?
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-8 max-w-xl mx-auto">
            Créez votre espace organisationnel en quelques secondes et commencez à structurer vos séances avec une totale garantie de souveraineté.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={onNavigateToRegister}
              className="w-full sm:w-auto px-6 py-3 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Inscrire votre organisation</span>
            </button>
            <button
              onClick={onNavigateToLogin}
              className="w-full sm:w-auto px-6 py-3 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
            >
              Se connecter avec vos identifiants
            </button>
          </div>
        </div>
      </section>

      {/* 6. Footer */}
      <footer className="mt-auto py-8 bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span className="font-semibold text-neutral-800 dark:text-neutral-200">REUNItool</span>
            <span>· Plateforme Institutionnelle Souveraine</span>
          </div>
          <div>
            <span>© {new Date().getFullYear()} REUNItool · Tous droits réservés</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

