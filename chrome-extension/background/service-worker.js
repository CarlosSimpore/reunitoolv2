(() => {
  // chrome-extension/security.ts
  var TRUSTED_ORIGINS = [
    "https://reunitool.example.gov.bf",
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001"
  ];
  var DEFAULT_TRUSTED_API_URL = "http://localhost:3001";
  function isAuthorizedSender(senderUrl) {
    if (!senderUrl || typeof senderUrl !== "string") {
      return false;
    }
    try {
      const origin = new URL(senderUrl).origin;
      return TRUSTED_ORIGINS.includes(origin);
    } catch {
      return false;
    }
  }
  function isTrustedApiUrl(url) {
    if (!url || typeof url !== "string") {
      return false;
    }
    try {
      const origin = new URL(url).origin;
      return TRUSTED_ORIGINS.includes(origin);
    } catch {
      return false;
    }
  }
  function validatePairingCodeFormat(code) {
    if (!code || typeof code !== "string") {
      return null;
    }
    const trimmed = code.trim();
    if (trimmed.length < 4 || trimmed.length > 20) {
      return null;
    }
    return trimmed;
  }

  // chrome-extension/background/service-worker.ts
  var recordingTabId = null;
  var currentMeetingSessionId = null;
  var currentCaptureMode = "audio";
  var isPaused = false;
  var startTime = 0;
  var pausedAt = 0;
  var accumulatedPauseMs = 0;
  var activeMetadata = null;
  chrome.tabs.onUpdated.addListener((tabId, _changeInfo, tab) => {
    if (tab.url && isMeetingUrl(tab.url)) {
      chrome.action.setBadgeText({ tabId, text: "\u2022" });
      chrome.action.setBadgeBackgroundColor({ tabId, color: "#4F46E5" });
    } else {
      chrome.action.setBadgeText({ tabId, text: "" });
    }
  });
  function isMeetingUrl(url) {
    return url.includes("meet.google.com") || url.includes("zoom.us/wc") || url.includes("zoom.us/j") || url.includes("teams.microsoft.com") || url.includes("teams.cloud.microsoft");
  }
  async function setupOffscreenDocument(path) {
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
      justification: "Enregistrement de r\xE9union via tabCapture"
    });
  }
  chrome.tabs.onRemoved.addListener((tabId) => {
    if (tabId === recordingTabId) {
      console.warn(`[Reunitool] Tab ${tabId} closed by user. Cleaning up recording state.`);
      chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {
      });
      recordingTabId = null;
      currentMeetingSessionId = null;
      isPaused = false;
      startTime = 0;
      pausedAt = 0;
      accumulatedPauseMs = 0;
      activeMetadata = null;
      chrome.runtime.sendMessage({
        type: "OFFSCREEN_ABORT_CAPTURE",
        target: "offscreen"
      }).catch(() => {
      });
    }
  });
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "START_RECORDING") {
      handleStartRecording(message.tabId, message.captureMode || "audio", message.metadata).then((res) => sendResponse({ success: true, ...res })).catch((err) => sendResponse({ success: false, error: err?.message || String(err) }));
      return true;
    }
    if (message.type === "PAUSE_RECORDING") {
      if (recordingTabId && !isPaused) {
        isPaused = true;
        pausedAt = Date.now();
        chrome.action.setBadgeText({ tabId: recordingTabId, text: "PAU" }).catch(() => {
        });
        chrome.action.setBadgeBackgroundColor({ tabId: recordingTabId, color: "#D97706" }).catch(() => {
        });
        chrome.runtime.sendMessage({ type: "OFFSCREEN_PAUSE_CAPTURE", target: "offscreen" }).catch(() => {
        });
        sendResponse({ success: true });
      } else {
        sendResponse({ success: false, error: "Non actif ou d\xE9j\xE0 en pause" });
      }
      return false;
    }
    if (message.type === "RESUME_RECORDING") {
      if (recordingTabId && isPaused) {
        isPaused = false;
        accumulatedPauseMs += Date.now() - pausedAt;
        chrome.action.setBadgeText({ tabId: recordingTabId, text: "REC" }).catch(() => {
        });
        chrome.action.setBadgeBackgroundColor({ tabId: recordingTabId, color: "#DC2626" }).catch(() => {
        });
        chrome.runtime.sendMessage({ type: "OFFSCREEN_RESUME_CAPTURE", target: "offscreen" }).catch(() => {
        });
        sendResponse({ success: true });
      } else {
        sendResponse({ success: false, error: "Pas en pause" });
      }
      return false;
    }
    if (message.type === "STOP_RECORDING") {
      handleStopRecording().then((res) => sendResponse({ success: true, ...typeof res === "object" && res ? res : {} })).catch((err) => sendResponse({ success: false, error: err?.message || String(err) }));
      return true;
    }
    if (message.type === "GET_RECORDING_STATE") {
      let elapsedSeconds = 0;
      if (recordingTabId && startTime > 0) {
        const now = isPaused ? pausedAt : Date.now();
        elapsedSeconds = Math.max(0, Math.floor((now - startTime - accumulatedPauseMs) / 1e3));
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
    if (message.type === "OFFSCREEN_RECORDING_ENDED" || message.type === "RECORDING_AUTO_STOPPED") {
      if (recordingTabId) {
        chrome.action.setBadgeText({ tabId: recordingTabId, text: "" }).catch(() => {
        });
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
  async function handleStartRecording(tabId, captureMode = "audio", metadata) {
    await setupOffscreenDocument("offscreen/offscreen.html");
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
    if (!streamId) {
      throw new Error("Impossible d'obtenir le flux m\xE9dia du tab");
    }
    const sessionId = `session_${Date.now()}`;
    await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        {
          type: "OFFSCREEN_START_CAPTURE",
          target: "offscreen",
          streamId,
          sessionId,
          captureMode: "audio",
          metadata
        },
        (response) => {
          if (chrome.runtime.lastError) {
            return reject(new Error(chrome.runtime.lastError.message));
          }
          if (!response || !response.success) {
            return reject(new Error(response?.error || "\xC9chec d'initialisation dans le document offscreen"));
          }
          resolve();
        }
      );
    });
    recordingTabId = tabId;
    currentCaptureMode = "audio";
    currentMeetingSessionId = sessionId;
    isPaused = false;
    startTime = Date.now();
    pausedAt = 0;
    accumulatedPauseMs = 0;
    activeMetadata = metadata;
    chrome.action.setBadgeText({ tabId, text: "REC" });
    chrome.action.setBadgeBackgroundColor({ tabId, color: "#DC2626" });
    return { sessionId, captureMode: "audio" };
  }
  async function handleStopRecording() {
    if (!recordingTabId) {
      return { success: false, error: "No active recording" };
    }
    const stoppedTabId = recordingTabId;
    recordingTabId = null;
    const targetSessionId = currentMeetingSessionId;
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        {
          type: "OFFSCREEN_STOP_CAPTURE",
          target: "offscreen",
          sessionId: targetSessionId
        },
        (response) => {
          chrome.action.setBadgeText({ tabId: stoppedTabId, text: "" }).catch(() => {
          });
          currentMeetingSessionId = null;
          if (chrome.runtime.lastError) {
            return reject(new Error(chrome.runtime.lastError.message));
          }
          if (response && response.success === false) {
            return reject(new Error(response.error || "Erreur arr\xEAt de capture"));
          }
          resolve(response);
        }
      );
    });
  }
  async function getTrustedApiUrl() {
    const data = await chrome.storage.sync.get(["reunitool_api_url"]);
    const stored = data.reunitool_api_url;
    if (stored && isTrustedApiUrl(stored)) {
      return stored;
    }
    return DEFAULT_TRUSTED_API_URL;
  }
  async function validateTokenWithBackend(token) {
    if (!token || typeof token !== "string") return false;
    const apiUrl = await getTrustedApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/auth/me`, {
        method: "GET",
        headers: {
          "X-Reunitool-Token": token
        }
      });
      if (res.ok) {
        return true;
      }
      if (res.status === 401) {
        await chrome.storage.sync.remove(["reunitool_pairing_token"]);
        return false;
      }
      return false;
    } catch {
      return false;
    }
  }
  chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
    if (!isAuthorizedSender(sender.url)) {
      sendResponse({
        success: false,
        error: "Origine appelante non autoris\xE9e"
      });
      return false;
    }
    if (message.type === "PING") {
      (async () => {
        try {
          const data = await chrome.storage.sync.get(["reunitool_pairing_token"]);
          let paired = false;
          const token = data.reunitool_pairing_token;
          if (token) {
            paired = await validateTokenWithBackend(token);
          }
          sendResponse({
            success: true,
            installed: true,
            version: chrome.runtime.getManifest().version,
            paired
          });
        } catch (err) {
          sendResponse({ success: false, error: err?.message || String(err) });
        }
      })();
      return true;
    }
    if (message.type === "PAIR_WITH_CODE") {
      const validatedCode = validatePairingCodeFormat(message.code);
      if (!validatedCode) {
        sendResponse({ success: false, error: "Code de jumelage manquant ou format invalide" });
        return false;
      }
      (async () => {
        try {
          const apiUrl = await getTrustedApiUrl();
          const res = await fetch(`${apiUrl}/api/extension/pair`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ code: validatedCode, label: "Chrome Extension" })
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            sendResponse({
              success: false,
              error: errData.error || `\xC9chec du jumelage (${res.status})`
            });
            return;
          }
          const data = await res.json();
          if (!data.token) {
            sendResponse({ success: false, error: "Aucun jeton d'extension d\xE9livr\xE9 par le serveur" });
            return;
          }
          await chrome.storage.sync.set({ reunitool_pairing_token: data.token });
          const isValid = await validateTokenWithBackend(data.token);
          if (!isValid) {
            sendResponse({ success: false, error: "Jeton d\xE9livr\xE9 mais rejet\xE9 par le serveur" });
            return;
          }
          sendResponse({ success: true, paired: true });
        } catch (err) {
          sendResponse({ success: false, error: err?.message || "Erreur r\xE9seau lors du jumelage" });
        }
      })();
      return true;
    }
    if (message.type === "GET_STATUS") {
      (async () => {
        try {
          const data = await chrome.storage.sync.get(["reunitool_pairing_token"]);
          let paired = false;
          const token = data.reunitool_pairing_token;
          if (token) {
            paired = await validateTokenWithBackend(token);
          }
          sendResponse({
            success: true,
            paired
          });
        } catch (err) {
          sendResponse({ success: false, error: err?.message || String(err) });
        }
      })();
      return true;
    }
  });
})();
//# sourceMappingURL=service-worker.js.map
