import { recordingStore } from '../storage/recording-store';
import { reunitoolClient } from '../api/reunitool-client';

let mediaRecorder: MediaRecorder | null = null;
let currentStream: MediaStream | null = null;
let currentMicStream: MediaStream | null = null;
let audioContext: AudioContext | null = null;
let chunkCounter = 0;
let activeSessionId = '';
let activeMetadata: any = null;
let activeCaptureMode: 'audio' | 'video' = 'audio';
let activeMimeType = '';
let maxDurationTimeout: any = null;

const MAX_VIDEO_MINUTES = 15;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.target !== 'offscreen') return;

  if (message.type === 'OFFSCREEN_START_CAPTURE') {
    startCapture(message.streamId, message.sessionId, message.captureMode || 'audio', message.metadata)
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
  if (maxDurationTimeout) {
    clearTimeout(maxDurationTimeout);
    maxDurationTimeout = null;
  }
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
  captureMode: 'audio' | 'video',
  metadata: any
) {
  activeSessionId = sessionId;
  activeMetadata = metadata;
  activeCaptureMode = captureMode;
  chunkCounter = 0;

  let mediaStream: MediaStream;

  try {
    // 1. Capture tab stream (remote audio + tab video if video mode)
    let tabStream: MediaStream;
    if (captureMode === 'video') {
      tabStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: 'tab',
            chromeMediaSourceId: streamId
          }
        } as any,
        video: {
          mandatory: {
            chromeMediaSource: 'tab',
            chromeMediaSourceId: streamId,
            maxWidth: 1280,
            maxHeight: 720,
            maxFrameRate: 15
          }
        } as any
      });
    } else {
      tabStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: 'tab',
            chromeMediaSourceId: streamId
          }
        } as any,
        video: false
      });
    }
    currentStream = tabStream;

    // 2. Capture local microphone for dual-stream mixing (with graceful fallback if refused/unavailable)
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
    // Route tab audio to speakers so the user continues to hear meeting participants normally!
    tabSourceNode.connect(audioContext.destination);

    // Create mix destination for MediaRecorder
    const mixedDestination = audioContext.createMediaStreamDestination();
    tabSourceNode.connect(mixedDestination);

    if (micStream && micStream.getAudioTracks().length > 0) {
      const micSourceNode = audioContext.createMediaStreamSource(micStream);
      // Connect to mix destination ONLY — NEVER to audioContext.destination (prevents user hearing themselves / feedback loop)
      micSourceNode.connect(mixedDestination);
    }

    // 4. Assemble final stream for MediaRecorder
    let recorderStream: MediaStream;
    if (captureMode === 'video') {
      const videoTracks = tabStream.getVideoTracks();
      const mixedAudioTracks = mixedDestination.stream.getAudioTracks();
      recorderStream = new MediaStream([...videoTracks, ...mixedAudioTracks]);

      if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
        activeMimeType = 'video/webm;codecs=vp9,opus';
      } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
        activeMimeType = 'video/webm;codecs=vp8,opus';
      } else {
        activeMimeType = 'video/webm';
      }

      mediaRecorder = new MediaRecorder(recorderStream, {
        mimeType: activeMimeType,
        audioBitsPerSecond: 64000,
        videoBitsPerSecond: 800000
      });

      // 15-minute video safety limit
      if (maxDurationTimeout) clearTimeout(maxDurationTimeout);
      maxDurationTimeout = setTimeout(async () => {
        console.warn(`[Reunitool Offscreen] Max video duration reached (${MAX_VIDEO_MINUTES} min); stopping capture.`);
        chrome.runtime.sendMessage({
          type: 'RECORDING_AUTO_STOPPED',
          reason: `Session vidéo limitée à ${MAX_VIDEO_MINUTES} min maximum pour garantir la stabilité.`
        }).catch(() => {});

        try {
          await stopCapture();
          chrome.runtime.sendMessage({ type: 'OFFSCREEN_RECORDING_ENDED' }).catch(() => {});
        } catch (autoStopErr) {
          console.error('[Reunitool Offscreen] Auto-stop error:', autoStopErr);
        }
      }, MAX_VIDEO_MINUTES * 60 * 1000);
    } else {
      recorderStream = mixedDestination.stream;

      activeMimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';

      mediaRecorder = new MediaRecorder(recorderStream, {
        mimeType: activeMimeType,
        audioBitsPerSecond: 64000
      });
    }

    // Save session metadata
    await recordingStore.saveSessionMeta({
      sessionId: activeSessionId,
      captureMode: activeCaptureMode,
      mimeType: activeMimeType,
      startedAt: new Date().toISOString()
    });

    mediaRecorder.ondataavailable = async event => {
      if (event.data && event.data.size > 0) {
        await recordingStore.saveChunk(activeSessionId, chunkCounter++, event.data);
      }
    };

    // 3-second chunks for memory safety
    mediaRecorder.start(3000);
  } catch (err) {
    await cleanupMediaResources();
    mediaRecorder = null;
    throw err;
  }
}

async function stopCapture(): Promise<{ uploadStatus: string; meetingId?: string; sessionId: string }> {
  if (maxDurationTimeout) {
    clearTimeout(maxDurationTimeout);
    maxDurationTimeout = null;
  }

  const sessionIdToUpload = activeSessionId;

  return new Promise((resolve, reject) => {
    if (!mediaRecorder) {
      return reject(new Error('MediaRecorder is not active'));
    }

    mediaRecorder.onstop = async () => {
      // Release hardware tracks and AudioContext immediately
      await cleanupMediaResources();
      mediaRecorder = null;

      try {
        // Assemble all IndexedDB chunks with dynamic MIME type
        const { blob, mimeType, captureMode } = await recordingStore.assembleRecording(
          sessionIdToUpload,
          activeMimeType
        );

        // Upload to Reunitool Backend Proxy with real progress notification
        const uploadResult = await reunitoolClient.uploadRecording({
          title: activeMetadata?.title || 'Enregistrement Réunion',
          platform: activeMetadata?.platform || 'google_meet',
          captureMode,
          mimeType,
          meetingUrl: activeMetadata?.meetingUrl || '',
          audioBlob: blob,
          startedAt: activeMetadata?.startedAt,
          endedAt: new Date().toISOString(),
          participants: activeMetadata?.participants,
          onProgress: percent => {
            chrome.runtime.sendMessage({
              type: 'UPLOAD_PROGRESS',
              percent
            }).catch(() => {});
          }
        });

        // Clean up temporary chunks and metadata only on successful upload
        await recordingStore.clearSession(sessionIdToUpload);

        resolve({
          uploadStatus: 'completed',
          meetingId: uploadResult.meetingId,
          sessionId: sessionIdToUpload
        });
      } catch (err: any) {
        console.error('[Reunitool Offscreen] Upload failed; preserving chunks in IndexedDB for retry:', err);
        chrome.runtime.sendMessage({
          type: 'UPLOAD_FAILED',
          sessionId: sessionIdToUpload,
          error: err?.message || 'Échec de transmission'
        }).catch(() => {});
        reject(err);
      }
    };

    if (mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    } else {
      mediaRecorder.onstop(new Event('stop'));
    }
  });
}

async function retryUpload(sessionId: string): Promise<{ uploadStatus: string; meetingId?: string }> {
  const meta = await recordingStore.getSessionMeta(sessionId);
  if (!meta) {
    throw new Error('Aucune session enregistrée trouvée pour réessai');
  }

  const { blob, mimeType, captureMode } = await recordingStore.assembleRecording(
    sessionId,
    meta.mimeType
  );

  const uploadResult = await reunitoolClient.uploadRecording({
    title: activeMetadata?.title || 'Enregistrement Réunion',
    platform: activeMetadata?.platform || 'google_meet',
    captureMode: meta.captureMode || captureMode,
    mimeType,
    meetingUrl: activeMetadata?.meetingUrl || '',
    audioBlob: blob,
    startedAt: meta.startedAt,
    endedAt: new Date().toISOString(),
    participants: activeMetadata?.participants,
    onProgress: percent => {
      chrome.runtime.sendMessage({
        type: 'UPLOAD_PROGRESS',
        percent
      }).catch(() => {});
    }
  });

  // Successful retry: clean up session
  await recordingStore.clearSession(sessionId);

  return {
    uploadStatus: 'completed',
    meetingId: uploadResult.meetingId
  };
}
