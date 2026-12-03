import React, { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  Menu,
  Play,
  X,
} from "lucide-react";
import { Brand } from "../public/Brand";
import "../../styles/public.css";

interface LandingPageViewProps {
  onNavigateToLogin: () => void;
  onNavigateToRegister: () => void;
}

const questions = [
  [
    "Peut-on utiliser REUNItool en présentiel ?",
    "Oui. L’enregistreur web permet de capter une séance depuis le navigateur et d’y joindre des notes ou des photos. L’extension Chrome est prévue pour la capture des réunions à distance.",
  ],
  [
    "Le compte rendu est-il validé automatiquement ?",
    "Non. La transcription et le projet de compte rendu sont préparés avec l’aide de l’IA. Vous les relisez, les corrigez et décidez de la version à valider.",
  ],
  [
    "Qui peut accéder aux réunions ?",
    "L’accès dépend de l’organisation, des rôles et du niveau de confidentialité de la séance. Les modalités doivent être définies avec l’administrateur lors du déploiement.",
  ],
  [
    "Où sont traitées et conservées les données ?",
    "L’hébergement, le stockage et les services de traitement dépendent du déploiement retenu. Leur localisation, la conservation et les prestataires doivent être précisés avant toute utilisation de données sensibles.",
  ],
];

export const LandingPageView: React.FC<LandingPageViewProps> = ({
  onNavigateToLogin,
  onNavigateToRegister,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [heroView, setHeroView] = useState<"decision" | "source">("decision");
  return (
    <div className="public-site landing-page">
      <a className="public-skip" href="#contenu">
        Aller au contenu
      </a>
      <header className="public-header">
        <div className="public-container public-header-inner">
          <Brand markVariant="solid" />
          <nav
            className="public-desktop-nav"
            aria-label="Navigation principale"
          >
            <a href="#demonstration">Le fonctionnement</a>
            <a href="#compte-rendu">Le compte rendu</a>
            <a href="#confiance">Données & accès</a>
          </nav>
          <div className="public-header-actions">
            <button
              type="button"
              className="public-text-button"
              onClick={onNavigateToLogin}
            >
              Connexion
            </button>
            <button
              type="button"
              className="public-button primary header-create"
              onClick={onNavigateToRegister}
            >
              Créer un espace
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="public-menu-toggle"
              aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen((value) => !value)}
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav
            id="mobile-navigation"
            className="public-mobile-nav"
            aria-label="Navigation mobile"
          >
            <a href="#demonstration" onClick={() => setMenuOpen(false)}>
              Le fonctionnement
              <ArrowRight size={16} />
            </a>
            <a href="#compte-rendu" onClick={() => setMenuOpen(false)}>
              Le compte rendu
              <ArrowRight size={16} />
            </a>
            <a href="#confiance" onClick={() => setMenuOpen(false)}>
              Données & accès
              <ArrowRight size={16} />
            </a>
            <button type="button" onClick={onNavigateToRegister}>
              Créer un espace
              <ArrowRight size={16} />
            </button>
          </nav>
        )}
      </header>
      <main id="contenu">
        <section
          className="public-hero public-container"
          aria-labelledby="hero-title"
        >
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <span />
              POUR LES CABINETS & INSTITUTIONS
            </div>
            <h1 id="hero-title">
              La séance s’achève.
              <br />
              <em>
                Les décisions
                <br className="hero-line-break" /> restent.
              </em>
            </h1>
            <p>
              Enregistrez vos séances, relisez vos comptes rendus et suivez
              les décisions et les actions dans un même espace.
            </p>
            <div className="hero-actions">
              <a href="#demonstration" className="public-button primary">
                <Play size={15} fill="currentColor" />
                Découvrir le fonctionnement
              </a>
              <button
                type="button"
                className="hero-secondary"
                onClick={onNavigateToRegister}
              >
                Créer votre espace
                <ArrowRight size={17} />
              </button>
            </div>
            <div className="hero-assurance">
              <span>
                <Check size={14} />
                Relecture humaine
              </span>
              <span>
                <Check size={14} />
                Décisions et actions reliées
              </span>
            </div>
          </div>
          <div
            className="hero-art"
            aria-label="Aperçu d’un dossier : un extrait de compte rendu devient une action suivie"
          >
            <div className="hero-art-grid" aria-hidden="true" />
            <div className="hero-dossier-label">
              <span>DE LA SÉANCE AU SUIVI</span>
              <span>N° 024</span>
            </div>
            <div className="hero-paper">
              <div className="paper-topline">
                <span>REUNItool / DOCUMENT DE TRAVAIL</span>
                <FileText size={17} strokeWidth={1.4} />
              </div>
              <div className="hero-dossier-switch" role="group" aria-label="Aperçu du dossier">
                <button
                  type="button"
                  aria-pressed={heroView === "decision"}
                  onClick={() => setHeroView("decision")}
                >
                  La décision
                </button>
                <button
                  type="button"
                  aria-pressed={heroView === "source"}
                  onClick={() => setHeroView("source")}
                >
                  L’échange source
                </button>
              </div>
              <div className="paper-kicker">RÉUNION DE COORDINATION</div>
              <h2>
                Ce qui a été dit.
                <br />
                Ce qui sera fait.
              </h2>
              <div className="paper-meta">
                <span>20 OCTOBRE</span>
                <span>SECRÉTARIAT GÉNÉRAL</span>
              </div>
              <div className="paper-rule" />
              <div className="hero-paper-excerpt" aria-live="polite">
                <span className="paper-section">
                  {heroView === "decision"
                    ? "01 / DÉCISION RETENUE"
                    : "08:24 / PRÉSIDENCE"}
                </span>
                {heroView === "decision" ? (
                  <p>
                    Transmettre la note de cadrage aux directions avant le{" "}
                    <mark>28 octobre.</mark>
                  </p>
                ) : (
                  <blockquote>
                    « Retenons le 28 octobre pour remettre la note. Le
                    secrétariat coordonne les contributions. »
                  </blockquote>
                )}
                <div className="paper-source-reference">
                  <span>
                    {heroView === "decision"
                      ? "Reliée à l’échange de 08:24"
                      : "Passage de la transcription"}
                  </span>
                  <span>024 / 01</span>
                </div>
              </div>
              <div className="paper-signoff">
                <span className="paper-check">
                  <Check size={14} />
                </span>
                <span>Relu. Amendé. Validé par vous.</span>
              </div>
              <div className="paper-page">
                COMPTE RENDU DE SÉANCE<span>01</span>
              </div>
            </div>
            <a
              href="#demonstration"
              className="hero-action-slip"
              aria-label="Explorer le suivi de la note de cadrage"
            >
              <span className="slip-line" />
              <div>
                <span className="slip-label">UNE DÉCISION, UNE SUITE</span>
                <strong>Transmettre la note de cadrage</strong>
                <span className="slip-bottom">
                  <span className="slip-avatar">SG</span>Secrétariat général
                  <span className="slip-date">28 oct.</span>
                </span>
              </div>
              <ArrowRight size={18} />
            </a>
            <div className="hero-art-caption">
              <span className="caption-dot" />
              De la séance au suivi
              <a href="#demonstration" aria-label="Découvrir le fonctionnement">
                <ArrowDown size={16} />
              </a>
            </div>
          </div>
        </section>
        <div className="public-context-strip">
          <div className="public-container">
            <span>
              La mémoire de vos séances.
              <br />
              <strong>La continuité de vos décisions.</strong>
            </span>
            <div>
              <span>Cabinets ministériels</span>
              <i />
              <span>Secrétariats généraux</span>
              <i />
              <span>Directions & comités</span>
            </div>
          </div>
        </div>
        <section className="public-people-section" aria-labelledby="people-title">
          <div className="public-container public-people-grid">
            <figure className="public-people-figure">
              <div className="public-people-image">
                <img
                  src="/images/scene-seance-illustration.webp"
                  width="1672"
                  height="941"
                  loading="lazy"
                  alt="Illustration d’une séance de travail avec des personnes en tenues traditionnelles burkinabè."
                />
              </div>
              <figcaption>La séance, point de départ du travail collectif.</figcaption>
            </figure>
            <div className="public-people-copy">
              <span className="eyebrow">LE TRAVAIL DE SÉANCE</span>
              <h2 id="people-title">
                Se réunir pour décider.
                <br />
                <em>Garder le fil pour agir.</em>
              </h2>
              <p>
                Autour de la table, les échanges font avancer les dossiers.
                Après la séance, REUNItool aide les équipes à retrouver ce qui
                a été décidé et à donner une suite aux actions.
              </p>
              <a href="#demonstration" className="public-story-link">
                Découvrir le parcours <ArrowRight size={16} />
              </a>
            </div>
          </div>
        </section>
        <section
          id="demonstration"
          className="public-section public-container demo-section"
          aria-labelledby="demo-title"
        >
          <div className="public-journey-grid">
            <div className="public-journey-intro">
              <span className="eyebrow">01 / LE PARCOURS DE SÉANCE</span>
              <h2 id="demo-title">
                De l’échange
                <br />
                <em>à l’action.</em>
              </h2>
              <p>
                Un même dossier accompagne la séance, sa relecture et le suivi
                des décisions.
              </p>
            </div>
            <ol className="public-journey-steps">
              <li><span>01</span><div><h3>Enregistrer la séance</h3><p>Enregistrez une réunion ou importez un fichier audio dans votre espace.</p></div></li>
              <li><span>02</span><div><h3>Relire le compte rendu</h3><p>Retrouvez les échanges, corrigez le projet et validez la version retenue.</p></div></li>
              <li><span>03</span><div><h3>Suivre les actions</h3><p>Retrouvez les décisions, leurs responsables et les échéances associées.</p></div></li>
            </ol>
          </div>
        </section>
        <section className="public-product-section" aria-labelledby="product-title">
          <div className="public-container">
            <div className="public-product-heading">
              <div>
                <span className="eyebrow">DANS VOTRE ESPACE DE TRAVAIL</span>
                <h2 id="product-title">
                  Un dossier de séance.
                  <br />
                  <em>Tout ce qui compte, au même endroit.</em>
                </h2>
              </div>
              <p>
                Retrouvez le compte rendu, les échanges, les décisions et les
                actions associés à une même réunion.
              </p>
            </div>
            <figure className="public-product-figure">
              <div className="public-product-frame" role="region" tabIndex={0} aria-label="Capture de l’application ; défilement horizontal si nécessaire">
                <img
                  src="/images/apercu-espace-travail.webp"
                  width="1100"
                  height="490"
                  loading="lazy"
                  alt="Aperçu d’un dossier de séance avec son ordre du jour, sa décision et son action à suivre."
                />
              </div>
              <figcaption>
                <span>Votre dossier de séance <span className="public-product-scroll-hint">· Faites défiler la capture</span></span>
              </figcaption>
            </figure>
          </div>
        </section>
        <section id="compte-rendu" className="public-document-section">
          <div className="public-container document-section-grid">
            <div className="document-section-copy">
              <span className="eyebrow">02 / LE TRAVAIL DE SÉANCE</span>
              <h2>
                Un document de travail.
                <br />
                <em>Une version de référence.</em>
              </h2>
              <p>
                L’assistance IA prépare le projet. Votre institution garde la
                main sur ce qui sera retenu.
              </p>
              <ol className="editorial-list">
                <li>
                  <span>01</span>
                  <div>
                    <h3>Retrouvez le contexte.</h3>
                    <p>
                      Une transcription horodatée pour revenir au passage qui
                      compte.
                    </p>
                  </div>
                </li>
                <li>
                  <span>02</span>
                  <div>
                    <h3>Apportez votre précision.</h3>
                    <p>
                      Corrigez le compte rendu avant de retenir sa version
                      finale.
                    </p>
                  </div>
                </li>
                <li>
                  <span>03</span>
                  <div>
                    <h3>Donnez une suite.</h3>
                    <p>
                      Des actions, des responsables et des échéances pour
                      prolonger la séance.
                    </p>
                  </div>
                </li>
              </ol>
            </div>
            <div className="document-stack">
              <div className="document-stack-back" aria-hidden="true" />
              <article className="example-document">
                <div className="example-doc-header">
                  <span>COMPTE RENDU DE SÉANCE</span>
                  <span>01 — 01</span>
                </div>
                <span className="example-doc-org">Secrétariat général</span>
                <h3>
                  Compte rendu
                  <br />
                  de coordination
                </h3>
                <dl className="example-doc-meta">
                  <div>
                    <dt>Date</dt>
                    <dd>20 octobre</dd>
                  </div>
                  <div>
                    <dt>Objet</dt>
                    <dd>Préparation de la note de cadrage</dd>
                  </div>
                </dl>
                <h4>Décision retenue</h4>
                <p>
                  La note de cadrage sera transmise aux directions avant le 28
                  octobre, après consolidation de leurs contributions.
                </p>
                <h4>Suite à donner</h4>
                <div className="example-doc-task">
                  <span>Collecte et transmission</span>
                  <strong>Secrétariat général</strong>
                  <span>Échéance : 28 octobre</span>
                </div>
                <div className="example-doc-footer">
                  <span>Réunion de coordination</span>
                  <FileText size={15} />
                </div>
              </article>
            </div>
          </div>
        </section>
        <section
          id="confiance"
          className="public-section public-container trust-section"
        >
          <div className="section-heading">
            <div>
              <span className="eyebrow">03 / UN CADRE À DÉFINIR ENSEMBLE</span>
              <h2>
                Vos séances ont un contexte.
                <br />
                <em>Vos accès aussi.</em>
              </h2>
            </div>
            <p>
              Les règles de travail et les conditions de déploiement méritent
              des réponses précises.
            </p>
          </div>
          <div className="trust-editorial">
            <div className="trust-principle">
              <span>LA RESPONSABILITÉ RESTE HUMAINE</span>
              <p>
                L’outil prépare.
                <br />
                Vous relisez.
                <br />
                <em>Vous validez.</em>
              </p>
            </div>
            <div className="public-faq">
              {questions.map(([question, answer]) => (
                <details key={question}>
                  <summary>
                    {question}
                    <ChevronDown size={19} aria-hidden="true" />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="public-closing">
          <div className="public-container">
            <span className="eyebrow">
              DE LA PREMIÈRE SÉANCE AUX PROCHAINES DÉCISIONS
            </span>
            <h2>
              Le travail continue.
              <br />
              <em>Gardez le fil.</em>
            </h2>
            <button
              type="button"
              className="public-button light"
              onClick={onNavigateToRegister}
            >
              Créer l’espace de votre organisation
              <ArrowRight size={18} />
            </button>
            <p>
              Votre organisation est déjà équipée ?{" "}
              <button type="button" onClick={onNavigateToLogin}>
                Accéder à votre espace
              </button>
            </p>
          </div>
        </section>
      </main>
      <footer className="public-footer public-container">
        <Brand markVariant="solid" />
        <p>La mémoire des séances. Le suivi des décisions.</p>
        <span>© {new Date().getFullYear()} REUNItool</span>
      </footer>
    </div>
  );
};
