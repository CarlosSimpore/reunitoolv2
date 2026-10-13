/// <reference types="chrome" />
import { reunitoolClient } from '../api/reunitool-client';

let activeTabId: number | null = null;
let currentMeetingMetadata: any = null;
let timerInterval: any = null;
let timerSeconds = 0;
let createdMeetingId: string | null = null;
let lastFailedSessionId: string | null = null;

// DOM Elements
const stateIdle = document.getElementById('state-idle')!;
const stateRecording = document.getElementById('state-recording')!;
const stateUploading = document.getElementById('state-uploading')!;
const stateDone = document.getElementById('state-done')!;
const stateFailed = document.getElementById('state-failed')!;

const platformText = document.getElementById('platform-text')!;
const meetingTitleEl = document.getElementById('meeting-title')!;
const meetingUrlEl = document.getElementById('meeting-url')!;
const recTitleEl = document.getElementById('rec-title')!;
const recModePillEl = document.getElementById('rec-mode-pill')!;
const timerEl = document.getElementById('recording-timer')!;
const uploadPercentEl = document.getElementById('upload-percent')!;
const uploadBarFillEl = document.getElementById('upload-bar-fill') as HTMLElement | null;
const failedErrorMsgEl = document.getElementById('failed-error-msg')!;

const btnStart = document.getElementById('btn-start')!;
const btnPause = document.getElementById('btn-pause')!;
const btnStop = document.getElementById('btn-stop')!;
const btnOpenApp = document.getElementById('btn-open-app')!;
const btnViewMeeting = document.getElementById('btn-view-meeting')!;
const btnRetry = document.getElementById('btn-retry')!;
const btnCancelRetry = document.getElementById('btn-cancel-retry')!;

const recBadgeEl = document.getElementById('rec-badge');
const recDotEl = document.getElementById('rec-dot');
const recStatusTextEl = document.getElementById('rec-status-text');

let isPausedState = false;

const toggleSettings = document.getElementById('toggle-settings')!;
const settingsPanel = document.getElementById('settings-panel')!;
const inputApiUrl = document.getElementById('input-api-url') as HTMLInputElement;
const inputPairingCode = document.getElementById('input-pairing-code') as HTMLInputElement;
const btnPair = document.getElementById('btn-pair')!;
const pairingStatusEl = document.getElementById('pairing-status')!;

function showState(state: 'idle' | 'recording' | 'uploading' | 'done' | 'failed') {
  stateIdle.classList.add('hidden');
  stateRecording.classList.add('hidden');
  stateUploading.classList.add('hidden');
  stateDone.classList.add('hidden');
  stateFailed.classList.add('hidden');

  if (state === 'idle') stateIdle.classList.remove('hidden');
  if (state === 'recording') stateRecording.classList.remove('hidden');
  if (state === 'uploading') stateUploading.classList.remove('hidden');
  if (state === 'done') stateDone.classList.remove('hidden');
  if (state === 'failed') stateFailed.classList.remove('hidden');
}

function updatePauseUi(paused: boolean) {
  isPausedState = paused;
  if (btnPause) {
    btnPause.textContent = paused ? 'Reprendre' : 'Mettre en pause';
    btnPause.style.background = paused ? '#FEF3C7' : '#F1F5F9';
    btnPause.style.color = paused ? '#92400E' : '#0F172A';
  }
  if (recBadgeEl) {
    recBadgeEl.style.color = paused ? '#D97706' : '#DC2626';
  }
  if (recDotEl) {
    recDotEl.className = paused ? 'dot' : 'dot-rec';
    recDotEl.style.background = paused ? '#D97706' : '#EF4444';
  }
  if (recStatusTextEl) {
    recStatusTextEl.textContent = paused ? 'En pause' : 'Enregistrement en cours';
  }
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

async function refreshPairingStatus() {
  const data: Record<string, any> = await chrome.storage.sync.get(['reunitool_api_url', 'reunitool_pairing_token']);
  const apiUrl = (data.reunitool_api_url as string) || 'http://localhost:3001';
  inputApiUrl.value = apiUrl;

  if (data.reunitool_pairing_token) {
    pairingStatusEl.innerHTML = '<span style="color:#059669; font-weight:600;">✓ Connecté & Jumelé</span>';
  } else {
    pairingStatusEl.innerHTML = '<span style="color:#D97706; font-weight:600;">⚠ Non jumelé (code requis pour l\'extension)</span>';
  }
}

async function init() {
  // Listen for real upload progress, auto-stop and failure events
  chrome.runtime.onMessage.addListener(message => {
    if (message.type === 'UPLOAD_PROGRESS') {
      const pct = message.percent ?? 0;
      if (uploadPercentEl) uploadPercentEl.textContent = `${pct}%`;
      if (uploadBarFillEl) uploadBarFillEl.style.width = `${pct}%`;
    }
    if (message.type === 'UPLOAD_FAILED') {
      lastFailedSessionId = message.sessionId || null;
      failedErrorMsgEl.textContent = message.error || 'Échec de transmission vers Reunitool';
      showState('failed');
    }
  });

  // Settings panel toggle
  toggleSettings.addEventListener('click', () => {
    settingsPanel.classList.toggle('hidden');
    const isHidden = settingsPanel.classList.contains('hidden');
    document.getElementById('settings-chevron')!.textContent = isHidden ? '▼' : '▲';
  });

  inputApiUrl.addEventListener('change', async () => {
    const val = inputApiUrl.value.trim() || 'http://localhost:3001';
    await chrome.storage.sync.set({ reunitool_api_url: val });
    await refreshPairingStatus();
  });

  btnPair.addEventListener('click', async () => {
    const code = inputPairingCode.value.trim();
    if (!code) {
      alert('Veuillez saisir un code d\'appairage généré depuis Reunitool');
      return;
    }
    btnPair.textContent = '...';
    btnPair.setAttribute('disabled', 'true');
    const res = await reunitoolClient.pairWithCode(code);
    btnPair.removeAttribute('disabled');
    btnPair.textContent = 'Jumeler';
    if (res.success) {
      alert('Extension jumelée avec succès au serveur Reunitool !');
      inputPairingCode.value = '';
      await refreshPairingStatus();
    } else {
      alert(`Erreur d'appairage : ${res.error || 'Code invalide ou expiré'}`);
    }
  });

  await refreshPairingStatus();

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;
  activeTabId = tab.id;

  // Check if recording is already active
  chrome.runtime.sendMessage({ type: 'GET_RECORDING_STATE' }, response => {
    if (response?.isRecording) {
      if (recModePillEl) recModePillEl.textContent = 'Audio seul';
      if (recTitleEl && response.metadata?.title) {
        recTitleEl.textContent = response.metadata.title;
      }
      showState('recording');
      updatePauseUi(Boolean(response.isPaused));
      startTimer(response.elapsedSeconds || 0, Boolean(response.isPaused));
      return;
    }

    // Query active tab content script for meeting metadata
    chrome.tabs.sendMessage(activeTabId!, { type: 'GET_MEETING_INFO' }, res => {
      if (res?.success && res.metadata) {
        currentMeetingMetadata = res.metadata;
        platformText.textContent = `${res.metadata.platform.replace('_', ' ')} détecté`;
        meetingTitleEl.textContent = res.metadata.title;
        meetingUrlEl.textContent = res.metadata.meetingUrl;
        recTitleEl.textContent = res.metadata.title;
      } else {
        platformText.textContent = 'Séance prête';
        meetingTitleEl.textContent = tab.title || 'Séance en cours';
        meetingUrlEl.textContent = tab.url || '';
        recTitleEl.textContent = tab.title || 'Séance';
        currentMeetingMetadata = {
          title: tab.title || 'Séance',
          platform: 'google_meet',
          meetingUrl: tab.url || ''
        };
      }
      showState('idle');
    });
  });
}

function startTimer(initialSeconds = 0, paused = false) {
  timerSeconds = initialSeconds;
  timerEl.textContent = formatTime(timerSeconds);
  if (timerInterval) clearInterval(timerInterval);
  if (!paused) {
    timerInterval = setInterval(() => {
      timerSeconds++;
      timerEl.textContent = formatTime(timerSeconds);
    }, 1000);
  }
}

btnPause.addEventListener('click', () => {
  if (isPausedState) {
    chrome.runtime.sendMessage({ type: 'RESUME_RECORDING' }, res => {
      if (res?.success) {
        updatePauseUi(false);
        startTimer(timerSeconds, false);
      }
    });
  } else {
    chrome.runtime.sendMessage({ type: 'PAUSE_RECORDING' }, res => {
      if (res?.success) {
        updatePauseUi(true);
        startTimer(timerSeconds, true);
      }
    });
  }
});

btnStart.addEventListener('click', async () => {
  if (!activeTabId) return;

  // Check/request microphone permission for dual-stream audio
  try {
    const micTest = await navigator.mediaDevices.getUserMedia({ audio: true });
    micTest.getTracks().forEach(t => t.stop());
  } catch (micErr) {
    const proceed = confirm(
      "Accès au microphone non autorisé ou indisponible.\n\nSouhaitez-vous continuer avec l'audio distant de l'onglet uniquement ?\n(Votre voix locale ne sera pas enregistrée dans le mix)"
    );
    if (!proceed) return;
  }

  if (recModePillEl) recModePillEl.textContent = 'Audio seul';

  chrome.runtime.sendMessage(
    {
      type: 'START_RECORDING',
      tabId: activeTabId,
      captureMode: 'audio',
      metadata: currentMeetingMetadata
    },
    res => {
      if (res?.success) {
        showState('recording');
        updatePauseUi(false);
        startTimer(0, false);
      } else {
        alert(`Impossible de démarrer la capture : ${res?.error || 'erreur inconnue'}`);
      }
    }
  );
});

btnStop.addEventListener('click', () => {
  if (timerInterval) clearInterval(timerInterval);
  showState('uploading');

  if (uploadPercentEl) uploadPercentEl.textContent = '0%';
  if (uploadBarFillEl) uploadBarFillEl.style.width = '0%';

  chrome.runtime.sendMessage({ type: 'STOP_RECORDING' }, res => {
    if (res?.success) {
      if (uploadPercentEl) uploadPercentEl.textContent = '100%';
      if (uploadBarFillEl) uploadBarFillEl.style.width = '100%';
      createdMeetingId = res.meetingId || null;
      setTimeout(() => showState('done'), 400);
    } else {
      lastFailedSessionId = res?.sessionId || null;
      failedErrorMsgEl.textContent = res?.error || 'Échec de transmission vers le proxy';
      showState('failed');
    }
  });
});

btnRetry.addEventListener('click', () => {
  if (!lastFailedSessionId) {
    alert('Aucun identifiant de session à réenvoyer');
    showState('idle');
    return;
  }

  showState('uploading');
  if (uploadPercentEl) uploadPercentEl.textContent = '0%';
  if (uploadBarFillEl) uploadBarFillEl.style.width = '0%';

  chrome.runtime.sendMessage(
    {
      type: 'RETRY_UPLOAD',
      target: 'offscreen',
      sessionId: lastFailedSessionId
    },
    res => {
      if (res?.success) {
        if (uploadPercentEl) uploadPercentEl.textContent = '100%';
        if (uploadBarFillEl) uploadBarFillEl.style.width = '100%';
        createdMeetingId = res.meetingId || null;
        lastFailedSessionId = null;
        setTimeout(() => showState('done'), 400);
      } else {
        failedErrorMsgEl.textContent = res?.error || 'Nouvel échec de transmission';
        showState('failed');
      }
    }
  );
});

btnCancelRetry.addEventListener('click', () => {
  showState('idle');
});

btnOpenApp.addEventListener('click', async () => {
  const data: Record<string, any> = await chrome.storage.sync.get(['reunitool_api_url']);
  const appUrl = (data.reunitool_api_url as string) || 'http://localhost:3000';
  chrome.tabs.create({ url: appUrl });
});

btnViewMeeting.addEventListener('click', async () => {
  const data: Record<string, any> = await chrome.storage.sync.get(['reunitool_api_url']);
  const appUrl = (data.reunitool_api_url as string) || 'http://localhost:3000';
  const targetUrl = createdMeetingId ? `${appUrl}/#meeting/${createdMeetingId}` : appUrl;
  chrome.tabs.create({ url: targetUrl });
});

document.addEventListener('DOMContentLoaded', init);
