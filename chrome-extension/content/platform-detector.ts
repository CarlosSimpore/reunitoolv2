import { MeetingPlatformAdapter } from './meeting-adapter';
import { GoogleMeetAdapter } from './google-meet-adapter';
import { ZoomWebAdapter } from './zoom-adapter';
import { TeamsWebAdapter } from './teams-adapter';

const adapters: MeetingPlatformAdapter[] = [
  new GoogleMeetAdapter(),
  new ZoomWebAdapter(),
  new TeamsWebAdapter()
];

function detectCurrentPlatform(): MeetingPlatformAdapter | null {
  const currentUrl = window.location.href;
  return adapters.find(adapter => adapter.matches(currentUrl)) || null;
}

// Notify background service worker when meeting is detected
async function notifyMeetingDetected() {
  const adapter = detectCurrentPlatform();
  if (!adapter) return;

  try {
    const metadata = await adapter.getMeetingMetadata();
    chrome.runtime.sendMessage({
      type: 'REUNITOOL_MEETING_DETECTED',
      payload: metadata
    });
  } catch (err) {
    console.warn('[Reunitool] Error reading meeting metadata:', err);
  }
}

// Listen for popup requests
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'GET_MEETING_INFO') {
    const adapter = detectCurrentPlatform();
    if (adapter) {
      adapter.getMeetingMetadata().then(metadata => {
        sendResponse({ success: true, metadata });
      }).catch(err => {
        sendResponse({ success: false, error: String(err) });
      });
      return true; // async sendResponse
    } else {
      sendResponse({ success: false, reason: 'Unsupported platform' });
    }
  }
});

// Run initial detection
notifyMeetingDetected();
