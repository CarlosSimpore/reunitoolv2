(() => {
  // chrome-extension/background/service-worker.ts
  var recordingTabId = null;
  var currentMeetingSessionId = null;
  var currentCaptureMode = "audio";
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
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "START_RECORDING") {
      handleStartRecording(message.tabId, message.captureMode || "audio", message.metadata).then((res) => sendResponse({ success: true, ...res })).catch((err) => sendResponse({ success: false, error: String(err) }));
      return true;
    }
    if (message.type === "STOP_RECORDING") {
      handleStopRecording().then((res) => sendResponse({ success: true, ...typeof res === "object" && res ? res : {} })).catch((err) => sendResponse({ success: false, error: String(err) }));
      return true;
    }
    if (message.type === "GET_RECORDING_STATE") {
      sendResponse({
        isRecording: recordingTabId !== null,
        recordingTabId,
        sessionId: currentMeetingSessionId,
        captureMode: currentCaptureMode
      });
    }
  });
  async function handleStartRecording(tabId, captureMode, metadata) {
    recordingTabId = tabId;
    currentCaptureMode = captureMode;
    currentMeetingSessionId = `session_${Date.now()}`;
    await setupOffscreenDocument("offscreen/offscreen.html");
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
    chrome.runtime.sendMessage({
      type: "OFFSCREEN_START_CAPTURE",
      target: "offscreen",
      streamId,
      sessionId: currentMeetingSessionId,
      captureMode,
      metadata
    });
    chrome.action.setBadgeText({ tabId, text: captureMode === "video" ? "VID" : "REC" });
    chrome.action.setBadgeBackgroundColor({ tabId, color: "#DC2626" });
    return { sessionId: currentMeetingSessionId, captureMode };
  }
  async function handleStopRecording() {
    if (!recordingTabId) {
      return { success: false, error: "No active recording" };
    }
    const stoppedTabId = recordingTabId;
    recordingTabId = null;
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        {
          type: "OFFSCREEN_STOP_CAPTURE",
          target: "offscreen",
          sessionId: currentMeetingSessionId
        },
        (response) => {
          chrome.action.setBadgeText({ tabId: stoppedTabId, text: "" });
          currentMeetingSessionId = null;
          resolve(response);
        }
      );
    });
  }
})();
//# sourceMappingURL=service-worker.js.map
