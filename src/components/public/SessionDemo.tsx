import "../../styles/demo.css";
import React, { useEffect, useReducer, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCheck,
  ChevronDown,
  FileText,
  Folder,
  Headphones,
  History,
  ListChecks,
  LockKeyhole,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
} from "lucide-react";
import {
  createDemoSession,
  DEMO_AMENDED_TEXT,
  DEMO_OWNERS,
  demoSessionReducer,
  DemoTaskStatus,
} from "./demo-session-model";

const passages = [
  {
    time: "08:12",
    speaker: "Secrétariat",
    text: "Les directions transmettront leurs contributions cette semaine. Il reste à fixer la date de remise de la note.",
    label: "Le contexte",
  },
  {
    time: "08:24",
    speaker: "Présidence",
    text: "Retenons le 28 octobre pour remettre la note de cadrage. Le secrétariat coordonne la collecte des contributions.",
    label: "La décision",
  },
  {
    time: "09:06",
    speaker: "Direction des études",
    text: "Nous proposons une relecture des contributions avant la transmission. Elle permettra de consolider une note commune.",
    label: "La précision",
  },
];
const tour = [
  {
    title: "Revenir à la source",
    text: "Choisissez un passage à gauche. La décision retrouve son contexte, à côté du document.",
  },
  {
    title: "Apporter une précision",
    text: "Modifiez le projet, puis enregistrez votre amendement. Une nouvelle version est créée.",
  },
  {
    title: "Retenir une version",
    text: "Relisez et confirmez la validation. Le document devient la version de référence de cet exemple.",
  },
  {
    title: "Donner une suite",
    text: "Attribuez les actions, ajustez une échéance et faites évoluer leur état.",
  },
];
type View = "report" | "actions" | "history";
const statusLabels: Record<DemoTaskStatus, string> = {
  todo: "À faire",
  progress: "En cours",
  done: "Terminée",
};

export function SessionDemo() {
  const [state, dispatch] = useReducer(
    demoSessionReducer,
    undefined,
    createDemoSession,
  );
  const [view, setView] = useState<View>("report");
  const [stage, setStage] = useState(0);
  const [source, setSource] = useState(1);
  const [query, setQuery] = useState("");
  const [sourceOpen, setSourceOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState("");
  const tourCursor = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const unsaved = state.draftText !== state.savedText;
  const manual = () => setPlaying(false);
  const showStage = (index: number) => {
    manual();
    setStage(index);
    setView(index === 3 ? "actions" : "report");
    setSourceOpen(index === 0);
    if (index === 0) setSource(1);
    requestAnimationFrame(() => heading.current?.focus());
  };
  const reset = () => {
    setPlaying(false);
    dispatch({ type: "reset" });
    setStage(0);
    setView("report");
    setSource(1);
    setQuery("");
    setConfirmed(false);
    setNotice("Exemple réinitialisé.");
  };
  const startTour = () => {
    reset();
    tourCursor.current = 0;
    setPlaying(true);
    setNotice(
      "Lecture guidée. Vous pouvez la mettre en pause et reprendre la main à tout moment.",
    );
  };
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      tourCursor.current += 1;
      const next = tourCursor.current;
      if (next === 1) {
        setStage(1);
        dispatch({ type: "edit", text: DEMO_AMENDED_TEXT });
        dispatch({ type: "save" });
        setSource(2);
      }
      if (next === 2) {
        setStage(2);
        setConfirmed(true);
        dispatch({ type: "validate" });
      }
      if (next === 3) {
        setStage(3);
        setView("actions");
        dispatch({ type: "task", id: "note", update: { status: "progress" } });
      }
      if (next >= 4) {
        setPlaying(false);
        setNotice(
          "La visite est terminée. Explorez les actions ou recommencez avec vos propres modifications.",
        );
      }
    }, 4700);
    return () => window.clearInterval(id);
  }, [playing]);
  const save = () => {
    manual();
    dispatch({ type: "save" });
    if (state.draftText.trim() && unsaved) {
      setStage(2);
      setNotice("Votre amendement est enregistré dans la démonstration.");
    }
  };
  const validate = () => {
    manual();
    dispatch({ type: "validate" });
    if (!unsaved && confirmed)
      setNotice("La version de référence est validée dans cet exemple.");
  };
  const selectedPassages = passages.filter((p) =>
    `${p.speaker} ${p.text}`
      .toLocaleLowerCase("fr")
      .includes(query.toLocaleLowerCase("fr")),
  );
  return (
    <div className="product-demo">
      <div className="product-demo-toolbar">
        <span>
          <span className="demo-live-dot" />
          UN DOSSIER À EXPLORER
        </span>
        <span className="product-demo-fiction">
          Simulation locale · données fictives
        </span>
        <button
          type="button"
          onClick={reset}
          aria-label="Réinitialiser la démonstration"
        >
          <RotateCcw size={14} />
          <span>Recommencer</span>
        </button>
      </div>
      <div className="product-demo-layout">
        <aside
          className="product-demo-sidebar"
          aria-label="Parcours de démonstration"
        >
          <div className="demo-workspace-label">
            <span className="demo-workspace-initials">SG</span>
            <div>
              <strong>Secrétariat général</strong>
              <span>Espace de démonstration</span>
            </div>
          </div>
          <div className="demo-sidebar-section">
            <Folder size={14} />
            Dossiers de séance
          </div>
          <div className="demo-sidebar-file">
            <span>024</span>
            <div>
              <strong>Coordination interdirections</strong>
              <span>20 octobre · 4 participants</span>
            </div>
          </div>
          <div className="demo-tour-label">LE FIL DU TRAVAIL</div>
          <ol>
            {tour.map((item, index) => (
              <li key={item.title}>
                <button
                  type="button"
                  className={stage === index ? "current" : ""}
                  aria-current={stage === index ? "step" : undefined}
                  onClick={() => showStage(index)}
                >
                  <span>{stage > index ? <Check size={12} /> : index + 1}</span>
                  {item.title}
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="demo-tour-play"
            onClick={() => (playing ? setPlaying(false) : startTour())}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
            <span>
              {playing ? "Mettre en pause" : "Lancer la visite guidée"}
            </span>
          </button>
          <p>
            Explorez librement.
            <br />
            Aucune donnée ne quitte cet exemple.
          </p>
        </aside>
        <div className="product-demo-main">
          <div className="demo-breadcrumb">
            <span>Dossiers de séance</span>
            <span>/</span>
            <strong>024</strong>
            <span className="demo-breadcrumb-right">
              <LockKeyhole size={11} />
              Exemple privé
            </span>
          </div>
          <div className="demo-meeting-header">
            <div>
              <span>RÉUNION DE COORDINATION</span>
              <h3 ref={heading} tabIndex={-1}>
                Une note commune,
                <br className="demo-title-break" /> une échéance partagée.
              </h3>
              <p>20 octobre · Présidence, secrétariat et directions</p>
            </div>
            <span
              className={
                state.validated
                  ? "demo-report-state validated"
                  : "demo-report-state"
              }
            >
              {state.validated ? (
                <ShieldCheck size={13} />
              ) : (
                <FileText size={13} />
              )}
              <span>
                {state.validated ? "Version validée" : "À relire"}
                <small>V{state.version}</small>
              </span>
            </span>
          </div>
          <div
            className="product-demo-tabs"
            role="tablist"
            aria-label="Contenu du dossier"
            onKeyDown={(event) => {
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              event.preventDefault();
              manual();
              const tabs: View[] = ["report", "actions", "history"];
              const index = tabs.indexOf(view);
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? 2
                    : (index + (event.key === "ArrowRight" ? 1 : -1) + 3) % 3;
              setView(tabs[next]);
              document.getElementById(`demo-tab-${tabs[next]}`)?.focus();
            }}
          >
            <button
              type="button"
              role="tab"
              id="demo-tab-report"
              aria-selected={view === "report"}
              tabIndex={view === "report" ? 0 : -1}
              aria-controls="demo-panel"
              onClick={() => {
                manual();
                setView("report");
              }}
            >
              <FileText size={14} />
              Compte rendu
            </button>
            <button
              type="button"
              role="tab"
              id="demo-tab-actions"
              aria-selected={view === "actions"}
              tabIndex={view === "actions" ? 0 : -1}
              aria-controls="demo-panel"
              onClick={() => {
                manual();
                setView("actions");
                setStage(3);
              }}
            >
              <ListChecks size={14} />
              Actions<span>{state.tasks.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              id="demo-tab-history"
              aria-selected={view === "history"}
              tabIndex={view === "history" ? 0 : -1}
              aria-controls="demo-panel"
              onClick={() => {
                manual();
                setView("history");
              }}
            >
              <History size={14} />
              Historique
            </button>
          </div>
          <div
            id="demo-panel"
            role="tabpanel"
            aria-labelledby={`demo-tab-${view}`}
            className="product-demo-panel"
          >
            {view === "report" && (
              <>
                <div className="demo-source-toggle">
                  <button
                    type="button"
                    onClick={() => {
                      manual();
                      setSourceOpen((value) => !value);
                    }}
                    aria-expanded={sourceOpen}
                  >
                    <Headphones size={14} />
                    {sourceOpen
                      ? "Masquer les échanges"
                      : "Consulter les échanges"}
                    <ChevronDown size={14} />
                  </button>
                </div>
                <div className="demo-reading-grid">
                  <aside
                    className={
                      sourceOpen
                        ? "demo-source-panel source-open"
                        : "demo-source-panel"
                    }
                    aria-label="Transcription de démonstration"
                  >
                    <div className="demo-source-heading">
                      <Headphones size={15} />
                      <strong>Les échanges</strong>
                      <span>EXTRAITS</span>
                    </div>
                    <label className="demo-source-search">
                      <Search size={13} />
                      <input
                        aria-label="Rechercher dans la transcription de démonstration"
                        value={query}
                        onChange={(event) => {
                          manual();
                          setQuery(event.target.value);
                        }}
                        placeholder="Rechercher un passage"
                      />
                    </label>
                    <div className="demo-passages">
                      {selectedPassages.map((p) => (
                        <button
                          type="button"
                          key={p.time}
                          aria-pressed={passages[source].time === p.time}
                          className={
                            passages[source].time === p.time ? "selected" : ""
                          }
                          onClick={() => {
                            manual();
                            setSource(passages.indexOf(p));
                          }}
                        >
                          <span className="demo-passage-meta">
                            <time>{p.time}</time>
                            <strong>{p.speaker}</strong>
                          </span>
                          <p>{p.text}</p>
                          <span className="demo-passage-label">
                            {p.label}
                            {passages[source].time === p.time && (
                              <Check size={12} />
                            )}
                          </span>
                        </button>
                      ))}
                      {selectedPassages.length === 0 && (
                        <p className="demo-search-empty">
                          Aucun passage. Essayez « note » ou « contributions ».
                        </p>
                      )}
                    </div>
                    <p className="demo-source-footnote">
                      Extraits textuels fictifs.
                      <br />
                      Aucun audio n’est diffusé.
                    </p>
                  </aside>
                  <div className="demo-report-column">
                    <div className="demo-report-actions">
                      <span>
                        <span
                          className={
                            unsaved ? "draft-dot unsaved" : "draft-dot"
                          }
                        />
                        {unsaved
                          ? "Modification non enregistrée"
                          : state.validated
                            ? "Version de référence"
                            : "Projet enregistré"}
                        <small>V{state.version}</small>
                      </span>
                      {!state.validated && (
                        <button
                          type="button"
                          className="demo-save"
                          disabled={!unsaved}
                          onClick={save}
                        >
                          <Save size={13} />
                          Enregistrer
                        </button>
                      )}
                    </div>
                    <article className="demo-report-paper">
                      <div className="demo-report-letterhead">
                        <span>SECRÉTARIAT GÉNÉRAL</span>
                        <span>DOSSIER 024</span>
                      </div>
                      <h4>
                        Compte rendu
                        <br />
                        de coordination
                      </h4>
                      <dl className="demo-report-metadata">
                        <div>
                          <dt>Objet</dt>
                          <dd>Préparation de la note de cadrage</dd>
                        </div>
                        <div>
                          <dt>Séance</dt>
                          <dd>20 octobre · 09 h 30</dd>
                        </div>
                      </dl>
                      <h5>01. Contexte</h5>
                      <p>
                        La séance précise les modalités de contribution des
                        directions et la date de transmission d’une note
                        commune.
                      </p>
                      <div className="demo-report-decision-label">
                        <h5>02. Décision retenue</h5>
                        <button
                          type="button"
                          onClick={() => {
                            manual();
                            setSource(1);
                            setSourceOpen(true);
                          }}
                        >
                          <Headphones size={11} />
                          08:24
                          <ArrowRight size={11} />
                        </button>
                      </div>
                      <label
                        className="demo-edit-label"
                        htmlFor="demo-report-text"
                      >
                        {state.validated
                          ? "Texte retenu · lecture seule"
                          : "Amendez ce passage directement"}
                      </label>
                      <textarea
                        id="demo-report-text"
                        value={state.draftText}
                        readOnly={state.validated}
                        maxLength={1200}
                        onChange={(event) => {
                          manual();
                          dispatch({ type: "edit", text: event.target.value });
                          setConfirmed(false);
                        }}
                      />
                      <h5>03. Suites à donner</h5>
                      <div className="demo-report-next">
                        <span>Collecte, relecture et transmission</span>
                        <button
                          type="button"
                          onClick={() => {
                            manual();
                            setView("actions");
                            setStage(3);
                          }}
                        >
                          Voir les 2 actions
                          <ArrowRight size={12} />
                        </button>
                      </div>
                      <div className="demo-document-bottom">
                        <span>EXEMPLE DE DÉMONSTRATION</span>
                        <span>
                          V{state.version}
                          {state.validated ? " · VALIDÉE" : " · PROJET"}
                        </span>
                      </div>
                    </article>
                    <div className="demo-validation-controls">
                      {state.validated ? (
                        <div className="demo-validated-note">
                          <CheckCheck size={18} />
                          <div>
                            <strong>
                              Version {state.version} validée dans cet exemple.
                            </strong>
                            <span>
                              Retrouvez la suite dans les actions et
                              l’historique.
                            </span>
                          </div>
                        </div>
                      ) : (
                        <>
                          <label>
                            <input
                              type="checkbox"
                              checked={confirmed}
                              onChange={(event) => {
                                manual();
                                setConfirmed(event.target.checked);
                              }}
                            />
                            J’ai relu cette version et vérifié la décision.
                          </label>
                          <button
                            type="button"
                            className="demo-validate"
                            disabled={!confirmed || unsaved}
                            onClick={validate}
                          >
                            <ShieldCheck size={14} />
                            Valider cette version
                          </button>
                          {unsaved && (
                            <p>
                              Enregistrez votre amendement avant de valider.
                            </p>
                          )}
                        </>
                      )}
                      {state.error && (
                        <p className="demo-model-error" role="alert">
                          {state.error}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
            {view === "actions" && (
              <div className="demo-actions-workspace">
                <div className="demo-actions-heading">
                  <div>
                    <h4>Les décisions prennent une suite.</h4>
                    <p>Ajustez un responsable, une échéance ou un état.</p>
                  </div>
                  <span>
                    {
                      state.tasks.filter((task) => task.status === "done")
                        .length
                    }
                    /{state.tasks.length} terminées
                  </span>
                </div>
                <div className="demo-kanban">
                  {(["todo", "progress", "done"] as DemoTaskStatus[]).map(
                    (status) => (
                      <section key={status}>
                        <h5>
                          <i className={`task-status-dot ${status}`} />
                          {statusLabels[status]}
                          <span>
                            {
                              state.tasks.filter(
                                (task) => task.status === status,
                              ).length
                            }
                          </span>
                        </h5>
                        {state.tasks
                          .filter((task) => task.status === status)
                          .map((task) => (
                            <article key={task.id} className="demo-task">
                              <div className="demo-task-reference">
                                <span>
                                  D024 ·{" "}
                                  {task.id === "note"
                                    ? "ACTION 01"
                                    : "ACTION 02"}
                                </span>
                                <MoreHorizontal size={14} />
                              </div>
                              <h6>{task.title}</h6>
                              {task.id === "note" && (
                                <p className="demo-task-decision">
                                  {state.savedText}
                                </p>
                              )}
                              <label>
                                Responsable
                                <select
                                  aria-label={`Responsable : ${task.title}`}
                                  value={task.owner}
                                  onChange={(event) => {
                                    manual();
                                    dispatch({
                                      type: "task",
                                      id: task.id,
                                      update: { owner: event.target.value },
                                    });
                                  }}
                                >
                                  {DEMO_OWNERS.map((owner) => (
                                    <option key={owner}>{owner}</option>
                                  ))}
                                </select>
                              </label>
                              <label>
                                Échéance
                                <input
                                  type="date"
                                  aria-label={`Échéance : ${task.title}`}
                                  value={task.due}
                                  min="2026-10-20"
                                  max="2027-12-31"
                                  onChange={(event) => {
                                    manual();
                                    dispatch({
                                      type: "task",
                                      id: task.id,
                                      update: { due: event.target.value },
                                    });
                                  }}
                                />
                              </label>
                              <label>
                                État
                                <select
                                  aria-label={`État : ${task.title}`}
                                  value={task.status}
                                  onChange={(event) => {
                                    manual();
                                    dispatch({
                                      type: "task",
                                      id: task.id,
                                      update: {
                                        status: event.target
                                          .value as DemoTaskStatus,
                                      },
                                    });
                                  }}
                                >
                                  {Object.entries(statusLabels).map(
                                    ([value, label]) => (
                                      <option key={value} value={value}>
                                        {label}
                                      </option>
                                    ),
                                  )}
                                </select>
                              </label>
                              <div className="demo-task-source">
                                <FileText size={12} />
                                Compte rendu · V{state.version}
                                {state.validated && <Check size={12} />}
                              </div>
                            </article>
                          ))}
                        {!state.tasks.some(
                          (task) => task.status === status,
                        ) && (
                          <div className="demo-kanban-empty">
                            Aucune action ici pour le moment.
                          </div>
                        )}
                      </section>
                    ),
                  )}
                </div>
              </div>
            )}
            {view === "history" && (
              <div className="demo-history">
                <span>HISTORIQUE DE CETTE DÉMONSTRATION</span>
                <h4>Chaque étape garde sa trace.</h4>
                <p>
                  Ces événements reflètent vos interactions locales dans cet
                  exemple.
                </p>
                <ol>
                  {state.history.map((event, index) => (
                    <li key={index}>
                      <span>
                        {index === 0 ? (
                          <FileText size={15} />
                        ) : (
                          <Check size={15} />
                        )}
                      </span>
                      <div>
                        <strong>{event.title}</strong>
                        <p>{event.detail}</p>
                      </div>
                      <time>Étape {index + 1}</time>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
          <div className="demo-guide-note">
            <span className="demo-guide-index">0{stage + 1}</span>
            <div>
              <strong>{tour[stage].title}</strong>
              <p>{tour[stage].text}</p>
            </div>
            {stage < 3 && (
              <button
                type="button"
                aria-label="Étape suivante de la démonstration"
                onClick={() => showStage(stage + 1)}
              >
                <ArrowRight size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="demo-announcement" role="status" aria-live="polite">
        {notice ||
          "Explorez les échanges, modifiez le document et suivez les actions. Aucune sauvegarde réelle."}
      </div>
    </div>
  );
}
