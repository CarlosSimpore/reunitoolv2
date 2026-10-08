/// <reference types="chrome" />

let recordingTabId: number | null = null;
let currentMeetingSessionId: string | null = null;
let currentCaptureMode: 'audio' | 'video' = 'audio';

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

  if (message.type === 'STOP_RECORDING') {
    handleStopRecording()
      .then((res: any) => sendResponse({ success: true, ...(typeof res === 'object' && res ? res : {}) }))
      .catch(err => sendResponse({ success: false, error: err?.message || String(err) }));
    return true; // async
  }

  if (message.type === 'GET_RECORDING_STATE') {
    sendResponse({
      isRecording: recordingTabId !== null,
      recordingTabId,
      sessionId: currentMeetingSessionId,
      captureMode: currentCaptureMode
    });
    return false;
  }

  if (message.type === 'OFFSCREEN_RECORDING_ENDED' || message.type === 'RECORDING_AUTO_STOPPED') {
    if (recordingTabId) {
      chrome.action.setBadgeText({ tabId: recordingTabId, text: '' }).catch(() => {});
    }
    recordingTabId = null;
    currentMeetingSessionId = null;
  }
});

async function handleStartRecording(tabId: number, captureMode: 'audio' | 'video', metadata: any) {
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
        captureMode,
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
  currentCaptureMode = captureMode;
  currentMeetingSessionId = sessionId;

  chrome.action.setBadgeText({ tabId, text: captureMode === 'video' ? 'VID' : 'REC' });
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#DC2626' });

  return { sessionId, captureMode };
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
