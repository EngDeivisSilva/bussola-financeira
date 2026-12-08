import { createFileRoute, redirect } from "@tanstack/react-router";
import { AccessPage } from "@/components/bussola/AccessPage";

export const Route = createFileRoute("/auth")({
  beforeLoad: () => {
    if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") throw redirect({ to: "/connections" });
  },
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search["redirect"] === "string" ? { redirect: search["redirect"] } : {},
  head: () => ({
    meta: [
      { title: "Entrar — Bússola Financeira" },
      {
        name: "description",
        content:
          "Acesse sua conta na Bússola Financeira com email e senha para acessar sua área protegida.",
      },
      { property: "og:title", content: "Entrar — Bússola Financeira" },
      {
        property: "og:description",
        content: "Entre ou crie sua conta com email e senha na Bússola Financeira.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthRoute,
});

function AuthRoute() {
  const search = Route.useSearch();
  return <AccessPage {...search} />;
}
