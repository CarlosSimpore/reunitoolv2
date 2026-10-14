/**
 * Extension Bridge for REUNItool
 * Handles seamless Chrome extension discovery and Zero-Click Auto-Pairing
 */

export const CHROME_EXTENSION_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CHROME_EXTENSION_ID) ||
  'abcdefghijklmnopqrstuvwxyz123456';

export const CHROME_WEBSTORE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CHROME_WEBSTORE_URL) ||
  'https://chromewebstore.google.com';

export interface ExtensionStatus {
  isChromium: boolean;
  installed: boolean;
  paired: boolean;
  version?: string;
  apiUrl?: string;
}

/**
 * Checks if the user is running on a Chromium browser with Chrome runtime available.
 */
export function isChromiumBrowser(): boolean {
  return typeof window !== 'undefined' && typeof (window as any).chrome !== 'undefined' && !!(window as any).chrome?.runtime;
}

/**
 * Pings the REUNItool Chrome extension to verify if it is installed and paired.
 */
export async function checkExtensionStatus(extensionId = CHROME_EXTENSION_ID): Promise<ExtensionStatus> {
  if (!isChromiumBrowser()) {
    return { isChromium: false, installed: false, paired: false };
  }

  const chromeRuntime = (window as any).chrome?.runtime;
  if (!chromeRuntime || typeof chromeRuntime.sendMessage !== 'function') {
    return { isChromium: true, installed: false, paired: false };
  }

  return new Promise(resolve => {
    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve({ isChromium: true, installed: false, paired: false });
      }
    }, 1200);

    try {
      chromeRuntime.sendMessage(extensionId, { type: 'PING' }, (response: any) => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timeout);

        if (chromeRuntime.lastError || !response || !response.success) {
          resolve({ isChromium: true, installed: false, paired: false });
        } else {
          resolve({
            isChromium: true,
            installed: true,
            paired: Boolean(response.paired),
            version: response.version,
            apiUrl: response.apiUrl
          });
        }
      });
    } catch {
      if (!resolved) {
        resolved = true;
        clearTimeout(timeout);
        resolve({ isChromium: true, installed: false, paired: false });
      }
    }
  });
}

/**
 * Performs Zero-Click Auto-Pairing:
 * Generates pairing code from backend, exchanges it for token, and injects it into extension.
 */
export async function autoPairExtension(extensionId = CHROME_EXTENSION_ID): Promise<{ success: boolean; error?: string }> {
  if (!isChromiumBrowser()) {
    return { success: false, error: 'Navigateur non compatible (Chromium requis)' };
  }

  try {
    // 1. Generate code from authenticated session
    const codeRes = await fetch('/api/extension/pairing-code', {
      method: 'POST',
      credentials: 'include'
    });
    if (!codeRes.ok) {
      const err = await codeRes.json().catch(() => ({}));
      return { success: false, error: err.error || `Erreur génération code (${codeRes.status})` };
    }
    const { code } = await codeRes.json();
    if (!code) {
      return { success: false, error: 'Aucun code retourné par le serveur' };
    }

    // 2. Exchange code for extension token
    const pairRes = await fetch('/api/extension/pair', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, label: 'Chrome Auto-Pair (Web App)' })
    });
    if (!pairRes.ok) {
      const err = await pairRes.json().catch(() => ({}));
      return { success: false, error: err.error || `Erreur échange token (${pairRes.status})` };
    }
    const { token } = await pairRes.json();
    if (!token) {
      return { success: false, error: 'Aucun token délivré par le serveur' };
    }

    // 3. Send token and apiUrl directly to the extension
    const chromeRuntime = (window as any).chrome?.runtime;
    const apiUrl = window.location.origin;

    return new Promise(resolve => {
      chromeRuntime.sendMessage(
        extensionId,
        { type: 'AUTO_PAIR', token, apiUrl },
        (response: any) => {
          if (chromeRuntime.lastError || !response || !response.success) {
            resolve({
              success: false,
              error: chromeRuntime.lastError?.message || response?.error || 'Échec communication extension'
            });
          } else {
            resolve({ success: true });
          }
        }
      );
    });
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erreur réseau' };
  }
}
