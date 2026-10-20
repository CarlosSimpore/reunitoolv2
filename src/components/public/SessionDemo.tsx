import React, { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCheck,
  ChevronLeft,
  FileText,
  Headphones,
  ListChecks,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

const steps = [
  {
    title: "Retrouver l’échange",
    short: "Les échanges",
    icon: Headphones,
    description: "Un passage précis. Le contexte de la décision.",
  },
  {
    title: "Relire le compte rendu",
    short: "Le compte rendu",
    icon: FileText,
    description: "Un projet à corriger, avec votre connaissance de la séance.",
  },
  {
    title: "Valider la version",
    short: "La validation",
    icon: ShieldCheck,
    description: "La version retenue reste une décision humaine.",
  },
  {
    title: "Suivre les engagements",
    short: "Les actions",
    icon: ListChecks,
    description:
      "Une décision devient une action, avec un responsable et une échéance.",
  },
];
const initialDecision =
  "Le secrétariat transmettra la note de cadrage aux directions avant le 28 octobre, après collecte de leurs contributions.";

export function SessionDemo() {
  const [step, setStep] = useState(0);
  const [decision, setDecision] = useState(initialDecision);
  const [validated, setValidated] = useState(false);
  const [done, setDone] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const selectStep = (next: number) => {
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  };
  const reset = () => {
    setDecision(initialDecision);
    setValidated(false);
    setDone(false);
    selectStep(0);
  };

  return (
    <div className="session-demo">
      <div className="demo-chrome">
        <span>
          <span className="demo-live-dot" />
          Espace de démonstration
        </span>
        <span className="demo-fiction">
          Données fictives · aucune donnée envoyée
        </span>
      </div>
      <div className="demo-workspace">
        <aside className="demo-rail" aria-label="Étapes de la démonstration">
          <div className="demo-folder">
            <span className="eyebrow">DOSSIER 024</span>
            <strong>Réunion de coordination</strong>
            <span>20 octobre · Secrétariat général</span>
          </div>
          <ol>
            {steps.map((item, index) => (
              <li key={item.short}>
                <button
                  type="button"
                  className={step === index ? "demo-step active" : "demo-step"}
                  aria-current={step === index ? "step" : undefined}
                  onClick={() => selectStep(index)}
                >
                  <span className="demo-step-number">{index + 1}</span>
                  <span>{item.short}</span>
                  {index < step && <Check size={14} aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ol>
          <button type="button" className="demo-reset" onClick={reset}>
            <RotateCcw size={14} />
            Recommencer
          </button>
        </aside>
        <div className="demo-main">
          <div className="demo-content-heading">
            <div>
              <span className="eyebrow">ÉTAPE 0{step + 1} / 04</span>
              <h3 ref={heading} tabIndex={-1}>
                {steps[step].title}
              </h3>
              <p>{steps[step].description}</p>
            </div>
            <span className="demo-file-icon" aria-hidden="true">
              {React.createElement(steps[step].icon, {
                size: 24,
                strokeWidth: 1.5,
              })}
            </span>
          </div>
          <div className="demo-stage" key={step}>
            {step === 0 && (
              <>
                <div className="transcript-title">
                  <span>Extrait de transcription</span>
                  <span>08:12 – 09:06</span>
                </div>
                <div className="transcript-line">
                  <span className="transcript-time">08:12</span>
                  <div>
                    <strong>Secrétariat</strong>
                    <p>
                      Les directions pourront transmettre leurs contributions
                      cette semaine. Il reste à fixer la date de remise de la
                      note.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="transcript-line selected"
                  onClick={() => selectStep(1)}
                  aria-label="Explorer la décision issue du passage de 08:24"
                >
                  <span className="transcript-time">08:24</span>
                  <div>
                    <strong>
                      Présidence <span>Passage retenu</span>
                    </strong>
                    <p>
                      Retenons le 28 octobre pour remettre la note de cadrage.
                      Le secrétariat coordonne la collecte des contributions.
                    </p>
                  </div>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <div className="demo-insight">
                  <span className="insight-line" />
                  La décision reste lisible dans le contexte des échanges.
                </div>
              </>
            )}
            {step === 1 && (
              <div className="demo-document">
                <div className="document-masthead">
                  <span>SECRÉTARIAT GÉNÉRAL</span>
                  <span>PROJET · V1</span>
                </div>
                <h4>Compte rendu de séance</h4>
                <p className="document-subtitle">
                  Réunion de coordination · 20 octobre
                </p>
                <div className="document-rule" />
                <h5>01. Décision retenue</h5>
                <label htmlFor="demo-decision">
                  Vous pouvez modifier cet extrait
                </label>
                <textarea
                  id="demo-decision"
                  value={decision}
                  maxLength={1200}
                  onChange={(event) => {
                    setDecision(event.target.value);
                    setValidated(false);
                    setDone(false);
                  }}
                />
                <div className="document-source">
                  <Headphones size={14} />
                  Source : passage de 08:24{" "}
                  <button type="button" onClick={() => selectStep(0)}>
                    Revoir l’échange
                  </button>
                </div>
              </div>
            )}
            {step === 2 && (
              <div className="validation-preview">
                <div
                  className={
                    validated ? "validation-seal confirmed" : "validation-seal"
                  }
                  aria-hidden="true"
                >
                  {validated ? (
                    <CheckCheck size={28} />
                  ) : (
                    <FileText size={28} />
                  )}
                </div>
                <span
                  className={
                    validated ? "status-label status-green" : "status-label"
                  }
                >
                  {validated
                    ? "Version validée dans la démonstration"
                    : "Version à valider"}
                </span>
                <h4>
                  {validated
                    ? "La version de référence est fixée."
                    : "La dernière relecture vous appartient."}
                </h4>
                <blockquote>
                  {decision ||
                    "Ajoutez une décision dans le compte rendu avant de valider."}
                </blockquote>
                {!validated ? (
                  <button
                    type="button"
                    className="public-button primary"
                    disabled={!decision.trim()}
                    onClick={() => setValidated(true)}
                  >
                    <Check size={17} />
                    Valider cet exemple
                  </button>
                ) : (
                  <p className="validation-note" role="status">
                    Vous pouvez maintenant retrouver l’action correspondante.
                  </p>
                )}
              </div>
            )}
            {step === 3 && (
              <div className="action-preview">
                <div className="action-preview-top">
                  <span className="eyebrow">ACTION ISSUE DE LA SÉANCE</span>
                  <span
                    className={
                      done ? "status-label status-green" : "status-label"
                    }
                  >
                    {done ? "Terminée" : "À faire"}
                  </span>
                </div>
                <h4>Transmettre la note de cadrage</h4>
                <p>{decision}</p>
                <dl>
                  <div>
                    <dt>Responsable</dt>
                    <dd>
                      <span className="person-initials">SG</span>Secrétariat
                      général
                    </dd>
                  </div>
                  <div>
                    <dt>Échéance</dt>
                    <dd>28 octobre</dd>
                  </div>
                  <div>
                    <dt>Compte rendu</dt>
                    <dd>
                      {validated ? (
                        <>
                          <Check size={14} />
                          Version validée
                        </>
                      ) : (
                        "Projet à valider"
                      )}
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  className={done ? "demo-complete checked" : "demo-complete"}
                  aria-pressed={done}
                  onClick={() => setDone((value) => !value)}
                >
                  <span aria-hidden="true">{done && <Check size={16} />}</span>
                  {done
                    ? "Action terminée. Rouvrir l’action"
                    : "Marquer cette action comme terminée"}
                </button>
                <p className="demo-small-note" role="status">
                  {done
                    ? "Le suivi a été mis à jour dans cet exemple."
                    : "Essayez : le statut change ici, sans créer de tâche réelle."}
                </p>
              </div>
            )}
          </div>
          <div className="demo-navigation">
            <span>Un même fil, de l’échange au suivi.</span>
            <div>
              {step > 0 && (
                <button
                  type="button"
                  className="demo-back"
                  onClick={() => selectStep(step - 1)}
                  aria-label="Étape précédente"
                >
                  <ChevronLeft size={19} />
                </button>
              )}
              {step < 3 ? (
                <button
                  type="button"
                  className="demo-next"
                  onClick={() => selectStep(step + 1)}
                >
                  {
                    [
                      "Voir le compte rendu",
                      "Passer à la validation",
                      "Voir l’action",
                    ][step]
                  }
                  <ArrowRight size={16} />
                </button>
              ) : (
                <button type="button" className="demo-next" onClick={reset}>
                  Rejouer le parcours
                  <RotateCcw size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
