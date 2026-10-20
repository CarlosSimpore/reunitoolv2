import React from "react";
import { ArrowLeft, Check } from "lucide-react";
import { Brand } from "./Brand";
import "../../styles/public.css";

export function AuthLayout({
  children,
  onHome,
  kind,
}: {
  children: React.ReactNode;
  onHome: () => void;
  kind: "login" | "register";
}) {
  return (
    <div className="public-site auth-page">
      <a
        className="public-skip"
        href="#auth-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("auth-content")?.focus();
        }}
      >
        Aller au formulaire
      </a>
      <aside className="auth-story">
        <Brand onClick={onHome} />
        <div className="auth-story-content">
          <span className="eyebrow">LA CONTINUITÉ DU TRAVAIL DE SÉANCE</span>
          <h2>
            Les échanges passent.
            <br />
            <em>Le travail reste.</em>
          </h2>
          <p>
            Un compte rendu que l’on relit.
            <br />
            Des décisions que l’on retrouve.
            <br />
            Des actions que l’on suit.
          </p>
          <div className="auth-paper-note">
            <span>LE FIL D’UNE SÉANCE</span>
            <div>
              <i>01</i>Les échanges
              <Check size={15} />
            </div>
            <div>
              <i>02</i>Le compte rendu
              <Check size={15} />
            </div>
            <div>
              <i>03</i>Les actions
              <Check size={15} />
            </div>
          </div>
        </div>
        <span className="auth-story-footer">
          REUNItool · Pour les cabinets & institutions
        </span>
      </aside>
      <div className="auth-form-side">
        <header className="auth-topbar">
          <button type="button" onClick={onHome} className="auth-back">
            <ArrowLeft size={17} />
            Retour au site
          </button>
          <span className="auth-mobile-brand">
            <Brand onClick={onHome} />
          </span>
          <span className="auth-topbar-caption">
            {kind === "login"
              ? "Votre espace de travail"
              : "Un espace pour votre organisation"}
          </span>
        </header>
        <main id="auth-content" className="auth-form-main" tabIndex={-1}>
          {children}
        </main>
        <footer className="auth-form-footer">
          REUNItool · La mémoire des séances, le suivi des décisions.
        </footer>
      </div>
    </div>
  );
}

interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  endAction?: React.ReactNode;
}

export function FormField({
  id,
  label,
  error,
  hint,
  endAction,
  className,
  ...props
}: FormFieldProps) {
  const description =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") ||
    undefined;
  return (
    <div className={`auth-field ${className || ""}`}>
      <label htmlFor={id}>
        {label}
        {!props.required && <span className="field-optional">Facultatif</span>}
      </label>
      <div className="auth-input-wrap">
        <input
          {...props}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={description}
          className={endAction ? "has-end-action" : undefined}
        />
        {endAction}
      </div>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
