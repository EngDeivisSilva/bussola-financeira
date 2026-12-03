import { useNavigate } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, Compass, Lock, Mail } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { CompassMonogram } from "@/components/bussola/CompassMonogram";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { sanitizeRedirectPath, translateAuthError } from "@/lib/auth";

type AuthMode = "signin" | "signup" | "forgot";

export function AccessPage({ redirect: rawRedirect }: { redirect?: string }) {
  const navigate = useNavigate();
  const targetPath = sanitizeRedirectPath(rawRedirect, "/chat");

  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data: { user } }) => {
      if (active && user) {
        void navigate({ to: targetPath, replace: true });
      }
    });
    return () => {
      active = false;
    };
  }, [navigate, targetPath]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setErrorMessage(null);
    setInfoMessage(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMessage("Informe um endereço de email válido.");
      return;
    }

    if (mode === "forgot") {
      setIsSubmitting(true);
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setIsSubmitting(false);
      if (error) {
        setErrorMessage(translateAuthError(error.message));
        return;
      }
      setInfoMessage(
        "Enviamos um link de redefinição para o seu email. Confira sua caixa de entrada e o spam.",
      );
      return;
    }

    if (password.length < 6) {
      setErrorMessage("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }

    if (mode === "signup") {
      if (password !== confirmPassword) {
        setErrorMessage("As senhas não coincidem.");
        return;
      }
      setIsSubmitting(true);
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth?redirect=${encodeURIComponent(targetPath)}`,
        },
      });
      setIsSubmitting(false);
      if (error) {
        setErrorMessage(translateAuthError(error.message));
        return;
      }
      if (!data.session) {
        setInfoMessage(
          "Conta criada! Confira seu email e clique no link de confirmação para ativar o acesso.",
        );
        setPassword("");
        setConfirmPassword("");
        return;
      }
      await navigate({ to: targetPath, replace: true });
      return;
    }

    setIsSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    setIsSubmitting(false);
    if (error) {
      setErrorMessage(translateAuthError(error.message));
      return;
    }
    await navigate({ to: targetPath, replace: true });
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="flex items-center gap-3 border-b border-border bg-card px-5 py-4 sm:px-8">
        <CompassMonogram size="sm" />
        <span className="font-display text-lg font-semibold">Bússola Financeira</span>
        <Compass className="ml-auto h-5 w-5 text-compass-amber-foreground" aria-hidden="true" />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="flex flex-col items-center text-center">
            <CompassMonogram size="md" />
            <h1
              className="mt-4 text-2xl font-semibold text-foreground"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {mode === "signin"
                ? "Entrar na Bússola Financeira"
                : mode === "signup"
                  ? "Criar conta na Bússola Financeira"
                  : "Redefinir sua senha"}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Trilhe o caminho do seu dinheiro.
            </p>
          </div>

          {mode !== "forgot" && (
            <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-surface-subtle p-1">
              <Button variant="ghost"
                type="button"
                aria-pressed={mode === "signin"}
                onClick={() => switchMode("signin")}
                className={`rounded-lg py-2 text-xs font-medium transition-colors ${
                  mode === "signin"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Entrar
              </Button>
              <Button variant="ghost"
                type="button"
                aria-pressed={mode === "signup"}
                onClick={() => switchMode("signup")}
                className={`rounded-lg py-2 text-xs font-medium transition-colors ${
                  mode === "signup"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Criar conta
              </Button>
            </div>
          )}

          {errorMessage && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-money-debt-soft px-3 py-2.5 text-xs text-money-debt">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div role="status" className="mt-4 flex items-start gap-2 rounded-lg border border-primary/25 bg-accent px-3 py-2.5 text-xs text-accent-foreground">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>{infoMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-foreground">
                Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@exemplo.com"
                  className="w-full rounded-lg border border-input bg-background py-2.5 pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                />
              </div>
            </div>

            {mode !== "forgot" && (
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-foreground">
                  Senha
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo de 6 caracteres"
                    className="w-full rounded-lg border border-input bg-background py-2.5 pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === "signup" && (
              <div>
                <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-foreground">
                  Confirmar senha
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="auth-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita sua senha"
                    className="w-full rounded-lg border border-input bg-background py-2.5 pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-11 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {isSubmitting
                ? "Processando..."
                : mode === "signin"
                  ? "Entrar"
                  : mode === "signup"
                    ? "Criar conta"
                    : "Enviar link de redefinição"}
            </Button>
          </form>

          <div className="mt-4 text-center text-xs text-muted-foreground">
            {mode === "signin" ? (
              <Button variant="ghost" type="button" onClick={() => switchMode("forgot")} className="underline-offset-4 hover:text-foreground hover:underline">
                Esqueci minha senha
              </Button>
            ) : mode === "forgot" ? (
              <Button variant="ghost" type="button" onClick={() => switchMode("signin")} className="underline-offset-4 hover:text-foreground hover:underline">
                Voltar para entrar
              </Button>
            ) : (
              <span>Confirme seu email para ativar o acesso.</span>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}