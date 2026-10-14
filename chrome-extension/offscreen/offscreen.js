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
  async addChunk(sessionId, chunkIndex, chunkBlob) {
    return this.saveChunk(sessionId, chunkIndex, chunkBlob);
  }
  async getAssembledBlob(sessionId) {
    const res = await this.assembleRecording(sessionId);
    return res.blob;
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
        const captureMode = "audio";
        const mimeType = meta?.mimeType || fallbackMime || "audio/webm;codecs=opus";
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

// chrome-extension/security.ts
var TRUSTED_ORIGINS = [
  "https://reunitool.example.gov.bf",
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001"
];
var DEFAULT_TRUSTED_API_URL = "http://localhost:3001";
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

// chrome-extension/api/reunitool-client.ts
var ReunitoolExtensionClient = class {
  async getApiBaseUrl() {
    const data = await chrome.storage.sync.get(["reunitool_api_url"]);
    const stored = data.reunitool_api_url;
    if (stored && isTrustedApiUrl(stored)) {
      return stored;
    }
    return DEFAULT_TRUSTED_API_URL;
  }
  async getPairingToken() {
    const data = await chrome.storage.sync.get(["reunitool_pairing_token"]);
    return data.reunitool_pairing_token || null;
  }
  async uploadRecording(params) {
    const baseUrl = await this.getApiBaseUrl();
    const token = await this.getPairingToken();
    const captureMode = "audio";
    const filename = `recording_${Date.now()}.webm`;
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
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.target !== "offscreen") return;
  if (message.type === "OFFSCREEN_START_CAPTURE") {
    startCapture(message.streamId, message.sessionId, message.metadata).then(() => sendResponse({ success: true })).catch((err) => sendResponse({ success: false, error: err?.message || String(err) }));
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
  if (message.type === "OFFSCREEN_PAUSE_CAPTURE") {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.pause();
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: "Enregistreur non actif" });
    }
    return;
  }
  if (message.type === "OFFSCREEN_RESUME_CAPTURE") {
    if (mediaRecorder && mediaRecorder.state === "paused") {
      mediaRecorder.resume();
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: "Enregistreur non en pause" });
    }
    return;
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
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    try {
      mediaRecorder.stop();
    } catch {
    }
  }
  mediaRecorder = null;
  await cleanupMediaResources();
}
async function startCapture(streamId, sessionId, metadata) {
  activeSessionId = sessionId;
  activeMetadata = metadata;
  activeCaptureMode = "audio";
  chunkCounter = 0;
  try {
    const tabStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: "tab",
          chromeMediaSourceId: streamId
        }
      },
      video: false
    });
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
    const recorderStream = mixedDestination.stream;
    activeMimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
    mediaRecorder = new MediaRecorder(recorderStream, {
      mimeType: activeMimeType,
      audioBitsPerSecond: 64e3
    });
    await recordingStore.saveSessionMeta({
      sessionId: activeSessionId,
      captureMode: "audio",
      mimeType: activeMimeType,
      startedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    mediaRecorder.ondataavailable = async (event) => {
      if (event.data && event.data.size > 0) {
        chunkCounter++;
        await recordingStore.addChunk(activeSessionId, chunkCounter, event.data);
      }
    };
    mediaRecorder.start(3e3);
    console.log("[Reunitool Offscreen] Audio recording started:", {
      sessionId,
      mimeType: activeMimeType
    });
  } catch (err) {
    console.error("[Reunitool Offscreen] Capture start failed:", err);
    await cleanupMediaResources();
    throw err;
  }
}
async function stopCapture() {
  return new Promise((resolve, reject) => {
    if (!mediaRecorder || mediaRecorder.state === "inactive") {
      cleanupMediaResources().then(() => reject(new Error("MediaRecorder is not active")));
      return;
    }
    mediaRecorder.onstop = async () => {
      await cleanupMediaResources();
      try {
        const assembledBlob = await recordingStore.getAssembledBlob(activeSessionId);
        if (!assembledBlob || assembledBlob.size === 0) {
          throw new Error("No recorded audio data found in storage");
        }
        const sessionMeta = await recordingStore.getSessionMeta(activeSessionId);
        const startedAt = sessionMeta?.startedAt;
        const endedAt = (/* @__PURE__ */ new Date()).toISOString();
        console.log("[Reunitool Offscreen] Uploading audio recording to Reunitool proxy:", {
          sessionId: activeSessionId,
          size: assembledBlob.size,
          type: activeMimeType
        });
        const uploadResult = await reunitoolClient.uploadRecording({
          title: activeMetadata?.title || "Enregistrement R\xE9union",
          platform: activeMetadata?.platform || "google_meet",
          captureMode: "audio",
          mimeType: activeMimeType,
          meetingUrl: activeMetadata?.meetingUrl || "",
          audioBlob: assembledBlob,
          startedAt,
          endedAt,
          onProgress: (percent) => {
            chrome.runtime.sendMessage({
              type: "UPLOAD_PROGRESS",
              sessionId: activeSessionId,
              percent
            }).catch(() => {
            });
          }
        });
        await recordingStore.clearSession(activeSessionId);
        console.log("[Reunitool Offscreen] Upload success:", uploadResult);
        resolve({
          meetingId: uploadResult.meetingId,
          status: uploadResult.status,
          sessionId: activeSessionId
        });
      } catch (err) {
        console.error("[Reunitool Offscreen] Upload failed; chunks preserved for retry:", err);
        chrome.runtime.sendMessage({
          type: "UPLOAD_FAILED",
          sessionId: activeSessionId,
          error: err?.message || String(err)
        }).catch(() => {
        });
        reject(err);
      }
    };
    mediaRecorder.stop();
  });
}
async function retryUpload(sessionId) {
  const assembledBlob = await recordingStore.getAssembledBlob(sessionId);
  if (!assembledBlob || assembledBlob.size === 0) {
    throw new Error("Aucun chunk disponible pour cette session.");
  }
  const sessionMeta = await recordingStore.getSessionMeta(sessionId);
  const mimeType = sessionMeta?.mimeType || "audio/webm";
  console.log(`[Reunitool Offscreen] Retrying upload for session ${sessionId} (${assembledBlob.size} bytes)...`);
  const uploadResult = await reunitoolClient.uploadRecording({
    title: "Enregistrement R\xE9union (R\xE9essai)",
    platform: "google_meet",
    captureMode: "audio",
    mimeType,
    meetingUrl: "",
    audioBlob: assembledBlob,
    startedAt: sessionMeta?.startedAt,
    endedAt: (/* @__PURE__ */ new Date()).toISOString(),
    onProgress: (percent) => {
      chrome.runtime.sendMessage({
        type: "UPLOAD_PROGRESS",
        sessionId,
        percent
      }).catch(() => {
      });
    }
  });
  await recordingStore.clearSession(sessionId);
  return uploadResult;
}
//# sourceMappingURL=offscreen.js.map
