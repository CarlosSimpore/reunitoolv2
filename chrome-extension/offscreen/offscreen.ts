import { recordingStore } from '../storage/recording-store';
import { reunitoolClient } from '../api/reunitool-client';

let mediaRecorder: MediaRecorder | null = null;
let currentStream: MediaStream | null = null;
let currentMicStream: MediaStream | null = null;
let audioContext: AudioContext | null = null;
let chunkCounter = 0;
let activeSessionId = '';
let activeMetadata: any = null;
let activeCaptureMode: 'audio' = 'audio';
let activeMimeType = '';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.target !== 'offscreen') return;

  if (message.type === 'OFFSCREEN_START_CAPTURE') {
    startCapture(message.streamId, message.sessionId, message.metadata)
      .then(() => sendResponse({ success: true }))
      .catch(err => sendResponse({ success: false, error: err?.message || String(err) }));
    return true; // async
  }

  if (message.type === 'OFFSCREEN_STOP_CAPTURE') {
    stopCapture()
      .then(res => sendResponse({ success: true, ...res }))
      .catch(err => sendResponse({ success: false, error: err?.message || String(err) }));
    return true; // async
  }

  if (message.type === 'OFFSCREEN_ABORT_CAPTURE') {
    abortCapture()
      .then(() => sendResponse({ success: true }))
      .catch(err => sendResponse({ success: false, error: err?.message || String(err) }));
    return true; // async
  }

  if (message.type === 'OFFSCREEN_PAUSE_CAPTURE') {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.pause();
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: 'Enregistreur non actif' });
    }
    return;
  }

  if (message.type === 'OFFSCREEN_RESUME_CAPTURE') {
    if (mediaRecorder && mediaRecorder.state === 'paused') {
      mediaRecorder.resume();
      sendResponse({ success: true });
    } else {
      sendResponse({ success: false, error: 'Enregistreur non en pause' });
    }
    return;
  }

  if (message.type === 'RETRY_UPLOAD') {
    retryUpload(message.sessionId)
      .then(res => sendResponse({ success: true, ...res }))
      .catch(err => sendResponse({ success: false, error: err?.message || String(err) }));
    return true; // async
  }
});

async function cleanupMediaResources() {
  if (currentStream) {
    try {
      currentStream.getTracks().forEach(track => track.stop());
    } catch {}
    currentStream = null;
  }
  if (currentMicStream) {
    try {
      currentMicStream.getTracks().forEach(track => track.stop());
    } catch {}
    currentMicStream = null;
  }
  if (audioContext) {
    try {
      await audioContext.close();
    } catch {}
    audioContext = null;
  }
}

async function abortCapture() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    try {
      mediaRecorder.stop();
    } catch {}
  }
  mediaRecorder = null;
  await cleanupMediaResources();
}

async function startCapture(
  streamId: string,
  sessionId: string,
  metadata: any
) {
  activeSessionId = sessionId;
  activeMetadata = metadata;
  activeCaptureMode = 'audio';
  chunkCounter = 0;

  try {
    // 1. Capture tab audio stream
    const tabStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      } as any,
      video: false
    });
    currentStream = tabStream;

    // 2. Capture local microphone for dual-stream mixing (with graceful fallback if unavailable)
    let micStream: MediaStream | null = null;
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      currentMicStream = micStream;
      console.log('[Reunitool Offscreen] Local mic captured for dual-stream audio mix');
    } catch (micErr) {
      console.warn('[Reunitool Offscreen] Local mic unavailable or permission denied; continuing with tab audio only:', micErr);
    }

    // 3. Audio Graph Mix (AudioContext)
    audioContext = new AudioContext();
    const tabSourceNode = audioContext.createMediaStreamSource(tabStream);
    // Route tab audio to speakers so user continues to hear meeting participants normally!
    tabSourceNode.connect(audioContext.destination);

    // Create mix destination for MediaRecorder
    const mixedDestination = audioContext.createMediaStreamDestination();
    tabSourceNode.connect(mixedDestination);

    if (micStream && micStream.getAudioTracks().length > 0) {
      const micSourceNode = audioContext.createMediaStreamSource(micStream);
      // Connect to mix destination ONLY — NEVER to audioContext.destination (prevents user hearing themselves / feedback loop)
      micSourceNode.connect(mixedDestination);
    }

    // 4. Set up MediaRecorder (Pure Audio MVP)
    const recorderStream = mixedDestination.stream;
    activeMimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';

    mediaRecorder = new MediaRecorder(recorderStream, {
      mimeType: activeMimeType,
      audioBitsPerSecond: 64000
    });

    // Save session metadata
    await recordingStore.saveSessionMeta({
      sessionId: activeSessionId,
      captureMode: 'audio',
      mimeType: activeMimeType,
      startedAt: new Date().toISOString()
    });

    // Stream chunks every 3 seconds to IndexedDB to survive tab crashes
    mediaRecorder.ondataavailable = async event => {
      if (event.data && event.data.size > 0) {
        chunkCounter++;
        await recordingStore.addChunk(activeSessionId, chunkCounter, event.data);
      }
    };

    mediaRecorder.start(3000);
    console.log('[Reunitool Offscreen] Audio recording started:', {
      sessionId,
      mimeType: activeMimeType
    });
  } catch (err: any) {
    console.error('[Reunitool Offscreen] Capture start failed:', err);
    await cleanupMediaResources();
    throw err;
  }
}

async function stopCapture(): Promise<{ meetingId: string; status: string; sessionId: string }> {
  return new Promise((resolve, reject) => {
    if (!mediaRecorder || mediaRecorder.state === 'inactive') {
      cleanupMediaResources().then(() => reject(new Error('MediaRecorder is not active')));
      return;
    }

    mediaRecorder.onstop = async () => {
      await cleanupMediaResources();

      try {
        const assembledBlob = await recordingStore.getAssembledBlob(activeSessionId);
        if (!assembledBlob || assembledBlob.size === 0) {
          throw new Error('No recorded audio data found in storage');
        }

        const sessionMeta = await recordingStore.getSessionMeta(activeSessionId);
        const startedAt = sessionMeta?.startedAt;
        const endedAt = new Date().toISOString();

        console.log('[Reunitool Offscreen] Uploading audio recording to Reunitool proxy:', {
          sessionId: activeSessionId,
          size: assembledBlob.size,
          type: activeMimeType
        });

        const uploadResult = await reunitoolClient.uploadRecording({
          title: activeMetadata?.title || 'Enregistrement Réunion',
          platform: activeMetadata?.platform || 'google_meet',
          captureMode: 'audio',
          mimeType: activeMimeType,
          meetingUrl: activeMetadata?.meetingUrl || '',
          audioBlob: assembledBlob,
          startedAt,
          endedAt,
          onProgress: (percent: number) => {
            chrome.runtime.sendMessage({
              type: 'UPLOAD_PROGRESS',
              sessionId: activeSessionId,
              percent
            }).catch(() => {});
          }
        });

        await recordingStore.clearSession(activeSessionId);
        console.log('[Reunitool Offscreen] Upload success:', uploadResult);

        resolve({
          meetingId: uploadResult.meetingId,
          status: uploadResult.status,
          sessionId: activeSessionId
        });
      } catch (err: any) {
        console.error('[Reunitool Offscreen] Upload failed; chunks preserved for retry:', err);
        chrome.runtime.sendMessage({
          type: 'UPLOAD_FAILED',
          sessionId: activeSessionId,
          error: err?.message || String(err)
        }).catch(() => {});
        reject(err);
      }
    };

    mediaRecorder.stop();
  });
}

async function retryUpload(sessionId: string): Promise<{ meetingId: string; status: string }> {
  const assembledBlob = await recordingStore.getAssembledBlob(sessionId);
  if (!assembledBlob || assembledBlob.size === 0) {
    throw new Error('Aucun chunk disponible pour cette session.');
  }

  const sessionMeta = await recordingStore.getSessionMeta(sessionId);
  const mimeType = sessionMeta?.mimeType || 'audio/webm';

  console.log(`[Reunitool Offscreen] Retrying upload for session ${sessionId} (${assembledBlob.size} bytes)...`);

  const uploadResult = await reunitoolClient.uploadRecording({
    title: 'Enregistrement Réunion (Réessai)',
    platform: 'google_meet',
    captureMode: 'audio',
    mimeType,
    meetingUrl: '',
    audioBlob: assembledBlob,
    startedAt: sessionMeta?.startedAt,
    endedAt: new Date().toISOString(),
    onProgress: (percent: number) => {
      chrome.runtime.sendMessage({
        type: 'UPLOAD_PROGRESS',
        sessionId,
        percent
      }).catch(() => {});
    }
  });

  await recordingStore.clearSession(sessionId);
  return uploadResult;
}
