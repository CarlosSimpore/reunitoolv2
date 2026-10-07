import { MeetingPlatformAdapter, MeetingMetadata } from './meeting-adapter';

export class ZoomWebAdapter implements MeetingPlatformAdapter {
  platformName = 'Zoom Web';

  matches(url: string): boolean {
    return url.includes('zoom.us/wc/') || url.includes('zoom.us/j/');
  }

  async getMeetingMetadata(): Promise<MeetingMetadata> {
    const url = window.location.href;
    let title = 'Zoom Meeting';

    if (document.title && !document.title.toLowerCase().startsWith('zoom')) {
      title = document.title.trim();
    }

    const match = url.match(/\/j\/([0-9]+)/);
    const meetingId = match ? match[1] : '';

    if (meetingId && title === 'Zoom Meeting') {
      title = `Zoom Meeting (${meetingId})`;
    }

    return {
      platform: 'zoom',
      title,
      meetingUrl: url,
      startedAt: new Date().toISOString()
    };
  }
}
