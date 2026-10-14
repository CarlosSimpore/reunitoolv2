import React, { useEffect, useState } from 'react';
import { Chrome, CheckCircle2, ArrowUpRight, X } from 'lucide-react';
import {
  checkExtensionStatus,
  autoPairExtension,
  CHROME_WEBSTORE_URL,
  ExtensionStatus
} from '../../lib/extension-bridge';

export const ExtensionNotificationBanner: React.FC = () => {
  const [status, setStatus] = useState<ExtensionStatus | null>(null);
  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem('reunitool_dismiss_ext_banner') === 'true';
  });
  const [autoPairSuccess, setAutoPairSuccess] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    async function probeAndSync() {
      const extStatus = await checkExtensionStatus();
      if (!isMounted) return;
      setStatus(extStatus);

      // If installed but not yet paired, perform zero-click auto-pairing!
      if (extStatus.installed && !extStatus.paired) {
        const res = await autoPairExtension();
        if (isMounted && res.success) {
          setAutoPairSuccess(true);
          setStatus(prev => prev ? { ...prev, paired: true } : null);
          setTimeout(() => {
            if (isMounted) setAutoPairSuccess(false);
          }, 6000);
        }
      }
    }

    probeAndSync();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleDismiss = () => {
    setIsDismissed(true);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('reunitool_dismiss_ext_banner', 'true');
    }
  };

  // State 1: Just successfully auto-paired (Zero-click feedback)
  if (autoPairSuccess) {
    return (
      <div className="bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800/60 px-6 py-2.5 flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-200 transition-all">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            <strong>Extension Chrome connectée</strong> : Votre extension REUNItool est prête pour Google Meet et synchronisée à votre compte.
          </span>
        </div>
        <button
          onClick={() => setAutoPairSuccess(false)}
          className="text-emerald-700 dark:text-emerald-400 hover:opacity-75 p-1"
          aria-label="Fermer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  // If dismissed or status not loaded yet or extension already installed & paired: don't display anything!
  if (isDismissed || !status || (status.installed && status.paired) || !status.isChromium) {
    return null;
  }

  // State 2: Extension not installed on Chromium browser
  if (!status.installed) {
    return (
      <div className="bg-indigo-50/90 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/50 px-6 py-2.5 flex items-center justify-between gap-4 text-xs text-indigo-950 dark:text-indigo-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-6 h-6 rounded-md bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Chrome className="w-3.5 h-3.5" />
          </div>
          <p className="truncate">
            <strong className="font-semibold">Visioconférences Google Meet</strong> : Installez l'extension Chrome officielle REUNItool pour enregistrer directement vos séances.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={CHROME_WEBSTORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs flex items-center gap-1 shadow-xs transition-colors"
          >
            <span>Installer l'extension Chrome</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>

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

  return null;
};
