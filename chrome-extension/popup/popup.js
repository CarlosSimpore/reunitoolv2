(() => {
  // chrome-extension/popup/popup.ts
  var activeTabId = null;
  var currentMeetingMetadata = null;
  var timerInterval = null;
  var timerSeconds = 0;
  var createdMeetingId = null;
  var selectedCaptureMode = "audio";
  var stateIdle = document.getElementById("state-idle");
  var stateRecording = document.getElementById("state-recording");
  var stateUploading = document.getElementById("state-uploading");
  var stateDone = document.getElementById("state-done");
  var platformText = document.getElementById("platform-text");
  var meetingTitleEl = document.getElementById("meeting-title");
  var meetingUrlEl = document.getElementById("meeting-url");
  var recTitleEl = document.getElementById("rec-title");
  var recModePillEl = document.getElementById("rec-mode-pill");
  var timerEl = document.getElementById("recording-timer");
  var uploadPercentEl = document.getElementById("upload-percent");
  var uploadBarFillEl = document.getElementById("upload-bar-fill");
  var cardModeAudio = document.getElementById("card-mode-audio");
  var cardModeVideo = document.getElementById("card-mode-video");
  var radioAudio = document.getElementById("radio-audio");
  var radioVideo = document.getElementById("radio-video");
  var consentBox = document.getElementById("consent-box");
  var btnStart = document.getElementById("btn-start");
  var btnStop = document.getElementById("btn-stop");
  var btnOpenApp = document.getElementById("btn-open-app");
  var btnViewMeeting = document.getElementById("btn-view-meeting");
  function showState(state) {
    stateIdle.classList.add("hidden");
    stateRecording.classList.add("hidden");
    stateUploading.classList.add("hidden");
    stateDone.classList.add("hidden");
    if (state === "idle") stateIdle.classList.remove("hidden");
    if (state === "recording") stateRecording.classList.remove("hidden");
    if (state === "uploading") stateUploading.classList.remove("hidden");
    if (state === "done") stateDone.classList.remove("hidden");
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
  async function init() {
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === "UPLOAD_PROGRESS") {
        const pct = message.percent ?? 0;
        if (uploadPercentEl) uploadPercentEl.textContent = `${pct}%`;
        if (uploadBarFillEl) uploadBarFillEl.style.width = `${pct}%`;
      }
      if (message.type === "RECORDING_AUTO_STOPPED") {
        alert(message.reason || "Enregistrement vid\xE9o arr\xEAt\xE9.");
      }
    });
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
        alert(`Erreur upload : ${res?.error || "\xC9chec de transmission"}`);
        showState("idle");
      }
    });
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
