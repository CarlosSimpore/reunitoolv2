import React from "react";

export function Brand({ onClick, size = "default", markVariant = "light", showPoint = false }: { onClick?: () => void; size?: "default" | "compact"; markVariant?: "light" | "solid"; showPoint?: boolean }) {
  const className = `public-brand${size === "compact" ? " brand-compact" : ""}`;
  const markClassName = `brand-mark${markVariant === "solid" ? " brand-mark-solid" : ""}`;
  const content = (
    <>
      <span className={markClassName} aria-hidden="true">
        <svg viewBox="0 0 44 44" fill="none" role="presentation">
          <rect x="2" y="2" width="40" height="40" rx="11" fill="var(--pub-surface)" stroke="var(--pub-line)" strokeWidth="1.4" />
          <path
            d="M14 32V11h9a7 7 0 0 1 0 14h-8m8 0 8 7"
            stroke="var(--pub-ink)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {(markVariant === "solid" || showPoint) && (
            <circle cx="31" cy="10.5" r="2.5" fill="var(--pub-inverse-accent)" />
          )}
        </svg>
      </span>
      <span className="brand-name">
        REUNI<span>tool</span>
      </span>
    </>
  );
  return onClick ? (
    <button
      type="button"
      className={className}
      onClick={onClick}
      aria-label="REUNItool, accueil"
    >
      {content}
    </button>
  ) : (
    <span className={className}>{content}</span>
  );
}
