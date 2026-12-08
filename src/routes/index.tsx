import { createFileRoute, redirect } from "@tanstack/react-router";
import { AccessPage } from "@/components/bussola/AccessPage";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") throw redirect({ to: "/connections" });
  },
  head: () => ({
    meta: [
      { title: "Bússola Financeira — Trilhe o caminho do seu dinheiro." },
      { name: "description", content: "Entre ou crie sua conta na Bússola Financeira. Trilhe o caminho do seu dinheiro." },
      { property: "og:title", content: "Bússola Financeira — Acesse sua conta" },
      { property: "og:description", content: "Trilhe o caminho do seu dinheiro. Acesse a Bússola Financeira com email e senha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccessPage,
});
