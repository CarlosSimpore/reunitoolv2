// chrome-extension/storage/recording-store.ts
var DB_NAME = "reunitool_recorder_db";
var DB_VERSION = 2;
var CHUNK_STORE_NAME = "audio_chunks";
var META_STORE_NAME = "session_meta";
var RecordingStore = class {
  constructor() {
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(CHUNK_STORE_NAME)) {
          const store = db.createObjectStore(CHUNK_STORE_NAME, { keyPath: "id", autoIncrement: true });
          store.createIndex("sessionId", "sessionId", { unique: false });
        }
        if (!db.objectStoreNames.contains(META_STORE_NAME)) {
          db.createObjectStore(META_STORE_NAME, { keyPath: "sessionId" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async saveSessionMeta(meta) {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(META_STORE_NAME, "readwrite");
      const store = transaction.objectStore(META_STORE_NAME);
      const req = store.put(meta);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
  async getSessionMeta(sessionId) {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(META_STORE_NAME, "readonly");
      const store = transaction.objectStore(META_STORE_NAME);
      const req = store.get(sessionId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }
  async saveChunk(sessionId, chunkIndex, chunkBlob) {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(CHUNK_STORE_NAME, "readwrite");
      const store = transaction.objectStore(CHUNK_STORE_NAME);
      const record = {
        sessionId,
        chunkIndex,
        data: chunkBlob,
        timestamp: Date.now()
      };
      const req = store.add(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
  async assembleRecording(sessionId, fallbackMime) {
    const db = await this.dbPromise;
    const meta = await this.getSessionMeta(sessionId);
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(CHUNK_STORE_NAME, "readonly");
      const store = transaction.objectStore(CHUNK_STORE_NAME);
      const index = store.index("sessionId");
      const req = index.getAll(sessionId);
      req.onsuccess = () => {
        const chunks = req.result;
        chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
        const blobs = chunks.map((c) => c.data);
        const captureMode = meta?.captureMode || "audio";
        const mimeType = meta?.mimeType || fallbackMime || (captureMode === "video" ? "video/webm" : "audio/webm;codecs=opus");
        const combined = new Blob(blobs, { type: mimeType });
        resolve({
          blob: combined,
          mimeType,
          captureMode
        });
      };
      req.onerror = () => reject(req.error);
    });
  }
  async clearSession(sessionId) {
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([CHUNK_STORE_NAME, META_STORE_NAME], "readwrite");
      const chunkStore = transaction.objectStore(CHUNK_STORE_NAME);
      const metaStore = transaction.objectStore(META_STORE_NAME);
      const index = chunkStore.index("sessionId");
      const req = index.openCursor(IDBKeyRange.only(sessionId));
      req.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      metaStore.delete(sessionId);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }
};
var recordingStore = new RecordingStore();

// chrome-extension/api/reunitool-client.ts
var ReunitoolExtensionClient = class {
  async getApiBaseUrl() {
    const data = await chrome.storage.sync.get(["reunitool_api_url"]);
    return data.reunitool_api_url || "http://localhost:3001";
  }
  async getPairingToken() {
    const data = await chrome.storage.sync.get(["reunitool_pairing_token"]);
    return data.reunitool_pairing_token || null;
  }
  async uploadRecording(params) {
    const baseUrl = await this.getApiBaseUrl();
    const token = await this.getPairingToken();
    const captureMode = params.captureMode || "audio";
    const ext = captureMode === "video" ? "webm" : "webm";
    const filename = `recording_${Date.now()}.${ext}`;
    const formData = new FormData();
    formData.append("event", "meeting.recording.ready");
    formData.append("source", "chrome_extension");
    formData.append("platform", params.platform || "google_meet");
    formData.append("title", params.title || "Enregistrement R\xE9union");
    formData.append("meeting_url", params.meetingUrl || "");
    formData.append("capture_mode", captureMode);
    formData.append("mime_type", params.mimeType || params.audioBlob.type);
    formData.append("file", params.audioBlob, filename);
    if (params.startedAt) formData.append("started_at", params.startedAt);
    if (params.endedAt) formData.append("ended_at", params.endedAt);
    if (params.participants?.length) {
      formData.append("participants", JSON.stringify(params.participants));
    }
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${baseUrl}/api/meetings/process`);
      if (token) {
        xhr.setRequestHeader("X-Reunitool-Token", token);
      }
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && params.onProgress) {
          const percent = Math.min(99, Math.round(event.loaded / event.total * 100));
          params.onProgress(percent);
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          if (params.onProgress) params.onProgress(100);
          try {
            const data = JSON.parse(xhr.responseText);
            resolve({
              meetingId: data.meeting_id || "meet-ready",
              status: data.status || "processing"
            });
          } catch {
            resolve({ meetingId: "meet-ready", status: "processing" });
          }
        } else {
          let errorMsg = `Upload failed (HTTP ${xhr.status})`;
          try {
            const errData = JSON.parse(xhr.responseText);
            if (errData.error) errorMsg = errData.error;
          } catch {
          }
          reject(new Error(errorMsg));
        }
      };
      xhr.onerror = () => {
        reject(new Error("Network error: Unable to connect to Reunitool proxy"));
      };
      xhr.send(formData);
    });
  }
  async pairWithCode(pairingCode) {
    const baseUrl = await this.getApiBaseUrl();
    try {
      const res = await fetch(`${baseUrl}/api/extension/pair`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: pairingCode, label: "Chrome Extension" })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.token) {
          await chrome.storage.sync.set({ reunitool_pairing_token: data.token });
          return { success: true, token: data.token };
        }
      }
      const errData = await res.json().catch(() => ({}));
      return { success: false, error: errData.error || `HTTP ${res.status}` };
    } catch (err) {
      return { success: false, error: err.message || "Server unreachable" };
    }
  }
};
var reunitoolClient = new ReunitoolExtensionClient();

// chrome-extension/offscreen/offscreen.ts
var mediaRecorder = null;
var currentStream = null;
var currentMicStream = null;
var audioContext = null;
var chunkCounter = 0;
var activeSessionId = "";
var activeMetadata = null;
var activeCaptureMode = "audio";
var activeMimeType = "";
var maxDurationTimeout = null;
var MAX_VIDEO_MINUTES = 15;
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.target !== "offscreen") return;
  if (message.type === "OFFSCREEN_START_CAPTURE") {
    startCapture(message.streamId, message.sessionId, message.captureMode || "audio", message.metadata).then(() => sendResponse({ success: true })).catch((err) => sendResponse({ success: false, error: err?.message || String(err) }));
    return true;
  }
  if (message.type === "OFFSCREEN_STOP_CAPTURE") {
    stopCapture().then((res) => sendResponse({ success: true, ...res })).catch((err) => sendResponse({ success: false, error: err?.message || String(err) }));
    return true;
  }
  if (message.type === "OFFSCREEN_ABORT_CAPTURE") {
    abortCapture().then(() => sendResponse({ success: true })).catch((err) => sendResponse({ success: false, error: err?.message || String(err) }));
    return true;
  }
  if (message.type === "RETRY_UPLOAD") {
    retryUpload(message.sessionId).then((res) => sendResponse({ success: true, ...res })).catch((err) => sendResponse({ success: false, error: err?.message || String(err) }));
    return true;
  }
});
async function cleanupMediaResources() {
  if (currentStream) {
    try {
      currentStream.getTracks().forEach((track) => track.stop());
    } catch {
    }
    currentStream = null;
  }
  if (currentMicStream) {
    try {
      currentMicStream.getTracks().forEach((track) => track.stop());
    } catch {
    }
    currentMicStream = null;
  }
  if (audioContext) {
    try {
      await audioContext.close();
    } catch {
    }
    audioContext = null;
  }
}
async function abortCapture() {
  if (maxDurationTimeout) {
    clearTimeout(maxDurationTimeout);
    maxDurationTimeout = null;
  }
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    try {
      mediaRecorder.stop();
    } catch {
    }
  }
  mediaRecorder = null;
  await cleanupMediaResources();
}
async function startCapture(streamId, sessionId, captureMode, metadata) {
  activeSessionId = sessionId;
  activeMetadata = metadata;
  activeCaptureMode = captureMode;
  chunkCounter = 0;
  let mediaStream;
  try {
    let tabStream;
    if (captureMode === "video") {
      tabStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: "tab",
            chromeMediaSourceId: streamId
          }
        },
        video: {
          mandatory: {
            chromeMediaSource: "tab",
            chromeMediaSourceId: streamId,
            maxWidth: 1280,
            maxHeight: 720,
            maxFrameRate: 15
          }
        }
      });
    } else {
      tabStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: "tab",
            chromeMediaSourceId: streamId
          }
        },
        video: false
      });
    }
    currentStream = tabStream;
    let micStream = null;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      currentMicStream = micStream;
      console.log("[Reunitool Offscreen] Local mic captured for dual-stream audio mix");
    } catch (micErr) {
      console.warn("[Reunitool Offscreen] Local mic unavailable or permission denied; continuing with tab audio only:", micErr);
    }
    audioContext = new AudioContext();
    const tabSourceNode = audioContext.createMediaStreamSource(tabStream);
    tabSourceNode.connect(audioContext.destination);
    const mixedDestination = audioContext.createMediaStreamDestination();
    tabSourceNode.connect(mixedDestination);
    if (micStream && micStream.getAudioTracks().length > 0) {
      const micSourceNode = audioContext.createMediaStreamSource(micStream);
      micSourceNode.connect(mixedDestination);
    }
    let recorderStream;
    if (captureMode === "video") {
      const videoTracks = tabStream.getVideoTracks();
      const mixedAudioTracks = mixedDestination.stream.getAudioTracks();
      recorderStream = new MediaStream([...videoTracks, ...mixedAudioTracks]);
      if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")) {
        activeMimeType = "video/webm;codecs=vp9,opus";
      } else if (MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")) {
        activeMimeType = "video/webm;codecs=vp8,opus";
      } else {
        activeMimeType = "video/webm";
      }
      mediaRecorder = new MediaRecorder(recorderStream, {
        mimeType: activeMimeType,
        audioBitsPerSecond: 64e3,
        videoBitsPerSecond: 8e5
      });
      if (maxDurationTimeout) clearTimeout(maxDurationTimeout);
      maxDurationTimeout = setTimeout(async () => {
        console.warn(`[Reunitool Offscreen] Max video duration reached (${MAX_VIDEO_MINUTES} min); stopping capture.`);
        chrome.runtime.sendMessage({
          type: "RECORDING_AUTO_STOPPED",
          reason: `Session vid\xE9o limit\xE9e \xE0 ${MAX_VIDEO_MINUTES} min maximum pour garantir la stabilit\xE9.`
        }).catch(() => {
        });
        try {
          await stopCapture();
          chrome.runtime.sendMessage({ type: "OFFSCREEN_RECORDING_ENDED" }).catch(() => {
          });
        } catch (autoStopErr) {
          console.error("[Reunitool Offscreen] Auto-stop error:", autoStopErr);
        }
      }, MAX_VIDEO_MINUTES * 60 * 1e3);
    } else {
      recorderStream = mixedDestination.stream;
      activeMimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      mediaRecorder = new MediaRecorder(recorderStream, {
        mimeType: activeMimeType,
        audioBitsPerSecond: 64e3
      });
    }
    await recordingStore.saveSessionMeta({
      sessionId: activeSessionId,
      captureMode: activeCaptureMode,
      mimeType: activeMimeType,
      startedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    mediaRecorder.ondataavailable = async (event) => {
      if (event.data && event.data.size > 0) {
        await recordingStore.saveChunk(activeSessionId, chunkCounter++, event.data);
      }
    };
    mediaRecorder.start(3e3);
  } catch (err) {
    await cleanupMediaResources();
    mediaRecorder = null;
    throw err;
  }
}
async function stopCapture() {
  if (maxDurationTimeout) {
    clearTimeout(maxDurationTimeout);
    maxDurationTimeout = null;
  }
  const sessionIdToUpload = activeSessionId;
  return new Promise((resolve, reject) => {
    if (!mediaRecorder) {
      return reject(new Error("MediaRecorder is not active"));
    }
    mediaRecorder.onstop = async () => {
      await cleanupMediaResources();
      mediaRecorder = null;
      try {
        const { blob, mimeType, captureMode } = await recordingStore.assembleRecording(
          sessionIdToUpload,
          activeMimeType
        );
        const uploadResult = await reunitoolClient.uploadRecording({
          title: activeMetadata?.title || "Enregistrement R\xE9union",
          platform: activeMetadata?.platform || "google_meet",
          captureMode,
          mimeType,
          meetingUrl: activeMetadata?.meetingUrl || "",
          audioBlob: blob,
          startedAt: activeMetadata?.startedAt,
          endedAt: (/* @__PURE__ */ new Date()).toISOString(),
          participants: activeMetadata?.participants,
          onProgress: (percent) => {
            chrome.runtime.sendMessage({
              type: "UPLOAD_PROGRESS",
              percent
            }).catch(() => {
            });
          }
        });
        await recordingStore.clearSession(sessionIdToUpload);
        resolve({
          uploadStatus: "completed",
          meetingId: uploadResult.meetingId,
          sessionId: sessionIdToUpload
        });
      } catch (err) {
        console.error("[Reunitool Offscreen] Upload failed; preserving chunks in IndexedDB for retry:", err);
        chrome.runtime.sendMessage({
          type: "UPLOAD_FAILED",
          sessionId: sessionIdToUpload,
          error: err?.message || "\xC9chec de transmission"
        }).catch(() => {
        });
        reject(err);
      }
    };
    if (mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    } else {
      mediaRecorder.onstop(new Event("stop"));
    }
  });
}
async function retryUpload(sessionId) {
  const meta = await recordingStore.getSessionMeta(sessionId);
  if (!meta) {
    throw new Error("Aucune session enregistr\xE9e trouv\xE9e pour r\xE9essai");
  }
  const { blob, mimeType, captureMode } = await recordingStore.assembleRecording(
    sessionId,
    meta.mimeType
  );
  const uploadResult = await reunitoolClient.uploadRecording({
    title: activeMetadata?.title || "Enregistrement R\xE9union",
    platform: activeMetadata?.platform || "google_meet",
    captureMode: meta.captureMode || captureMode,
    mimeType,
    meetingUrl: activeMetadata?.meetingUrl || "",
    audioBlob: blob,
    startedAt: meta.startedAt,
    endedAt: (/* @__PURE__ */ new Date()).toISOString(),
    participants: activeMetadata?.participants,
    onProgress: (percent) => {
      chrome.runtime.sendMessage({
        type: "UPLOAD_PROGRESS",
        percent
      }).catch(() => {
      });
    }
  });
  await recordingStore.clearSession(sessionId);
  return {
    uploadStatus: "completed",
    meetingId: uploadResult.meetingId
  };
}
//# sourceMappingURL=offscreen.js.map
