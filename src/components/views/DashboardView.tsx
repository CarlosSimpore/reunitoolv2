import React from 'react';
import {
  Radio,
  UploadCloud,
  FileText,
  Calendar,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Users,
  Video,
  FileAudio,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { Meeting, UpcomingMeeting, MeetingPlatform } from '../../types/meeting';

interface DashboardViewProps {
  meetings: Meeting[];
  upcomingMeetings: UpcomingMeeting[];
  onSelectMeeting: (id: string) => void;
  onStartRecord: () => void;
  onOpenUpload: () => void;
  onOpenTranscriptImport: () => void;
  onNavigateToMeetings: () => void;
  onNavigateToActions: () => void;
  onNavigateToDocuments: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  meetings,
  upcomingMeetings,
  onSelectMeeting,
  onStartRecord,
  onOpenUpload,
  onOpenTranscriptImport,
  onNavigateToMeetings,
  onNavigateToActions,
  onNavigateToDocuments
}) => {
  const pendingActionsTotal = meetings.reduce(
    (acc, m) => acc + m.recommendations.filter(r => r.status !== 'done').length,
    0
  );

  const completedMeetingsCount = meetings.filter(m => m.status === 'completed').length;
  const processingMeetingsCount = meetings.filter(m =>
    ['uploading', 'processing', 'transcribing', 'analyzing', 'generating_document'].includes(m.status)
  ).length;

  const renderPlatformBadge = (platform: MeetingPlatform) => {
    switch (platform) {
      case 'google_meet':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            Google Meet
          </span>
        );
      case 'zoom':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
            Zoom
          </span>
        );
      case 'teams':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
            Microsoft Teams
          </span>
        );
      case 'physical':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            Physical meeting
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-neutral-400"></span>
            Uploaded audio
          </span>
        );
    }
  };

  const renderSourceBadge = (meeting: Meeting) => {
    let label = 'Audio recording';
    if (meeting.source === 'video_recording' || meeting.capture_mode === 'video') {
      label = 'Video recording';
    } else if (meeting.source === 'imported_video') {
      label = 'Imported video';
    } else if (meeting.source === 'imported_audio') {
      label = 'Imported audio';
    } else if (meeting.source === 'transcript_import') {
      label = 'Transcript import';
    } else if (meeting.source === 'audio_recording') {
      label = 'Audio recording';
    }

    const isVideo = label.includes('Video');
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
        {isVideo ? <Video className="w-2.5 h-2.5 text-indigo-500" /> : <FileAudio className="w-2.5 h-2.5 text-indigo-500" />}
        <span>{label}</span>
      </span>
    );
  };

  const renderStatus = (status: Meeting['status']) => {
    if (status === 'completed') {
      return (
        <span className="text-xs text-neutral-600 dark:text-neutral-300 flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Ready</span>
        </span>
      );
    }
    if (status === 'failed') {
      return (
        <span className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Failed</span>
        </span>
      );
    }
    return (
      <span className="text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
        <Loader2 className="w-3 h-3 animate-spin" />
        <span className="capitalize">{status.replace('_', ' ')}</span>
      </span>
    );
  };

  return (
    <div className="p-6 sm:p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-200">
      {/* Hero Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-neutral-200/80 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Good morning, Carlos
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Here's what happened in your meetings and what needs your attention.
          </p>
        </div>

        {/* Primary and secondary CTAs */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={onStartRecord}
            className="py-2.5 px-4 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs flex items-center gap-2 transition-all active:scale-[0.98]"
          >
            <Radio className="w-4 h-4 text-indigo-200 animate-pulse" />
            <span>Record a meeting</span>
          </button>

          <button
            onClick={onOpenUpload}
            className="py-2.5 px-3.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-700/60 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <UploadCloud className="w-4 h-4 text-neutral-500" />
            <span>Upload recording</span>
          </button>

          <button
            onClick={onOpenTranscriptImport}
            className="py-2.5 px-3.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-700/60 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4 text-neutral-500" />
            <span>Import transcript</span>
          </button>
        </div>
      </div>

      {/* Metrics Bar (Tabular Figures) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={onNavigateToMeetings}
          className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 cursor-pointer hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
        >
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Total Meetings Processed
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-neutral-900 dark:text-white tabular-nums">
              {meetings.length}
            </span>
            {processingMeetingsCount > 0 && (
              <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                ({processingMeetingsCount} processing)
              </span>
            )}
          </div>
        </div>

        <div
          onClick={onNavigateToActions}
          className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 cursor-pointer hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
        >
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Open Action Items
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-neutral-900 dark:text-white tabular-nums">
              {pendingActionsTotal}
            </span>
            <span className="text-xs text-neutral-400">assigned to team</span>
          </div>
        </div>

        <div
          onClick={onNavigateToDocuments}
          className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 cursor-pointer hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
        >
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Generated Google Docs
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-neutral-900 dark:text-white tabular-nums">
              {completedMeetingsCount}
            </span>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              Comptes rendus disponibles
            </span>
          </div>
        </div>
      </div>

      {/* Upcoming / Ready to record */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
              Upcoming / Ready to record
            </h2>
          </div>
          <span className="text-xs text-neutral-400">
            Calendar integration & extension detection
          </span>
        </div>

        {upcomingMeetings.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {upcomingMeetings.map(up => (
              <div
                key={up.id}
                className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col justify-between space-y-3 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-neutral-500">
                    <span className="font-mono tabular-nums font-medium text-neutral-700 dark:text-neutral-300">
                      {up.time_start} - {up.time_end}
                    </span>
                    {renderPlatformBadge(up.platform)}
                  </div>
                  <h3 className="text-xs font-semibold text-neutral-900 dark:text-white leading-snug">
                    {up.title}
                  </h3>
                  <p className="text-[11px] text-neutral-400 truncate">
                    {up.participants.join(', ')}
                  </p>
                </div>

                <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between">
                  <a
                    href={up.meeting_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 font-medium flex items-center gap-1"
                  >
                    <span>Rejoindre l'onglet</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <button
                    onClick={onStartRecord}
                    className="px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded-md transition-colors flex items-center gap-1.5"
                  >
                    <Radio className="w-3 h-3 animate-pulse" />
                    <span>Enregistrer</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 bg-white/50 dark:bg-neutral-900/40 text-center space-y-2">
            <p className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
              Aucune séance à venir synchronisée
            </p>
            <p className="text-[11px] text-neutral-400 max-w-sm mx-auto">
              Utilisez le bouton "Enregistrer une séance" ou lancez la capture directement depuis Google Meet avec l'extension Chrome.
            </p>
          </div>
        )}
      </section>

      {/* Recent Meetings */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
            Recent meetings
          </h2>
          <button
            onClick={onNavigateToMeetings}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
          >
            <span>View all meetings ({meetings.length})</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl bg-white dark:bg-neutral-900 overflow-hidden">
          {meetings.slice(0, 5).map(meeting => (
            <div
              key={meeting.id}
              onClick={() => onSelectMeeting(meeting.id)}
              className="p-4 sm:p-5 hover:bg-neutral-50/80 dark:hover:bg-neutral-800/40 cursor-pointer transition-colors group"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                {/* Left info */}
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    {renderPlatformBadge(meeting.platform)}
                    {renderSourceBadge(meeting)}
                    <span className="text-neutral-300 dark:text-neutral-700">·</span>
                    <span className="font-mono tabular-nums text-neutral-500">
                      {meeting.date}
                    </span>
                    {meeting.duration_minutes && (
                      <>
                        <span className="text-neutral-300 dark:text-neutral-700">·</span>
                        <span className="font-mono tabular-nums text-neutral-500">
                          {meeting.duration_minutes} min
                        </span>
                      </>
                    )}
                    {meeting.confidential && (
                      <>
                        <span className="text-neutral-300 dark:text-neutral-700">·</span>
                        <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                          Confidential
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {meeting.title}
                  </h3>

                  <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                    {meeting.summary}
                  </p>
                </div>

                {/* Right meta & status */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0">
                  {renderStatus(meeting.status)}

                  {/* Participant Avatars */}
                  <div className="flex items-center -space-x-1.5 overflow-hidden">
                    {meeting.participants.slice(0, 3).map((p, idx) => (
                      <div
                        key={idx}
                        title={p}
                        className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-neutral-700 border-2 border-white dark:border-neutral-900 flex items-center justify-center text-[10px] font-semibold text-neutral-700 dark:text-neutral-300"
                      >
                        {p.charAt(0)}
                      </div>
                    ))}
                    {meeting.participants.length > 3 && (
                      <div className="w-6 h-6 rounded-full bg-neutral-100 dark:bg-neutral-800 border-2 border-white dark:border-neutral-900 flex items-center justify-center text-[9px] font-medium text-neutral-500">
                        +{meeting.participants.length - 3}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
