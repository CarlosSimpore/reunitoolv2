export interface MeetingMetadata {
  platform: 'google_meet' | 'zoom' | 'teams' | 'unknown';
  title: string;
  meetingUrl: string;
  participantsCount?: number;
  participants?: string[];
  startedAt: string;
}

export interface MeetingPlatformAdapter {
  platformName: string;
  matches(url: string): boolean;
  getMeetingMetadata(): Promise<MeetingMetadata>;
}
