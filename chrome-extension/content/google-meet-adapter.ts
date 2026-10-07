import { MeetingPlatformAdapter, MeetingMetadata } from './meeting-adapter';

export class GoogleMeetAdapter implements MeetingPlatformAdapter {
  platformName = 'Google Meet';

  matches(url: string): boolean {
    return url.startsWith('https://meet.google.com/');
  }

  async getMeetingMetadata(): Promise<MeetingMetadata> {
    const url = window.location.href;

    // Best effort title extraction without depending rigidly on internal obfuscated classes
    let title = 'Google Meet Session';
    const documentTitle = document.title;
    if (documentTitle && !documentTitle.toLowerCase().includes('meet.google.com')) {
      title = documentTitle.replace(' - Google Meet', '').trim();
    }

    // Try finding visible meeting code or title in header
    const meetingCodeMatch = url.match(/meet\.google\.com\/([a-z0-9-]+)/i);
    const meetingCode = meetingCodeMatch ? meetingCodeMatch[1] : '';

    if (title === 'Google Meet Session' && meetingCode) {
      title = `Google Meet (${meetingCode})`;
    }

    // Best-effort participant detection
    const participants: string[] = [];
    const participantElements = document.querySelectorAll('[data-requested-participant-id], [data-participant-id]');
    participantElements.forEach(el => {
      const name = el.getAttribute('aria-label') || el.textContent;
      if (name && !participants.includes(name.trim())) {
        participants.push(name.trim());
      }
    });

    return {
      platform: 'google_meet',
      title,
      meetingUrl: url,
      participantsCount: Math.max(1, participants.length),
      participants: participants.length > 0 ? participants : ['Participant Google Meet'],
      startedAt: new Date().toISOString()
    };
  }
}
