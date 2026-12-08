import { useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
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
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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
    setShowPassword(false);
    setShowConfirmPassword(false);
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
    <div className="relative flex min-h-dvh flex-col justify-center bg-surface-subtle px-4 py-6 text-foreground sm:px-6 sm:py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,oklch(0.948_0.016_158_/_0.65),transparent_48%),radial-gradient(circle_at_bottom_right,oklch(0.962_0.032_82_/_0.55),transparent_45%)] dark:bg-none"
      />

      <main className="relative z-10 mx-auto w-full max-w-md lg:max-w-4xl">
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:grid lg:grid-cols-12">
          <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-8 text-primary-foreground lg:col-span-5 lg:flex">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -bottom-12 text-primary-foreground/10"
            >
              <Compass className="h-52 w-52 stroke-[1.2]" />
            </div>

            <div className="relative flex items-center gap-3">
              <CompassMonogram
                size="md"
                className="border border-primary-foreground/20 bg-primary-foreground/10 shadow-none"
              />
              <div>
                <p className="font-display text-lg font-semibold leading-tight">
                  Bússola Financeira
                </p>
                <p className="text-xs text-primary-foreground/75">
                  Trilhe o caminho do seu dinheiro.
                </p>
              </div>
            </div>

            <div className="relative my-8 space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-compass-amber/40 bg-primary-foreground/10 px-2.5 py-1 text-[11px] font-medium text-compass-amber">
                <Compass className="h-3.5 w-3.5" />
                Orientação em linguagem simples
              </span>
              <h2 className="font-display text-2xl font-semibold leading-snug tracking-tight">
                Clareza para acompanhar suas contas sem complicação.
              </h2>
              <p className="text-sm leading-relaxed text-primary-foreground/80">
                Entre na sua conta para conversar com a Bússola, explorar a demonstração e
                gerenciar suas conexões.
              </p>
            </div>

            <ul className="relative space-y-2.5 border-t border-primary-foreground/15 pt-5 text-xs text-primary-foreground/85">
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-compass-amber" />
                <span>Área protegida e isolada por usuário</span>
              </li>
              <li className="flex items-center gap-2.5">
                <MessageSquare className="h-4 w-4 shrink-0 text-compass-amber" />
                <span>Histórico de conversas salvo na sua conta</span>
              </li>
            </ul>
          </aside>

          <section className="p-6 sm:p-8 lg:col-span-7 lg:p-10">
            <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
              <CompassMonogram size="md" className="lg:hidden" />
              <p className="mt-3 text-xs font-medium text-muted-foreground lg:hidden">
                Bússola Financeira · Trilhe o caminho do seu dinheiro.
              </p>
              <h1
                className="mt-2 text-2xl font-semibold tracking-tight text-foreground lg:mt-0"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {mode === "signin"
                  ? "Entrar na Bússola Financeira"
                  : mode === "signup"
                    ? "Criar conta na Bússola Financeira"
                    : "Redefinir sua senha"}
              </h1>
              <p className="mt-1.5 hidden text-xs leading-relaxed text-muted-foreground lg:block">
                {mode === "forgot"
                  ? "Informe o email da sua conta para receber o link de recuperação."
                  : "Acesse com seu email e senha para continuar."}
              </p>
            </div>

            {mode !== "forgot" && (
              <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-surface-subtle p-1">
                <button
                  type="button"
                  aria-pressed={mode === "signin"}
                  onClick={() => switchMode("signin")}
                  className={`h-9 rounded-lg text-xs font-medium transition-all ${
                    mode === "signin"
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "signup"}
                  onClick={() => switchMode("signup")}
                  className={`h-9 rounded-lg text-xs font-medium transition-all ${
                    mode === "signup"
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Criar conta
                </button>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-money-debt-soft px-3 py-2.5 text-xs leading-relaxed text-money-debt"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {infoMessage && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-xl border border-primary/25 bg-accent px-3 py-2.5 text-xs leading-relaxed text-accent-foreground"
              >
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
                    inputMode="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                    className="w-full rounded-xl border border-input bg-background py-2.5 pr-3 pl-9 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none sm:text-sm"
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
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo de 6 caracteres"
                      className="w-full rounded-xl border border-input bg-background py-2.5 pr-10 pl-9 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === "signup" && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-xs font-medium text-foreground"
                  >
                    Confirmar senha
                  </label>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repita sua senha"
                      className="w-full rounded-xl border border-input bg-background py-2.5 pr-10 pl-9 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none sm:text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? "Ocultar confirmação de senha" : "Mostrar confirmação de senha"}
                      className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-11 w-full rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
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

            <div className="mt-4 text-center text-xs text-muted-foreground lg:text-left">
              {mode === "signin" ? (
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  className="py-1 font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  Esqueci minha senha
                </button>
              ) : mode === "forgot" ? (
                <button
                  type="button"
                  onClick={() => switchMode("signin")}
                  className="py-1 font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                >
                  Voltar para entrar
                </button>
              ) : (
                <span>Confirme seu email para ativar o acesso.</span>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
