/**
 * Extension Bridge for REUNItool
 * Handles secure Chrome extension discovery and One-Click Pairing with short-lived code.
 *
 * CRITICAL SECURITY INVARIANTS:
 * 1. The web page NEVER receives, handles, or stores the raw long-term extension token.
 * 2. Only a short-lived pairing code is requested by the page and forwarded to the extension.
 * 3. The extension redeems the code directly against the trusted backend.
 * 4. No fictitious extension ID or generic Web Store fallback is used.
 */

export const CHROME_EXTENSION_ID: string | null =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CHROME_EXTENSION_ID) || null;

export const CHROME_WEBSTORE_URL: string | null =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CHROME_WEBSTORE_URL) || null;

export const SUPPORTED_PLATFORMS = [
  'Google Meet',
  'Zoom',
  'Microsoft Teams'
] as const;

export interface ExtensionStatus {
  isChromium: boolean;
  configured: boolean;
  installed: boolean;
  paired: boolean;
  version?: string;
}

/**
 * Checks if the user is running on a Chromium browser with Chrome extension runtime available.
 */
export function isChromiumBrowser(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as any).chrome !== 'undefined' &&
    !!(window as any).chrome?.runtime
  );
}

/**
 * Pings the REUNItool Chrome extension to verify if it is installed and paired.
 * Strictly avoids communicating with unconfigured or dummy IDs.
 */
export async function checkExtensionStatus(extensionId = CHROME_EXTENSION_ID): Promise<ExtensionStatus> {
  const isChromium = isChromiumBrowser();
  if (!isChromium) {
    return { isChromium: false, configured: Boolean(extensionId), installed: false, paired: false };
  }

  // If no extension ID is configured, do not probe with a fake/dummy ID
  if (!extensionId) {
    return { isChromium: true, configured: false, installed: false, paired: false };
  }

  const chromeRuntime = (window as any).chrome?.runtime;
  if (!chromeRuntime || typeof chromeRuntime.sendMessage !== 'function') {
    return { isChromium: true, configured: true, installed: false, paired: false };
  }

  return new Promise(resolve => {
    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve({ isChromium: true, configured: true, installed: false, paired: false });
      }
    }, 1200);

    try {
      chromeRuntime.sendMessage(extensionId, { type: 'PING' }, (response: any) => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timeout);

        if (chromeRuntime.lastError || !response || !response.success) {
          resolve({ isChromium: true, configured: true, installed: false, paired: false });
        } else {
          resolve({
            isChromium: true,
            configured: true,
            installed: true,
            paired: Boolean(response.paired),
            version: response.version
          });
        }
      });
    } catch {
      if (!resolved) {
        resolved = true;
        clearTimeout(timeout);
        resolve({ isChromium: true, configured: true, installed: false, paired: false });
      }
    }
  });
}

/**
 * Executes Secure One-Click Pairing:
 * 1. Web page requests a short-lived pairing code from backend (authenticated session).
 * 2. Web page transmits ONLY { type: 'PAIR_WITH_CODE', code } to the extension.
 * 3. The extension redeems the code directly with the backend and stores its token.
 * 4. The raw token is NEVER exposed to the web page.
 */
export async function connectExtensionWithOneClick(
  extensionId = CHROME_EXTENSION_ID
): Promise<{ success: boolean; error?: string }> {
  if (!isChromiumBrowser()) {
    return { success: false, error: 'Navigateur non compatible (Google Chrome ou Chromium requis)' };
  }

  if (!extensionId) {
    return {
      success: false,
      error: 'Identifiant d’extension non configuré (variable VITE_CHROME_EXTENSION_ID manquante)'
    };
  }

  try {
    // 1. Fetch short-lived pairing code from server
    const codeRes = await fetch('/api/extension/pairing-code', {
      method: 'POST',
      credentials: 'include'
    });

    if (!codeRes.ok) {
      const err = await codeRes.json().catch(() => ({}));
      return { success: false, error: err.error || `Erreur génération code (${codeRes.status})` };
    }

    const { code } = await codeRes.json();
    if (!code || typeof code !== 'string') {
      return { success: false, error: 'Aucun code d’appairage valide retourné par le serveur' };
    }

    // 2. Transmit ONLY the short-lived code to the extension.
    // The web page NEVER receives or handles the long-term token.
    const chromeRuntime = (window as any).chrome?.runtime;
    return new Promise(resolve => {
      chromeRuntime.sendMessage(
        extensionId,
        { type: 'PAIR_WITH_CODE', code },
        (response: any) => {
          if (chromeRuntime.lastError || !response || !response.success) {
            resolve({
              success: false,
              error: chromeRuntime.lastError?.message || response?.error || 'Échec du jumelage par l’extension'
            });
          } else {
            resolve({ success: true });
          }
        }
      );
    });
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erreur réseau lors de la tentative de connexion' };
  }
}
