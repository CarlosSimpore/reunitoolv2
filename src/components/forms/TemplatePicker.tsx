import React, { useEffect, useId, useState } from "react";

interface Template {
  id: string;
  name: string;
  version: number;
  active: boolean;
}
export function TemplatePicker({
  open,
  value,
  onChange,
}: {
  open: boolean;
  value: string;
  onChange: (id: string) => void;
}) {
  const id = useId();
  const demo = import.meta.env.VITE_DATA_MODE === "demo";
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!open || demo) return;
    let active = true;
    setLoading(true);
    setError("");
    fetch("/api/templates", { credentials: "include" })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Les modèles ne sont pas disponibles.");
        const data = await response.json();
        if (!active) return;
        const list = (data.templates || []).filter(
          (item: Template) => item.active,
        );
        setTemplates(list);
        if (value && !list.some((item: Template) => item.id === value))
          onChange("");
      })
      .catch((failure) => {
        if (active) {
          setError(failure.message);
          setTemplates([]);
          onChange("");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, retry, demo]);
  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-neutral-700 dark:text-neutral-300"
      >
        Modèle du compte rendu{" "}
        <span className="text-neutral-500">· facultatif</span>
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={loading || !templates.length || Boolean(error)}
        aria-describedby={`${id}-help`}
        className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white disabled:opacity-70"
      >
        <option value="">
          {loading ? "Chargement des modèles…" : "Compte rendu standard"}
        </option>
        {templates.map((template) => (
          <option key={template.id} value={template.id}>
            {template.name} · V{template.version}
          </option>
        ))}
      </select>
      <p id={`${id}-help`} className="text-xs text-neutral-500">
        {demo
          ? "Les modèles de votre organisation apparaîtront dans votre espace connecté."
          : error ||
            (templates.length
              ? "Choisissez une présentation enregistrée par votre organisation."
              : "Aucun modèle personnalisé. Vous pouvez en ajouter dans Paramètres → Modèles de comptes rendus.")}
      </p>
      {error && (
        <button
          type="button"
          className="workspace-text-link"
          onClick={() => setRetry((count) => count + 1)}
        >
          Réessayer
        </button>
      )}
    </div>
  );
}
