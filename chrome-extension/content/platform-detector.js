(() => {
  // chrome-extension/content/google-meet-adapter.ts
  var GoogleMeetAdapter = class {
    constructor() {
      this.platformName = "Google Meet";
    }
    matches(url) {
      return url.startsWith("https://meet.google.com/");
    }
    async getMeetingMetadata() {
      const url = window.location.href;
      let title = "Google Meet Session";
      const documentTitle = document.title;
      if (documentTitle && !documentTitle.toLowerCase().includes("meet.google.com")) {
        title = documentTitle.replace(" - Google Meet", "").trim();
      }
      const meetingCodeMatch = url.match(/meet\.google\.com\/([a-z0-9-]+)/i);
      const meetingCode = meetingCodeMatch ? meetingCodeMatch[1] : "";
      if (title === "Google Meet Session" && meetingCode) {
        title = `Google Meet (${meetingCode})`;
      }
      const participants = [];
      const participantElements = document.querySelectorAll("[data-requested-participant-id], [data-participant-id]");
      participantElements.forEach((el) => {
        const name = el.getAttribute("aria-label") || el.textContent;
        if (name && !participants.includes(name.trim())) {
          participants.push(name.trim());
        }
      });
      return {
        platform: "google_meet",
        title,
        meetingUrl: url,
        participantsCount: Math.max(1, participants.length),
        participants: participants.length > 0 ? participants : ["Participant Google Meet"],
        startedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
  };

  // chrome-extension/content/zoom-adapter.ts
  var ZoomWebAdapter = class {
    constructor() {
      this.platformName = "Zoom Web";
    }
    matches(url) {
      return url.includes("zoom.us/wc/") || url.includes("zoom.us/j/");
    }
    async getMeetingMetadata() {
      const url = window.location.href;
      let title = "Zoom Meeting";
      if (document.title && !document.title.toLowerCase().startsWith("zoom")) {
        title = document.title.trim();
      }
      const match = url.match(/\/j\/([0-9]+)/);
      const meetingId = match ? match[1] : "";
      if (meetingId && title === "Zoom Meeting") {
        title = `Zoom Meeting (${meetingId})`;
      }
      return {
        platform: "zoom",
        title,
        meetingUrl: url,
        startedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
  };

  // chrome-extension/content/teams-adapter.ts
  var TeamsWebAdapter = class {
    constructor() {
      this.platformName = "Microsoft Teams";
    }
    matches(url) {
      return url.includes("teams.microsoft.com") || url.includes("teams.cloud.microsoft");
    }
    async getMeetingMetadata() {
      const url = window.location.href;
      let title = "Microsoft Teams Meeting";
      if (document.title && !document.title.toLowerCase().startsWith("teams")) {
        title = document.title.replace(" | Microsoft Teams", "").trim();
      }
      return {
        platform: "teams",
        title,
        meetingUrl: url,
        startedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
  };

  // chrome-extension/content/platform-detector.ts
  var adapters = [
    new GoogleMeetAdapter(),
    new ZoomWebAdapter(),
    new TeamsWebAdapter()
  ];
  function detectCurrentPlatform() {
    const currentUrl = window.location.href;
    return adapters.find((adapter) => adapter.matches(currentUrl)) || null;
  }
  async function notifyMeetingDetected() {
    const adapter = detectCurrentPlatform();
    if (!adapter) return;
    try {
      const metadata = await adapter.getMeetingMetadata();
      chrome.runtime.sendMessage({
        type: "REUNITOOL_MEETING_DETECTED",
        payload: metadata
      });
    } catch (err) {
      console.warn("[Reunitool] Error reading meeting metadata:", err);
    }
  }
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "GET_MEETING_INFO") {
      const adapter = detectCurrentPlatform();
      if (adapter) {
        adapter.getMeetingMetadata().then((metadata) => {
          sendResponse({ success: true, metadata });
        }).catch((err) => {
          sendResponse({ success: false, error: String(err) });
        });
        return true;
      } else {
        sendResponse({ success: false, reason: "Unsupported platform" });
      }
    }
  });
  notifyMeetingDetected();
})();
//# sourceMappingURL=platform-detector.js.map
