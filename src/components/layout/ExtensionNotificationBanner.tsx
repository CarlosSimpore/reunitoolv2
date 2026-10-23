import React, { useEffect, useState } from 'react';
import { Chrome, CheckCircle2, RefreshCw, ArrowUpRight, X, AlertTriangle } from 'lucide-react';
import {
  checkExtensionStatus,
  connectExtensionWithOneClick,
  CHROME_WEBSTORE_URL,
  ExtensionStatus
} from '../../lib/extension-bridge';

export const ExtensionNotificationBanner: React.FC = () => {
  const isDemoMode = import.meta.env.VITE_DATA_MODE === 'demo';
  const [status, setStatus] = useState<ExtensionStatus | null>(null);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem('reunitool_dismiss_ext_banner') === 'true';
  });

  const refreshStatus = async () => {
    const extStatus = await checkExtensionStatus();
    setStatus(extStatus);
  };

  useEffect(() => {
    if (isDemoMode) return;
    let isMounted = true;
    checkExtensionStatus().then(extStatus => {
      if (isMounted) setStatus(extStatus);
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleConnect = async () => {
    setIsConnecting(true);
    setConnectError(null);
    try {
      const res = await connectExtensionWithOneClick();
      if (res.success) {
        await refreshStatus();
      } else {
        setConnectError(res.error || 'Erreur lors de la connexion de l’extension');
      }
    } catch (err: any) {
      setConnectError(err?.message || 'Erreur inattendue');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('reunitool_dismiss_ext_banner', 'true');
    }
  };

  // If dismissed or status not yet probed or browser is not Chromium: do not display banner
  if (isDemoMode || isDismissed || !status || !status.isChromium) {
    return null;
  }

  // 1. State: Connected (Validated by backend)
  if (status.installed && status.paired) {
    return (
      <div className="bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800/60 px-6 py-2.5 flex items-center justify-between text-xs text-emerald-950 dark:text-emerald-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
            <span className="font-semibold">Extension connectée</span>
            <span className="text-emerald-700 dark:text-emerald-400 text-[11px]">
              Google Meet · Zoom · Microsoft Teams
            </span>
          </div>
        </div>

        <button
          onClick={handleDismiss}
          className="text-emerald-700 dark:text-emerald-400 hover:opacity-75 p-1"
          aria-label="Fermer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  // 2. State: Extension installed but not connected (or token expired/invalidated)
  if (status.installed && !status.paired) {
    return (
      <div className="bg-indigo-50/95 dark:bg-indigo-950/40 border-b border-indigo-200 dark:border-indigo-900/60 px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-indigo-950 dark:text-indigo-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-6 h-6 rounded-md bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Chrome className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="font-semibold flex items-center gap-1.5">
              <span>Extension REUNItool pour visioconférences</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 font-medium">
                Détectée
              </span>
            </div>
            <p className="text-[11px] text-indigo-700 dark:text-indigo-300">
              Google Meet · Zoom · Microsoft Teams
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {connectError && (
            <span className="text-[11px] text-rose-600 dark:text-rose-400 max-w-xs truncate" title={connectError}>
              {connectError}
            </span>
          )}

          <button
            onClick={handleConnect}
            disabled={isConnecting}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            {isConnecting ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Connexion de l’extension…</span>
              </>
            ) : (
              <span>Connecter l’extension</span>
            )}
          </button>

          <button
            onClick={handleDismiss}
            className="p-1 text-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-200 transition-colors"
            title="Masquer la notification"
            aria-label="Masquer la notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // 3. State: Extension not installed
  return (
    <div className="bg-neutral-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-800 dark:text-neutral-200">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-6 h-6 rounded-md bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 flex items-center justify-center shrink-0">
          <Chrome className="w-3.5 h-3.5" />
        </div>
        <div>
          <div className="font-semibold flex items-center gap-1.5">
            <span>Extension REUNItool non installée</span>
          </div>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Enregistrement pour visioconférences · Google Meet · Zoom · Microsoft Teams
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {CHROME_WEBSTORE_URL ? (
          <a
            href={CHROME_WEBSTORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs flex items-center gap-1 shadow-xs transition-colors"
          >
            <span>Installer l’extension</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        ) : (
          <span className="text-[11px] text-neutral-400 italic">
            Installation disponible auprès de votre administrateur.
          </span>
        )}

        <button
          onClick={handleDismiss}
          className="p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors"
          title="Masquer la notification"
          aria-label="Masquer la notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
