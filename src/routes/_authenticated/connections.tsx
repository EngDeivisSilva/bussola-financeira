import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Compass, LogOut, Plug, ShieldCheck } from "lucide-react";
import { CompassMonogram } from "@/components/bussola/CompassMonogram";
import { Button } from "@/components/ui/button";
import { signOutAndReset } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/connections")({
  head: () => ({
    meta: [
      { title: "Minhas conexões — Bússola Financeira" },
      { name: "description", content: "Área de futuras conexões Pluggy da Bússola Financeira, separada da demonstração local." },
      { property: "og:title", content: "Minhas conexões — Bússola Financeira" },
      { property: "og:description", content: "Integração Pluggy em preparação. Nenhuma conta conectada nesta etapa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConnectionsPage,
});

function ConnectionsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 sm:px-8">
        <Link to="/chat" className="flex min-w-0 items-center gap-2.5">
          <CompassMonogram size="sm" />
          <span className="font-display text-base font-semibold sm:text-lg">Bússola Financeira</span>
        </Link>
        <Button variant="outline" size="sm" onClick={() => void signOutAndReset(queryClient, navigate)}><LogOut />Sair</Button>
      </header>
      <nav aria-label="Áreas da Bússola" className="flex gap-2 border-b border-border bg-card px-4 py-2 sm:px-8">
        <Button asChild variant="ghost" size="sm"><Link to="/chat"><Compass />Explorar demonstração</Link></Button>
        <Button asChild variant="secondary" size="sm"><Link to="/connections" aria-current="page"><ShieldCheck />Minhas conexões</Link></Button>
      </nav>
      <main className="mx-auto w-full max-w-3xl px-5 py-12 sm:py-20">
        <p className="text-sm text-muted-foreground">Trilhe o caminho do seu dinheiro.</p>
        <h1 className="mt-2 text-3xl font-semibold">Minhas conexões</h1>
        <section className="mt-10 border-y border-border py-8">
          <div className="flex items-center gap-3">
            <Plug className="h-7 w-7 text-primary" aria-hidden="true" />
            <h2 className="text-xl font-semibold">Pluggy</h2>
            <span className="ml-auto rounded-md bg-compass-amber-soft px-2 py-1 text-xs font-medium text-compass-amber-foreground">Em preparação</span>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">A integração Pluggy ainda não está disponível. Nenhuma conta foi conectada por este aplicativo nesta etapa.</p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">A futura conexão será realizada pelo backend, separada da demonstração local. Não solicitamos credenciais bancárias nesta página.</p>
        </section>
        <Button asChild variant="outline" className="mt-8"><Link to="/chat"><Compass />Explorar demonstração</Link></Button>
      </main>
    </div>
  );
}