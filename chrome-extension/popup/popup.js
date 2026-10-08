(() => {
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

  // chrome-extension/popup/popup.ts
  var activeTabId = null;
  var currentMeetingMetadata = null;
  var timerInterval = null;
  var timerSeconds = 0;
  var createdMeetingId = null;
  var lastFailedSessionId = null;
  var selectedCaptureMode = "audio";
  var stateIdle = document.getElementById("state-idle");
  var stateRecording = document.getElementById("state-recording");
  var stateUploading = document.getElementById("state-uploading");
  var stateDone = document.getElementById("state-done");
  var stateFailed = document.getElementById("state-failed");
  var platformText = document.getElementById("platform-text");
  var meetingTitleEl = document.getElementById("meeting-title");
  var meetingUrlEl = document.getElementById("meeting-url");
  var recTitleEl = document.getElementById("rec-title");
  var recModePillEl = document.getElementById("rec-mode-pill");
  var timerEl = document.getElementById("recording-timer");
  var uploadPercentEl = document.getElementById("upload-percent");
  var uploadBarFillEl = document.getElementById("upload-bar-fill");
  var failedErrorMsgEl = document.getElementById("failed-error-msg");
  var cardModeAudio = document.getElementById("card-mode-audio");
  var cardModeVideo = document.getElementById("card-mode-video");
  var radioAudio = document.getElementById("radio-audio");
  var radioVideo = document.getElementById("radio-video");
  var consentBox = document.getElementById("consent-box");
  var btnStart = document.getElementById("btn-start");
  var btnStop = document.getElementById("btn-stop");
  var btnOpenApp = document.getElementById("btn-open-app");
  var btnViewMeeting = document.getElementById("btn-view-meeting");
  var btnRetry = document.getElementById("btn-retry");
  var btnCancelRetry = document.getElementById("btn-cancel-retry");
  var toggleSettings = document.getElementById("toggle-settings");
  var settingsPanel = document.getElementById("settings-panel");
  var inputApiUrl = document.getElementById("input-api-url");
  var inputPairingCode = document.getElementById("input-pairing-code");
  var btnPair = document.getElementById("btn-pair");
  var pairingStatusEl = document.getElementById("pairing-status");
  function showState(state) {
    stateIdle.classList.add("hidden");
    stateRecording.classList.add("hidden");
    stateUploading.classList.add("hidden");
    stateDone.classList.add("hidden");
    stateFailed.classList.add("hidden");
    if (state === "idle") stateIdle.classList.remove("hidden");
    if (state === "recording") stateRecording.classList.remove("hidden");
    if (state === "uploading") stateUploading.classList.remove("hidden");
    if (state === "done") stateDone.classList.remove("hidden");
    if (state === "failed") stateFailed.classList.remove("hidden");
  }
  function formatTime(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }
  function updateModeUI(mode) {
    selectedCaptureMode = mode;
    if (mode === "audio") {
      cardModeAudio.classList.add("active");
      cardModeVideo.classList.remove("active");
      radioAudio.checked = true;
      radioVideo.checked = false;
      consentBox.classList.remove("video");
      consentBox.textContent = "Audio only recording captures tab sound. Participants will be heard in the transcript.";
    } else {
      cardModeVideo.classList.add("active");
      cardModeAudio.classList.remove("active");
      radioVideo.checked = true;
      radioAudio.checked = false;
      consentBox.classList.add("video");
      consentBox.innerHTML = 'Audio + video recording captures the visible content and sound of this meeting tab. Make sure participants are informed when required.<br><span style="font-size:10px; opacity:0.9; margin-top:3px; display:inline-block;">Session vid\xE9o MVP limit\xE9e \xE0 15 min maximum.</span>';
    }
  }
  async function refreshPairingStatus() {
    const data = await chrome.storage.sync.get(["reunitool_api_url", "reunitool_pairing_token"]);
    const apiUrl = data.reunitool_api_url || "http://localhost:3001";
    inputApiUrl.value = apiUrl;
    if (data.reunitool_pairing_token) {
      pairingStatusEl.innerHTML = '<span style="color:#059669; font-weight:600;">\u2713 Connect\xE9 & Jumel\xE9</span>';
    } else {
      pairingStatusEl.innerHTML = `<span style="color:#D97706; font-weight:600;">\u26A0 Non jumel\xE9 (code requis pour l'extension)</span>`;
    }
  }
  async function init() {
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === "UPLOAD_PROGRESS") {
        const pct = message.percent ?? 0;
        if (uploadPercentEl) uploadPercentEl.textContent = `${pct}%`;
        if (uploadBarFillEl) uploadBarFillEl.style.width = `${pct}%`;
      }
      if (message.type === "UPLOAD_FAILED") {
        lastFailedSessionId = message.sessionId || null;
        failedErrorMsgEl.textContent = message.error || "\xC9chec de transmission vers Reunitool";
        showState("failed");
      }
      if (message.type === "RECORDING_AUTO_STOPPED") {
        alert(message.reason || "Enregistrement vid\xE9o arr\xEAt\xE9.");
      }
    });
    toggleSettings.addEventListener("click", () => {
      settingsPanel.classList.toggle("hidden");
      const isHidden = settingsPanel.classList.contains("hidden");
      document.getElementById("settings-chevron").textContent = isHidden ? "\u25BC" : "\u25B2";
    });
    inputApiUrl.addEventListener("change", async () => {
      const val = inputApiUrl.value.trim() || "http://localhost:3001";
      await chrome.storage.sync.set({ reunitool_api_url: val });
      await refreshPairingStatus();
    });
    btnPair.addEventListener("click", async () => {
      const code = inputPairingCode.value.trim();
      if (!code) {
        alert("Veuillez saisir un code d'appairage g\xE9n\xE9r\xE9 depuis Reunitool");
        return;
      }
      btnPair.textContent = "...";
      btnPair.setAttribute("disabled", "true");
      const res = await reunitoolClient.pairWithCode(code);
      btnPair.removeAttribute("disabled");
      btnPair.textContent = "Jumeler";
      if (res.success) {
        alert("Extension jumel\xE9e avec succ\xE8s au serveur Reunitool !");
        inputPairingCode.value = "";
        await refreshPairingStatus();
      } else {
        alert(`Erreur d'appairage : ${res.error || "Code invalide ou expir\xE9"}`);
      }
    });
    await refreshPairingStatus();
    const saved = await chrome.storage.local.get(["reunitool_capture_mode"]);
    if (saved.reunitool_capture_mode === "video") {
      updateModeUI("video");
    } else {
      updateModeUI("audio");
    }
    cardModeAudio.addEventListener("click", () => {
      updateModeUI("audio");
      chrome.storage.local.set({ reunitool_capture_mode: "audio" });
    });
    cardModeVideo.addEventListener("click", () => {
      updateModeUI("video");
      chrome.storage.local.set({ reunitool_capture_mode: "video" });
    });
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) return;
    activeTabId = tab.id;
    chrome.runtime.sendMessage({ type: "GET_RECORDING_STATE" }, (response) => {
      if (response?.isRecording) {
        if (response.captureMode) {
          selectedCaptureMode = response.captureMode;
        }
        recModePillEl.textContent = selectedCaptureMode === "video" ? "Audio + Video" : "Audio only";
        showState("recording");
        startTimer();
        return;
      }
      chrome.tabs.sendMessage(activeTabId, { type: "GET_MEETING_INFO" }, (res) => {
        if (res?.success && res.metadata) {
          currentMeetingMetadata = res.metadata;
          platformText.textContent = `${res.metadata.platform.replace("_", " ")} detected`;
          meetingTitleEl.textContent = res.metadata.title;
          meetingUrlEl.textContent = res.metadata.meetingUrl;
          recTitleEl.textContent = res.metadata.title;
        } else {
          platformText.textContent = "S\xE9ance pr\xEAte";
          meetingTitleEl.textContent = tab.title || "S\xE9ance en cours";
          meetingUrlEl.textContent = tab.url || "";
          recTitleEl.textContent = tab.title || "S\xE9ance";
          currentMeetingMetadata = {
            title: tab.title || "S\xE9ance",
            platform: "google_meet",
            meetingUrl: tab.url || ""
          };
        }
        showState("idle");
      });
    });
  }
  function startTimer() {
    timerSeconds = 0;
    timerEl.textContent = "00:00";
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      timerSeconds++;
      timerEl.textContent = formatTime(timerSeconds);
    }, 1e3);
  }
  btnStart.addEventListener("click", async () => {
    if (!activeTabId) return;
    try {
      const micTest = await navigator.mediaDevices.getUserMedia({ audio: true });
      micTest.getTracks().forEach((t) => t.stop());
    } catch (micErr) {
      const proceed = confirm(
        "Acc\xE8s au microphone non autoris\xE9 ou indisponible.\n\nSouhaitez-vous continuer avec l'audio distant de l'onglet uniquement ?\n(Votre voix locale ne sera pas enregistr\xE9e dans le mix)"
      );
      if (!proceed) return;
    }
    recModePillEl.textContent = selectedCaptureMode === "video" ? "Audio + Video" : "Audio only";
    chrome.runtime.sendMessage(
      {
        type: "START_RECORDING",
        tabId: activeTabId,
        captureMode: selectedCaptureMode,
        metadata: currentMeetingMetadata
      },
      (res) => {
        if (res?.success) {
          showState("recording");
          startTimer();
        } else {
          alert(`Impossible de d\xE9marrer la capture : ${res?.error || "erreur inconnue"}`);
        }
      }
    );
  });
  btnStop.addEventListener("click", () => {
    if (timerInterval) clearInterval(timerInterval);
    showState("uploading");
    if (uploadPercentEl) uploadPercentEl.textContent = "0%";
    if (uploadBarFillEl) uploadBarFillEl.style.width = "0%";
    chrome.runtime.sendMessage({ type: "STOP_RECORDING" }, (res) => {
      if (res?.success) {
        if (uploadPercentEl) uploadPercentEl.textContent = "100%";
        if (uploadBarFillEl) uploadBarFillEl.style.width = "100%";
        createdMeetingId = res.meetingId || null;
        setTimeout(() => showState("done"), 400);
      } else {
        lastFailedSessionId = res?.sessionId || null;
        failedErrorMsgEl.textContent = res?.error || "\xC9chec de transmission vers le proxy";
        showState("failed");
      }
    });
  });
  btnRetry.addEventListener("click", () => {
    if (!lastFailedSessionId) {
      alert("Aucun identifiant de session \xE0 r\xE9envoyer");
      showState("idle");
      return;
    }
    showState("uploading");
    if (uploadPercentEl) uploadPercentEl.textContent = "0%";
    if (uploadBarFillEl) uploadBarFillEl.style.width = "0%";
    chrome.runtime.sendMessage(
      {
        type: "RETRY_UPLOAD",
        target: "offscreen",
        sessionId: lastFailedSessionId
      },
      (res) => {
        if (res?.success) {
          if (uploadPercentEl) uploadPercentEl.textContent = "100%";
          if (uploadBarFillEl) uploadBarFillEl.style.width = "100%";
          createdMeetingId = res.meetingId || null;
          lastFailedSessionId = null;
          setTimeout(() => showState("done"), 400);
        } else {
          failedErrorMsgEl.textContent = res?.error || "Nouvel \xE9chec de transmission";
          showState("failed");
        }
      }
    );
  });
  btnCancelRetry.addEventListener("click", () => {
    showState("idle");
  });
  btnOpenApp.addEventListener("click", async () => {
    const data = await chrome.storage.sync.get(["reunitool_api_url"]);
    const appUrl = data.reunitool_api_url || "http://localhost:3000";
    chrome.tabs.create({ url: appUrl });
  });
  btnViewMeeting.addEventListener("click", async () => {
    const data = await chrome.storage.sync.get(["reunitool_api_url"]);
    const appUrl = data.reunitool_api_url || "http://localhost:3000";
    const targetUrl = createdMeetingId ? `${appUrl}/#meeting/${createdMeetingId}` : appUrl;
    chrome.tabs.create({ url: targetUrl });
  });
  document.addEventListener("DOMContentLoaded", init);
})();
//# sourceMappingURL=popup.js.map
