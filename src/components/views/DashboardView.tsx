import React from 'react';
import { ArrowRight, FileText, Radio, UploadCloud, Calendar, ArrowUpRight } from 'lucide-react';
import { Meeting, UpcomingMeeting, getMeetingStatusLabel } from '../../types/meeting';

interface DashboardViewProps {
  meetings: Meeting[];
  upcomingMeetings: UpcomingMeeting[];
  onSelectMeeting: (id: string) => void;
  onStartRecord: () => void;
  onNavigateToMeetings: () => void;
  onNavigateToActions: () => void;
  onNavigateToDocuments: () => void;
}

const dateLabel = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date non renseignée' : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

export const DashboardView: React.FC<DashboardViewProps> = ({ meetings, upcomingMeetings, onSelectMeeting, onStartRecord, onNavigateToMeetings, onNavigateToActions, onNavigateToDocuments }) => {
  const isDemoMode = import.meta.env.VITE_DATA_MODE === 'demo';
  const [apiMetrics, setApiMetrics] = React.useState<{ meetings_this_month: number; to_review: number; overdue_actions: number; validated_reports: number } | null>(null);
  React.useEffect(() => {
    if (isDemoMode) return;
    let mounted = true;
    fetch('/api/dashboard/metrics', { credentials: 'include' })
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (mounted) setApiMetrics(data); })
      .catch(() => { if (mounted) setApiMetrics(null); });
    return () => { mounted = false; };
  }, [meetings, isDemoMode]);

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const reviewMeetings = meetings.filter(m => ['A_REVISER', 'EN_VALIDATION'].includes(m.statut || ''));
  const thisMonth = meetings.filter(m => { const date = new Date(m.date); return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth(); }).length;
  const overdue = meetings.reduce((sum, m) => sum + (m.recommendations || []).filter(r => r.status !== 'done' && r.due_date && r.due_date < today).length, 0);
  const validated = meetings.filter(m => m.statut === 'VALIDE').length;
  const recent = [...meetings].sort((a, b) => (b.date || b.created_at).localeCompare(a.date || a.created_at)).slice(0, 5);
  const metrics = [
    { label: 'Séances ce mois', value: apiMetrics?.meetings_this_month ?? thisMonth, action: onNavigateToMeetings, link: 'Consulter les réunions' },
    { label: 'Comptes rendus à réviser', value: apiMetrics?.to_review ?? reviewMeetings.length, action: onNavigateToMeetings, link: 'Ouvrir les dossiers' },
    { label: 'Actions en retard', value: apiMetrics?.overdue_actions ?? overdue, action: onNavigateToActions, link: 'Consulter les actions' },
    { label: 'Comptes rendus validés', value: apiMetrics?.validated_reports ?? validated, action: onNavigateToDocuments, link: 'Consulter les documents' }
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="workspace-page-intro">
        <div><span className="eyebrow">LA CONTINUITÉ DE VOS SÉANCES</span><h1>Chaque séance a une suite.</h1><p>Retrouvez les dossiers à relire, les décisions prises et les actions à faire avancer.</p></div>
        <button type="button" className="workspace-toolbar-button workspace-primary" onClick={onStartRecord}><Radio size={16} />Nouvelle séance</button>
      </div>
      {isDemoMode && <p className="workspace-notice">Espace de démonstration · Les dossiers et les modifications présentés sont fictifs.</p>}
      <section className="workspace-focus-card" aria-labelledby="dashboard-next-step">
        <div className="workspace-focus-copy">
          <span className="eyebrow">VOTRE PROCHAIN GESTE</span>
          <h2 id="dashboard-next-step">{reviewMeetings.length ? 'La relecture fait la différence.' : meetings.length ? 'Gardez le fil des décisions.' : 'Ouvrez votre premier dossier.'}</h2>
          <p>{reviewMeetings.length ? 'Vérifiez les formulations, précisez les responsabilités, puis validez le compte rendu.' : meetings.length ? 'Consultez vos derniers dossiers ou retrouvez les actions qui attendent leur prochaine étape.' : 'Enregistrez une séance ou importez un fichier audio depuis la barre supérieure pour préparer votre compte rendu.'}</p>
          <button type="button" className="workspace-text-link" onClick={reviewMeetings.length ? () => onSelectMeeting(reviewMeetings[0].id) : meetings.length ? onNavigateToActions : onStartRecord}>{reviewMeetings.length ? 'Reprendre la relecture' : meetings.length ? 'Voir les plans d’actions' : 'Enregistrer une première séance'} <ArrowRight size={14} className="inline ml-1" /></button>
        </div>
        <div className="workspace-focus-list">
          {(reviewMeetings.length ? reviewMeetings : recent).slice(0, 2).map(meeting => <button type="button" key={meeting.id} onClick={() => onSelectMeeting(meeting.id)}><FileText size={18} aria-hidden="true" /><span>{meeting.title}<small>{dateLabel(meeting.date)} · {getMeetingStatusLabel(meeting.statut || meeting.status)}</small></span><ArrowRight size={15} aria-hidden="true" /></button>)}
          {!meetings.length && <><FileText size={30} strokeWidth={1.2} /><p className="text-sm">Un dossier rassemble la source, le compte rendu, les décisions et les actions de votre séance.</p></>}
        </div>
      </section>
      <section className="workspace-metrics" aria-label="Vue d’ensemble de l’activité">
        {metrics.map(metric => <button key={metric.label} type="button" onClick={metric.action} aria-label={`${metric.label} : ${metric.value}. ${metric.link}`}><span>{metric.label}</span><strong>{metric.value}</strong><small>{metric.link} ↗</small></button>)}
      </section>
      <section aria-labelledby="dashboard-recent">
        <div className="workspace-section-title"><h2 id="dashboard-recent">Dossiers récents</h2><button type="button" className="workspace-text-link" onClick={onNavigateToMeetings}>Toutes les réunions <ArrowRight size={13} className="inline ml-1" /></button></div>
        {recent.length ? <div className="workspace-meeting-list">{recent.map(meeting => <button type="button" className="workspace-meeting-row" key={meeting.id} onClick={() => onSelectMeeting(meeting.id)}><div className="workspace-meeting-copy"><small>{dateLabel(meeting.date)}{meeting.duration_minutes ? ` · ${meeting.duration_minutes} min` : ''}{meeting.confidential ? ' · Confidentiel' : ''}</small><h3>{meeting.title}</h3><p>{meeting.summary || 'Le contenu de ce dossier sera disponible après traitement.'}</p></div><span className="workspace-status">{getMeetingStatusLabel(meeting.statut || meeting.status)}</span><ArrowUpRight size={16} aria-hidden="true" /></button>)}</div> : <div className="workspace-empty"><h3>Vos réunions apparaîtront ici.</h3><p>Commencez par un enregistrement ou un import. Vous retrouverez ensuite chaque dossier et son état d’avancement.</p><button type="button" className="workspace-toolbar-button" onClick={onStartRecord}><Radio size={16} />Enregistrer une séance</button></div>}
      </section>
      {upcomingMeetings.length > 0 && <section aria-labelledby="dashboard-upcoming"><div className="workspace-section-title"><h2 id="dashboard-upcoming">Réunions à venir</h2><Calendar size={18} /></div><div className="workspace-upcoming">{upcomingMeetings.map(meeting => <article key={meeting.id}><small>{meeting.time_start} – {meeting.time_end}</small><h3>{meeting.title}</h3><a className="workspace-text-link" href={meeting.meeting_url} target="_blank" rel="noreferrer">Rejoindre la réunion ↗</a></article>)}</div></section>}
    </div>
  );
};
