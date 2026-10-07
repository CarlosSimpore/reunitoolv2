import { MeetingPlatformAdapter, MeetingMetadata } from './meeting-adapter';

export class TeamsWebAdapter implements MeetingPlatformAdapter {
  platformName = 'Microsoft Teams';

  matches(url: string): boolean {
    return url.includes('teams.microsoft.com') || url.includes('teams.cloud.microsoft');
  }

  async getMeetingMetadata(): Promise<MeetingMetadata> {
    const url = window.location.href;
    let title = 'Microsoft Teams Meeting';

    if (document.title && !document.title.toLowerCase().startsWith('teams')) {
      title = document.title.replace(' | Microsoft Teams', '').trim();
    }

    return {
      platform: 'teams',
      title,
      meetingUrl: url,
      startedAt: new Date().toISOString()
    };
  }
}
