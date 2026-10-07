import { recordingStore } from '../storage/recording-store';
import { reunitoolClient } from '../api/reunitool-client';

let mediaRecorder: MediaRecorder | null = null;
let currentStream: MediaStream | null = null;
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
      .catch(err => sendResponse({ success: false, error: String(err) }));
    return true; // async
  }

  if (message.type === 'OFFSCREEN_STOP_CAPTURE') {
    stopCapture()
      .then(res => sendResponse({ success: true, ...res }))
      .catch(err => sendResponse({ success: false, error: String(err) }));
    return true; // async
  }
});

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

  if (captureMode === 'video') {
    // Audio + Video capture from tab stream
    mediaStream = await navigator.mediaDevices.getUserMedia({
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

    // Pick video MIME type
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
      activeMimeType = 'video/webm;codecs=vp9,opus';
    } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) {
      activeMimeType = 'video/webm;codecs=vp8,opus';
    } else {
      activeMimeType = 'video/webm';
    }

    mediaRecorder = new MediaRecorder(mediaStream, {
      mimeType: activeMimeType,
      audioBitsPerSecond: 64000,
      videoBitsPerSecond: 800000
    });

    // MVP safety limit for video memory/blob
    if (maxDurationTimeout) clearTimeout(maxDurationTimeout);
    maxDurationTimeout = setTimeout(() => {
      console.warn('[Reunitool Offscreen] Max video duration reached (15 min); stopping capture.');
      chrome.runtime.sendMessage({
        type: 'RECORDING_AUTO_STOPPED',
        reason: `Session vidéo limitée à ${MAX_VIDEO_MINUTES} min maximum pour garantir la stabilité.`
      });
    }, MAX_VIDEO_MINUTES * 60 * 1000);
  } else {
    // Audio only capture (OPUS 64kbps) - preserved as-is
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      } as any,
      video: false
    });

    activeMimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';

    mediaRecorder = new MediaRecorder(mediaStream, {
      mimeType: activeMimeType,
      audioBitsPerSecond: 64000
    });
  }

  currentStream = mediaStream;

  // CRITICAL: Route audio to speakers so the user continues to hear the meeting normally!
  audioContext = new AudioContext();
  const sourceNode = audioContext.createMediaStreamSource(mediaStream);
  sourceNode.connect(audioContext.destination);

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
}

async function stopCapture(): Promise<{ uploadStatus: string; meetingId?: string }> {
  if (maxDurationTimeout) {
    clearTimeout(maxDurationTimeout);
    maxDurationTimeout = null;
  }

  return new Promise((resolve, reject) => {
    if (!mediaRecorder) {
      return reject(new Error('MediaRecorder is not active'));
    }

    mediaRecorder.onstop = async () => {
      try {
        // Assemble all IndexedDB chunks with dynamic MIME type
        const { blob, mimeType, captureMode } = await recordingStore.assembleRecording(
          activeSessionId,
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

        // Clean up temporary chunks and metadata
        await recordingStore.clearSession(activeSessionId);

        // Clean up media streams & audio context
        if (currentStream) {
          currentStream.getTracks().forEach(track => track.stop());
          currentStream = null;
        }
        if (audioContext) {
          await audioContext.close();
          audioContext = null;
        }

        resolve({
          uploadStatus: 'completed',
          meetingId: uploadResult.meetingId
        });
      } catch (err) {
        reject(err);
      }
    };

    mediaRecorder.stop();
  });
}
