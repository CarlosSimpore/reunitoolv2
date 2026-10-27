import "../../styles/demo.css";
import React, { useReducer, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  Link2,
  LockKeyhole,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  createDemoSession,
  DEMO_AMENDED_TEXT,
  DEMO_OWNERS,
  demoSessionReducer,
  DemoTask,
  DemoTaskStatus,
} from "./demo-session-model";

const steps = ["La source", "La décision", "L’action"];
const statusLabels: Record<DemoTaskStatus, string> = {
  todo: "À faire",
  progress: "En cours",
  done: "Terminée",
};

export function SessionDemo() {
  const [state, dispatch] = useReducer(demoSessionReducer, undefined, createDemoSession);
  const [step, setStep] = useState(0);
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const unsaved = state.draftText !== state.savedText;
  const task = state.tasks[0];

  const goTo = (next: number) => {
    setStep(next);
    setNotice("");
    requestAnimationFrame(() => heading.current?.focus());
  };
  const reset = () => {
    dispatch({ type: "reset" });
    setStep(0);
    setNotice("La simulation a été réinitialisée.");
  };
  const updateTask = (id: string, update: Partial<Pick<DemoTask, "owner" | "due" | "status">>) => {
    dispatch({ type: "task", id, update });
    setNotice("Le suivi de l’action est mis à jour dans cet exemple.");
  };
  const save = () => {
    dispatch({ type: "save" });
    if (state.draftText.trim()) setNotice(`Amendement enregistré · version ${state.version + 1}. Vous pouvez maintenant la valider.`);
  };
  const validate = () => {
    dispatch({ type: "validate" });
    if (!unsaved) setNotice(`La version ${state.version} est validée dans cet exemple.`);
  };
  const taskFields = (item: DemoTask, includeStatus = false) => (
    <div className="session-task-fields">
      <label htmlFor={`session-owner-${item.id}`}>
        Responsable
        <select id={`session-owner-${item.id}`} value={item.owner} onChange={(event) => updateTask(item.id, { owner: event.target.value })}>
          {DEMO_OWNERS.map((owner) => <option key={owner}>{owner}</option>)}
        </select>
      </label>
      <label htmlFor={`session-due-${item.id}`}>
        Échéance
        <input id={`session-due-${item.id}`} type="date" value={item.due} onChange={(event) => updateTask(item.id, { due: event.target.value })} />
      </label>
      {includeStatus && <label htmlFor={`session-status-${item.id}`}>
        État
        <select id={`session-status-${item.id}`} value={item.status} onChange={(event) => updateTask(item.id, { status: event.target.value as DemoTaskStatus })}>
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>}
    </div>
  );

  return (
    <div className="product-demo session-demo">
      <div className="session-topline">
        <span><span className="session-dot" /> À VOUS DE JOUER</span>
        <span>Simulation locale · données fictives</span>
        <button type="button" onClick={reset} aria-label="Recommencer la simulation"><RotateCcw size={14} /><span>Recommencer</span></button>
      </div>

      <nav className="session-steps" aria-label="Les trois étapes de la simulation">
        {steps.map((label, index) => (
          <button key={label} type="button" onClick={() => goTo(index)} aria-current={step === index ? "step" : undefined}>
            <span className="session-step-number">{index === 1 && state.validated ? <Check size={15} /> : `0${index + 1}`}</span>
            <span>{label}</span>
            {index < 2 && <ArrowRight className="session-step-arrow" size={16} />}
          </button>
        ))}
      </nav>

      <div className="session-scene">
        <aside className="session-context">
          <div className="session-dossier-mark"><FileText size={20} strokeWidth={1.2} /><span>DOSSIER<br /><strong>024</strong></span></div>
          <div className="session-context-main">
            <span className="session-kicker">COORDINATION · 20 OCTOBRE</span>
            <p className="session-context-title">Une réunion.<br />Une suite <em>concrète.</em></p>
            {step === 0 ? (
              <p className="session-context-copy">Suivez une note de cadrage, de l’échange à l’action.</p>
            ) : (
              <div className="session-thread">
                <span><Link2 size={13} /> {step === 1 ? "LE PASSAGE D’ORIGINE" : `DÉCISION LIÉE · V${state.version}`}</span>
                <p>{step === 1 ? "« Retenons le 28 octobre pour remettre la note de cadrage. »" : state.savedText}</p>
                <button type="button" onClick={() => goTo(step === 1 ? 0 : 1)}>{step === 1 ? "Revoir la source" : "Relire la décision"}<ArrowRight size={13} /></button>
              </div>
            )}
          </div>
          <span className="session-context-foot">UN EXEMPLE À EXPLORER, À VOTRE RYTHME</span>
        </aside>

        <section className="session-sheet" aria-labelledby="session-scene-title" key={step}>
          <div className="session-sheet-meta">
            <span>{step === 0 ? "EXTRAIT DE L’ÉCHANGE" : step === 1 ? "PROJET DE COMPTE RENDU" : "SUIVI DE LA DÉCISION"}</span>
            <span>{step === 0 ? "08:24" : <>{state.validated ? <LockKeyhole size={11} /> : <FileText size={11} />} V{state.version} · {state.validated ? "Validée" : "À relire"}</>}</span>
          </div>

          {step === 0 && <>
            <div className="session-sheet-heading">
              <span className="session-chapter">01 / RETROUVER L’ÉCHANGE</span>
              <h3 id="session-scene-title" ref={heading} tabIndex={-1}>Tout part d’un échange.</h3>
            </div>
            <figure className="session-quote">
              <span className="session-quote-mark" aria-hidden="true">“</span>
              <blockquote>Retenons le <mark>28 octobre</mark> pour remettre la note de cadrage. Le <mark>secrétariat</mark> coordonne la collecte des contributions.</blockquote>
              <figcaption><span className="session-speaker-avatar">P</span><span>Présidence<small>Passage fictif · réunion de coordination</small></span></figcaption>
            </figure>
            <details className="session-details session-exchanges">
              <summary>Voir le contexte de l’échange<ChevronDown size={14} /></summary>
              <p><strong>08:12 · Secrétariat</strong>Les directions transmettront leurs contributions cette semaine. Il reste à fixer la date de remise de la note.</p>
              <p><strong>09:06 · Direction des études</strong>Nous proposons une relecture des contributions avant la transmission.</p>
            </details>
            <div className="session-sheet-bottom">
              <span className="session-bottom-hint">Un responsable, une échéance.<br /><strong>La décision peut être relue.</strong></span>
              <button type="button" className="session-primary" onClick={() => goTo(1)}>Relire la décision<ArrowRight size={16} /></button>
            </div>
          </>}

          {step === 1 && <>
            <div className="session-sheet-heading">
              <span className="session-chapter">02 / GARDER LA MAIN</span>
              <h3 id="session-scene-title" ref={heading} tabIndex={-1}>{state.validated ? "Une version fait référence." : "La décision se précise."}</h3>
              <p>{state.validated ? "La version validée est verrouillée ; ses actions restent modifiables." : "Amendez le projet préparé par l’IA, enregistrez, puis validez."}</p>
            </div>
            <div className="session-decision-editor">
              <label htmlFor="session-decision">Décision retenue <span>{state.validated ? "Validée" : unsaved ? "Non enregistré" : `Version ${state.version}`}</span></label>
              <textarea id="session-decision" value={state.draftText} readOnly={state.validated} onChange={(event) => { dispatch({ type: "edit", text: event.target.value }); setNotice(""); }} />
              {!state.validated && <button type="button" className="session-amendment" disabled={state.draftText === DEMO_AMENDED_TEXT} onClick={() => { dispatch({ type: "edit", text: DEMO_AMENDED_TEXT }); setNotice(""); }}><span>+</span> Ajouter la relecture des contributions</button>}
            </div>
            <div className="session-sheet-bottom">
              <span className="session-bottom-hint">{state.validated ? <><Check size={15} /> Validation humaine · V{state.version}</> : unsaved ? "Enregistrez avant de valider." : <>V{state.version} enregistrée · prête à valider</>}</span>
              {state.validated ? <button type="button" className="session-primary" onClick={() => goTo(2)}>Passer à l’action<ArrowRight size={16} /></button> : unsaved ? <button type="button" className="session-primary" onClick={save}>Enregistrer l’amendement<Save size={15} /></button> : <button type="button" className="session-primary" onClick={validate}>Valider cette version<Check size={16} /></button>}
            </div>
          </>}

          {step === 2 && <>
            <div className="session-sheet-heading">
              <span className="session-chapter">03 / DONNER SUITE</span>
              <h3 id="session-scene-title" ref={heading} tabIndex={-1}>Une décision, un responsable.</h3>
              <p>Attribuez l’action, ajustez la date et faites avancer son état.</p>
            </div>
            <div className="session-action-card">
              <div className="session-action-meta"><span>ACTION 01</span><span className={`session-task-status ${task.status}`}><span />{statusLabels[task.status]}</span></div>
              <h4>{task.title}</h4>
              {taskFields(task)}
            </div>
            <details className="session-details session-extra-task">
              <summary>La seconde action<ChevronDown size={14} /></summary>
              <h4>{state.tasks[1].title}</h4>
              {taskFields(state.tasks[1], true)}
            </details>
            <div className="session-sheet-bottom">
              <span className="session-bottom-hint"><Link2 size={14} /> Liée à la décision · V{state.version}{!state.validated && " (projet)"}</span>
              <button type="button" className="session-primary" onClick={() => updateTask(task.id, { status: task.status === "todo" ? "progress" : task.status === "progress" ? "done" : "todo" })}>{task.status === "todo" ? "Démarrer l’action" : task.status === "progress" ? "Marquer comme terminée" : "Rouvrir l’action"}{task.status === "progress" ? <Check size={16} /> : <ArrowRight size={16} />}</button>
            </div>
          </>}
          {state.error && <p className="session-error" role="alert">{state.error}</p>}
          <p className="session-announcement" role="status" aria-live="polite">{notice}</p>
        </section>
      </div>
      <div className="session-footnote">
        <span><ArrowDown size={12} /> Vos changements restent dans cette page.</span>
        <details className="session-details session-history">
          <summary>Versions et suivi<ChevronDown size={13} /></summary>
          <ol>{state.history.map((entry, index) => <li key={`${index}-${entry.title}`}><Check size={13} /><span><strong>{entry.title}</strong><small>{entry.detail}</small></span></li>)}</ol>
        </details>
      </div>
    </div>
  );
}
