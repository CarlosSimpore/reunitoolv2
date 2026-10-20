import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  LoaderCircle,
} from "lucide-react";
import { AuthLayout, FormField } from "../public/AuthLayout";

interface RegisterViewProps {
  onRegisterSuccess: (user: any) => void;
  onNavigateToLogin: () => void;
  onNavigateToHome: () => void;
}
const emptyValues = {
  org_nom: "",
  org_sigle: "",
  org_secteur: "",
  structure_nom: "",
  structure_sigle: "",
  prenom: "",
  nom: "",
  email: "",
  password: "",
  confirmPassword: "",
};
type Values = typeof emptyValues;

export const RegisterView: React.FC<RegisterViewProps> = ({
  onRegisterSuccess,
  onNavigateToLogin,
  onNavigateToHome,
}) => {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>(emptyValues);
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>(
    {},
  );
  const [showPassword, setShowPassword] = useState(false);
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const change =
    (key: keyof Values) => (event: React.ChangeEvent<HTMLInputElement>) => {
      setValues((previous) => ({ ...previous, [key]: event.target.value }));
      setErrors((previous) => ({ ...previous, [key]: undefined }));
    };
  const moveTo = (next: number) => {
    setStep(next);
    setErrors({});
    setError(null);
    requestAnimationFrame(() => headingRef.current?.focus());
  };
  const validate = () => {
    const next: Partial<Record<keyof Values, string>> = {};
    if (step === 0) {
      if (!values.org_nom.trim())
        next.org_nom = "Indiquez le nom de votre organisation.";
      if (!values.org_sigle.trim()) next.org_sigle = "Indiquez son sigle.";
    } else {
      if (!values.prenom.trim()) next.prenom = "Indiquez votre prénom.";
      if (!values.nom.trim()) next.nom = "Indiquez votre nom.";
      const emailInput = document.getElementById(
        "register-email",
      ) as HTMLInputElement | null;
      if (!values.email.trim() || !emailInput?.validity.valid)
        next.email = "Indiquez une adresse email valide.";
      if (values.password.length < 12)
        next.password = "Utilisez au moins 12 caractères.";
      if (values.confirmPassword !== values.password || !values.confirmPassword)
        next.confirmPassword =
          "Les deux mots de passe doivent être identiques.";
    }
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first)
      requestAnimationFrame(() =>
        document.getElementById(`register-${first}`)?.focus(),
      );
    return Object.keys(next).length === 0;
  };
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || !validate()) return;
    if (step === 0) {
      moveTo(1);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/register-org", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          org_nom: values.org_nom.trim(),
          org_sigle: values.org_sigle.trim(),
          org_secteur: values.org_secteur.trim() || undefined,
          structure_nom: values.structure_nom.trim() || undefined,
          structure_sigle: values.structure_sigle.trim() || undefined,
          nom: values.nom.trim(),
          prenom: values.prenom.trim(),
          email: values.email.trim(),
          password: values.password,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(
          data?.error ||
            "La création de l’espace est momentanément impossible. Réessayez.",
        );
      if (!data?.user)
        throw new Error("La création n’a pas pu être confirmée. Réessayez.");
      onRegisterSuccess(data.user);
    } catch (failure) {
      setError(
        failure instanceof TypeError
          ? "Connexion au service impossible. Vos informations sont conservées sur cette page ; réessayez."
          : failure instanceof Error
            ? failure.message
            : "La création a échoué. Réessayez.",
      );
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
    }
  };
  return (
    <AuthLayout onHome={onNavigateToHome} kind="register">
      <div className="auth-form-content register-content">
        <div
          className="registration-progress"
          aria-label={`Étape ${step + 1} sur 2`}
        >
          <span className={step === 0 ? "current" : "completed"}>
            {step > 0 ? <Check size={13} /> : "1"}
            <span>Organisation</span>
          </span>
          <i />
          <span className={step === 1 ? "current" : ""}>
            2<span>Votre compte</span>
          </span>
        </div>
        <h1 tabIndex={-1} ref={headingRef}>
          {step === 0 ? (
            <>
              Un espace pour
              <br />
              <em>votre organisation.</em>
            </>
          ) : (
            <>
              Le premier compte.
              <br />
              <em>Le vôtre.</em>
            </>
          )}
        </h1>
        <p className="auth-intro">
          {step === 0
            ? "Vous créez l’espace de votre institution. À l’étape suivante, vous configurerez son premier compte administrateur."
            : "Vous serez l’administrateur de cet espace. Utilisez votre adresse professionnelle."}
        </p>
        {step === 1 && (
          <div className="registration-org-summary">
            <span>
              <strong>{values.org_sigle}</strong>
              {values.org_nom}
            </span>
            <button type="button" onClick={() => moveTo(0)} disabled={loading}>
              Modifier
            </button>
          </div>
        )}
        {error && (
          <div className="auth-error" role="alert" tabIndex={-1} ref={errorRef}>
            {error}
          </div>
        )}
        <form noValidate onSubmit={handleSubmit} aria-busy={loading}>
          {step === 0 ? (
            <>
              <FormField
                id="register-org_nom"
                label="Nom officiel de l’organisation"
                name="organization"
                autoComplete="organization"
                required
                value={values.org_nom}
                onChange={change("org_nom")}
                error={errors.org_nom}
                placeholder="Nom de votre institution"
              />
              <FormField
                id="register-org_sigle"
                label="Sigle de l’organisation"
                name="org_sigle"
                autoComplete="off"
                required
                value={values.org_sigle}
                onChange={change("org_sigle")}
                error={errors.org_sigle}
                placeholder="Ex. : SG"
              />
              <button
                type="button"
                className="optional-toggle"
                aria-expanded={optionalOpen}
                aria-controls="optional-organization"
                onClick={() => setOptionalOpen((value) => !value)}
              >
                Préciser le secteur ou la direction
                <span>
                  Facultatif
                  <ChevronDown size={15} />
                </span>
              </button>
              {optionalOpen && (
                <div id="optional-organization" className="optional-fields">
                  <FormField
                    id="register-org_secteur"
                    label="Secteur ou domaine"
                    value={values.org_secteur}
                    onChange={change("org_secteur")}
                  />
                  <FormField
                    id="register-structure_nom"
                    label="Structure ou direction"
                    value={values.structure_nom}
                    onChange={change("structure_nom")}
                  />
                  <FormField
                    id="register-structure_sigle"
                    label="Sigle de la structure"
                    value={values.structure_sigle}
                    onChange={change("structure_sigle")}
                  />
                </div>
              )}
              <button
                type="submit"
                className="public-button primary auth-submit"
              >
                Continuer vers mon compte
                <ArrowRight size={18} />
              </button>
              <p className="field-hint registration-submit-hint">
                Aucun espace n’est créé à cette étape.
              </p>
            </>
          ) : (
            <>
              <div className="auth-field-row">
                <FormField
                  id="register-prenom"
                  label="Prénom"
                  name="given-name"
                  autoComplete="given-name"
                  required
                  value={values.prenom}
                  onChange={change("prenom")}
                  error={errors.prenom}
                />
                <FormField
                  id="register-nom"
                  label="Nom"
                  name="family-name"
                  autoComplete="family-name"
                  required
                  value={values.nom}
                  onChange={change("nom")}
                  error={errors.nom}
                />
              </div>
              <FormField
                id="register-email"
                label="Adresse email professionnelle"
                type="email"
                name="email"
                autoComplete="email"
                required
                value={values.email}
                onChange={change("email")}
                error={errors.email}
                placeholder="vous@votre-organisation.bf"
              />
              <FormField
                id="register-password"
                label="Mot de passe"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="new-password"
                required
                value={values.password}
                onChange={change("password")}
                error={errors.password}
                hint="Au moins 12 caractères. Vous pouvez utiliser une phrase."
                endAction={
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={
                      showPassword
                        ? "Masquer les mots de passe"
                        : "Afficher les mots de passe"
                    }
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                }
              />
              <FormField
                id="register-confirmPassword"
                label="Confirmer le mot de passe"
                type={showPassword ? "text" : "password"}
                name="confirm-password"
                autoComplete="new-password"
                required
                value={values.confirmPassword}
                onChange={change("confirmPassword")}
                error={errors.confirmPassword}
              />
              <div className="registration-final-actions">
                <button
                  type="button"
                  className="registration-back"
                  onClick={() => moveTo(0)}
                  disabled={loading}
                >
                  <ArrowLeft size={17} />
                  Retour
                </button>
                <button
                  type="submit"
                  className="public-button primary auth-submit"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <LoaderCircle size={17} className="public-spinner" />
                      Création en cours…
                    </>
                  ) : (
                    <>
                      Créer l’espace
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </div>
              <p className="field-hint registration-submit-hint">
                Vous accéderez à votre espace après sa création.
              </p>
            </>
          )}
          <div
            className="form-validation-announcement"
            role="status"
            aria-live="polite"
          >
            {Object.values(errors).some(Boolean)
              ? "Vérifiez les champs indiqués. Le premier champ à corriger a été sélectionné."
              : ""}
          </div>
        </form>
        <div className="auth-switch">
          <span>Votre organisation dispose déjà d’un espace ?</span>
          <button type="button" onClick={onNavigateToLogin}>
            Se connecter
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </AuthLayout>
  );
};
