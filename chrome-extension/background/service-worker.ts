/// <reference types="chrome" />
import {
  isAuthorizedSender,
  isTrustedApiUrl,
  DEFAULT_TRUSTED_API_URL,
  validatePairingCodeFormat
} from '../security';

let recordingTabId: number | null = null;
let currentMeetingSessionId: string | null = null;
let currentCaptureMode: 'audio' = 'audio';
let isPaused: boolean = false;
let startTime: number = 0;
let pausedAt: number = 0;
let accumulatedPauseMs: number = 0;
let activeMetadata: any = null;

// Track supported meeting tabs to show visual badge
chrome.tabs.onUpdated.addListener((tabId, _changeInfo, tab) => {
  if (tab.url && isMeetingUrl(tab.url)) {
    chrome.action.setBadgeText({ tabId, text: '•' });
    chrome.action.setBadgeBackgroundColor({ tabId, color: '#4F46E5' });
  } else {
    chrome.action.setBadgeText({ tabId, text: '' });
  }
});

function isMeetingUrl(url: string): boolean {
  return (
    url.includes('meet.google.com') ||
    url.includes('zoom.us/wc') ||
    url.includes('zoom.us/j') ||
    url.includes('teams.microsoft.com') ||
    url.includes('teams.cloud.microsoft')
  );
}

// Ensure offscreen document exists for persistent recording
async function setupOffscreenDocument(path: string) {
  const offscreenUrl = chrome.runtime.getURL(path);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl]
  });

  if (existingContexts.length > 0) {
    return;
  }

  await chrome.offscreen.createDocument({
    url: path,
    reasons: [chrome.offscreen.Reason.USER_MEDIA],
    justification: 'Enregistrement de réunion via tabCapture'
  });
}

// Track tab removal to abort capture gracefully if meeting tab is closed
chrome.tabs.onRemoved.addListener(tabId => {
  if (tabId === recordingTabId) {
    console.warn(`[Reunitool] Tab ${tabId} closed by user. Cleaning up recording state.`);
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    recordingTabId = null;
    currentMeetingSessionId = null;
    isPaused = false;
    startTime = 0;
    pausedAt = 0;
    accumulatedPauseMs = 0;
    activeMetadata = null;

    chrome.runtime.sendMessage({
      type: 'OFFSCREEN_ABORT_CAPTURE',
      target: 'offscreen'
    }).catch(() => {});
  }
});

// Message routing
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'START_RECORDING') {
    handleStartRecording(message.tabId, message.captureMode || 'audio', message.metadata)
      .then(res => sendResponse({ success: true, ...res }))
      .catch(err => sendResponse({ success: false, error: err?.message || String(err) }));
    return true; // async
  }

  if (message.type === 'PAUSE_RECORDING') {
    if (recordingTabId && !isPaused) {
      isPaused = true;
      pausedAt = Date.now();
      chrome.action.setBadgeText({ tabId: recordingTabId, text: 'PAU' }).catch(() => {});
      chrome.action.setBadgeBackgroundColor({ tabId: recordingTabId, color: '#D97706' }).catch(() => {});
      chrome.runtime.sendMessage({ type: 'OFFSCREEN_PAUSE_CAPTURE', target: 'offscreen' }).catch(() => {});
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: 'Non actif ou déjà en pause' });
    }
    return false;
  }

  if (message.type === 'RESUME_RECORDING') {
    if (recordingTabId && isPaused) {
      isPaused = false;
      accumulatedPauseMs += (Date.now() - pausedAt);
      chrome.action.setBadgeText({ tabId: recordingTabId, text: 'REC' }).catch(() => {});
      chrome.action.setBadgeBackgroundColor({ tabId: recordingTabId, color: '#DC2626' }).catch(() => {});
      chrome.runtime.sendMessage({ type: 'OFFSCREEN_RESUME_CAPTURE', target: 'offscreen' }).catch(() => {});
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: 'Pas en pause' });
    }
    return false;
  }

  if (message.type === 'STOP_RECORDING') {
    handleStopRecording()
      .then((res: any) => sendResponse({ success: true, ...(typeof res === 'object' && res ? res : {}) }))
      .catch(err => sendResponse({ success: false, error: err?.message || String(err) }));
    return true; // async
  }

  if (message.type === 'GET_RECORDING_STATE') {
    let elapsedSeconds = 0;
    if (recordingTabId && startTime > 0) {
      const now = isPaused ? pausedAt : Date.now();
      elapsedSeconds = Math.max(0, Math.floor((now - startTime - accumulatedPauseMs) / 1000));
    }
    sendResponse({
      isRecording: recordingTabId !== null,
      isPaused,
      recordingTabId,
      sessionId: currentMeetingSessionId,
      captureMode: currentCaptureMode,
      elapsedSeconds,
      metadata: activeMetadata
    });
    return false;
  }

  if (message.type === 'OFFSCREEN_RECORDING_ENDED' || message.type === 'RECORDING_AUTO_STOPPED') {
    if (recordingTabId) {
      chrome.action.setBadgeText({ tabId: recordingTabId, text: '' }).catch(() => {});
    }
    recordingTabId = null;
    currentMeetingSessionId = null;
    isPaused = false;
    startTime = 0;
    pausedAt = 0;
    accumulatedPauseMs = 0;
    activeMetadata = null;
  }
});

async function handleStartRecording(tabId: number, captureMode: 'audio' = 'audio', metadata: any) {
  // 1. Setup offscreen document
  await setupOffscreenDocument('offscreen/offscreen.html');

  // 2. Request tab media stream ID (requires user gesture initiated from popup)
  const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
  if (!streamId) {
    throw new Error('Impossible d\'obtenir le flux média du tab');
  }

  const sessionId = `session_${Date.now()}`;

  // 3. Command offscreen document to capture and WAIT for actual response ACK
  await new Promise<void>((resolve, reject) => {
    chrome.runtime.sendMessage(
      {
        type: 'OFFSCREEN_START_CAPTURE',
        target: 'offscreen',
        streamId,
        sessionId,
        captureMode: 'audio',
        metadata
      },
      response => {
        if (chrome.runtime.lastError) {
          return reject(new Error(chrome.runtime.lastError.message));
        }
        if (!response || !response.success) {
          return reject(new Error(response?.error || 'Échec d\'initialisation dans le document offscreen'));
        }
        resolve();
      }
    );
  });

  // 4. Update internal state and badge only after offscreen confirmed success
  recordingTabId = tabId;
  currentCaptureMode = 'audio';
  currentMeetingSessionId = sessionId;
  isPaused = false;
  startTime = Date.now();
  pausedAt = 0;
  accumulatedPauseMs = 0;
  activeMetadata = metadata;

  chrome.action.setBadgeText({ tabId, text: 'REC' });
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#DC2626' });

  return { sessionId, captureMode: 'audio' };
}

async function handleStopRecording() {
  if (!recordingTabId) {
    return { success: false, error: 'No active recording' };
  }

  const stoppedTabId = recordingTabId;
  recordingTabId = null;
  const targetSessionId = currentMeetingSessionId;

  // Signal offscreen document to stop and finalize chunks
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      {
        type: 'OFFSCREEN_STOP_CAPTURE',
        target: 'offscreen',
        sessionId: targetSessionId
      },
      response => {
        chrome.action.setBadgeText({ tabId: stoppedTabId, text: '' }).catch(() => {});
        currentMeetingSessionId = null;
        if (chrome.runtime.lastError) {
          return reject(new Error(chrome.runtime.lastError.message));
        }
        if (response && response.success === false) {
          return reject(new Error(response.error || 'Erreur arrêt de capture'));
        }
        resolve(response);
      }
    );
  });
}

// Helper: retrieve trusted API URL (never accept arbitrary external override)
async function getTrustedApiUrl(): Promise<string> {
  const data: Record<string, any> = await chrome.storage.sync.get(['reunitool_api_url']);
  const stored = data.reunitool_api_url as string | undefined;
  if (stored && isTrustedApiUrl(stored)) {
    return stored;
  }
  return DEFAULT_TRUSTED_API_URL;
}

// Helper: strictly validate token against backend /api/auth/me
async function validateTokenWithBackend(token: string): Promise<boolean> {
  if (!token || typeof token !== 'string') return false;
  const apiUrl = await getTrustedApiUrl();
  try {
    const res = await fetch(`${apiUrl}/api/auth/me`, {
      method: 'GET',
      headers: {
        'X-Reunitool-Token': token
      }
    });
    if (res.ok) {
      return true;
    }
    if (res.status === 401) {
      // Token is invalid/expired -> revoke locally to prevent stale state
      await chrome.storage.sync.remove(['reunitool_pairing_token']);
      return false;
    }
    return false;
  } catch {
    // If backend is unreachable, do not report true
    return false;
  }
}

// External message listener with mandatory sender validation and code-only pairing
chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  // 1. Mandatory Sender Origin Validation
  if (!isAuthorizedSender(sender.url)) {
    sendResponse({
      success: false,
      error: 'Origine appelante non autorisée'
    });
    return false;
  }

  // 2. Real Status Ping (validates active token against backend)
  if (message.type === 'PING') {
    (async () => {
      try {
        const data: Record<string, any> = await chrome.storage.sync.get(['reunitool_pairing_token']);
        let paired = false;
        const token = data.reunitool_pairing_token as string | undefined;
        if (token) {
          paired = await validateTokenWithBackend(token);
        }
        sendResponse({
          success: true,
          installed: true,
          version: chrome.runtime.getManifest().version,
          paired
        });
      } catch (err: any) {
        sendResponse({ success: false, error: err?.message || String(err) });
      }
    })();
    return true; // async
  }

  // 3. One-Click Pairing with Code:
  // Receives ONLY short-lived code. Extension directly calls trusted backend and stores token.
  // Never returns the raw token to the web page!
  if (message.type === 'PAIR_WITH_CODE') {
    const validatedCode = validatePairingCodeFormat(message.code);
    if (!validatedCode) {
      sendResponse({ success: false, error: 'Code de jumelage manquant ou format invalide' });
      return false;
    }

    (async () => {
      try {
        const apiUrl = await getTrustedApiUrl();
        const res = await fetch(`${apiUrl}/api/extension/pair`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: validatedCode, label: 'Chrome Extension' })
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          sendResponse({
            success: false,
            error: errData.error || `Échec du jumelage (${res.status})`
          });
          return;
        }

        const data = await res.json();
        if (!data.token) {
          sendResponse({ success: false, error: 'Aucun jeton d\'extension délivré par le serveur' });
          return;
        }

        // Store token in extension sync storage
        await chrome.storage.sync.set({ reunitool_pairing_token: data.token });

        // Confirm validity against backend
        const isValid = await validateTokenWithBackend(data.token);
        if (!isValid) {
          sendResponse({ success: false, error: 'Jeton délivré mais rejeté par le serveur' });
          return;
        }

        // Send success notification to web page WITHOUT exposing the token
        sendResponse({ success: true, paired: true });
      } catch (err: any) {
        sendResponse({ success: false, error: err?.message || 'Erreur réseau lors du jumelage' });
      }
    })();
    return true; // async
  }

  // 4. Status Check
  if (message.type === 'GET_STATUS') {
    (async () => {
      try {
        const data: Record<string, any> = await chrome.storage.sync.get(['reunitool_pairing_token']);
        let paired = false;
        const token = data.reunitool_pairing_token as string | undefined;
        if (token) {
          paired = await validateTokenWithBackend(token);
        }
        sendResponse({
          success: true,
          paired
        });
      } catch (err: any) {
        sendResponse({ success: false, error: err?.message || String(err) });
      }
    })();
    return true;
  }
});
