import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export const AUTH_USER_QUERY_KEY = ["auth", "user"] as const;

export function sanitizeRedirectPath(raw: unknown, fallback = "/chat"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  if (trimmed === "/" || trimmed.startsWith("/?") || trimmed === "/auth" || trimmed.startsWith("/auth?") || trimmed.startsWith("/auth#")) {
    return fallback;
  }
  return trimmed;
}

export function useAuthUser() {
  return useQuery<User | null>({
    queryKey: AUTH_USER_QUERY_KEY,
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      return user ?? null;
    },
    staleTime: 60_000,
    retry: false,
  });
}

export async function signOutAndReset(
  queryClient: QueryClient,
  navigate: (opts: { to: "/auth"; replace: true }) => Promise<void> | void,
): Promise<void> {
  await queryClient.cancelQueries();
  queryClient.clear();
  if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") {
    await navigate({ to: "/auth", replace: true });
    return;
  }
  await supabase.auth.signOut();
  await navigate({ to: "/auth", replace: true });
}

export function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email ou senha incorretos. Confira os dados e tente novamente.";
  }
  if (lower.includes("email not confirmed")) {
    return "Seu email ainda não foi confirmado. Abra a caixa de entrada e clique no link de confirmação.";
  }
  if (lower.includes("user already registered")) {
    return "Já existe uma conta com este email. Tente entrar ou redefinir sua senha.";
  }
  if (lower.includes("password should be at least")) {
    return "A senha precisa ter pelo menos 6 caracteres.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Muitas tentativas em pouco tempo. Aguarde alguns instantes e tente de novo.";
  }
  return message;
}
