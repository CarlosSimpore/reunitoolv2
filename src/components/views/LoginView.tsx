import React, { useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { AuthLayout, FormField } from "../public/AuthLayout";

interface LoginViewProps {
  onLoginSuccess: (user: any) => void;
  onNavigateToRegister: () => void;
  onNavigateToHome: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onLoginSuccess,
  onNavigateToRegister,
  onNavigateToHome,
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(
          data?.error ||
            (response.status >= 500
              ? "Le service est momentanément indisponible. Réessayez dans un instant."
              : "Vérifiez votre adresse email et votre mot de passe."),
        );
      if (!data?.user)
        throw new Error("La connexion n’a pas pu être confirmée. Réessayez.");
      onLoginSuccess(data.user);
    } catch (failure) {
      setError(
        failure instanceof TypeError
          ? "Connexion au service impossible. Vérifiez votre connexion et réessayez."
          : failure instanceof Error
            ? failure.message
            : "La connexion a échoué. Réessayez.",
      );
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
    }
  };
  return (
    <AuthLayout onHome={onNavigateToHome} kind="login">
      <div className="auth-form-content">
        <span className="eyebrow">BON RETOUR</span>
        <h1>
          Retrouvez votre
          <br />
          <em>espace de travail.</em>
        </h1>
        <p className="auth-intro">
          Connectez-vous avec les identifiants de votre organisation.
        </p>
        {error && (
          <div className="auth-error" role="alert" tabIndex={-1} ref={errorRef}>
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} aria-busy={loading}>
          <FormField
            id="login-email"
            label="Adresse email professionnelle"
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="vous@votre-organisation.bf"
          />
          <FormField
            id="login-password"
            label="Mot de passe"
            type={showPassword ? "text" : "password"}
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            endAction={
              <button
                type="button"
                className="password-toggle"
                aria-label={
                  showPassword
                    ? "Masquer le mot de passe"
                    : "Afficher le mot de passe"
                }
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            }
          />
          <button
            type="submit"
            className="public-button primary auth-submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <LoaderCircle size={18} className="public-spinner" />
                Connexion en cours…
              </>
            ) : (
              <>
                Accéder à mon espace
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
        <p className="auth-access-help">
          Vous rejoignez une organisation déjà équipée ? Votre administrateur
          peut vous renseigner sur vos accès.
        </p>
        <div className="auth-switch">
          <span>Vous créez le premier espace de votre organisation ?</span>
          <button type="button" onClick={onNavigateToRegister}>
            Créer une organisation
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </AuthLayout>
  );
};
