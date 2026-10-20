import React from "react";

export function Brand({ onClick }: { onClick?: () => void }) {
  const content = (
    <>
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="brand-name">
        REUNI<span>tool</span>
        <span className="brand-period">.</span>
      </span>
    </>
  );
  return onClick ? (
    <button
      type="button"
      className="public-brand"
      onClick={onClick}
      aria-label="REUNItool, accueil"
    >
      {content}
    </button>
  ) : (
    <span className="public-brand">{content}</span>
  );
}
