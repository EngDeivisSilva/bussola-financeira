import { lazy, Suspense, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, Compass, LoaderCircle, LogOut, Plug, RefreshCw, ShieldCheck } from "lucide-react";
import { CompassMonogram } from "@/components/bussola/CompassMonogram";
import { PluggyAccounts, PluggyTransactions } from "@/components/bussola/PluggyDataBlocks";
import { PluggyChatPanel } from "@/components/bussola/PluggyChatPanel";
import { Button } from "@/components/ui/button";
import { signOutAndReset } from "@/lib/auth";
import {
  completePluggyConnection,
  createPluggyConnectToken,
  syncPluggyConnection,
} from "@/lib/pluggy.functions";
import {
  formatPluggyDateTime,
  isPluggySyncing,
  pluggyErrorMessage,
  pluggyStatusLabel,
  type PluggySyncResult,
} from "@/lib/pluggy";

const PluggyConnect = lazy(() =>
  import("react-pluggy-connect").then((module) => ({ default: module.PluggyConnect })),
);

export const Route = createFileRoute("/_authenticated/connections")({
  head: () => ({
    meta: [
      { title: "Minhas conexões Pluggy — Bússola Financeira" },
      { name: "description", content: "Conecte uma instituição de teste da Pluggy Sandbox e consulte suas contas e transações com segurança." },
      { property: "og:title", content: "Minhas conexões Pluggy — Bússola Financeira" },
      { property: "og:description", content: "Consulte dados da sua própria conexão Pluggy Sandbox, separados da demonstração Plaid." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConnectionsPage,
});

const CONNECTION_KEY = ["bussola", "pluggy", "connection"] as const;
const MAX_POLL_ATTEMPTS = 6;
const POLL_DELAY_MS = 4_000;

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function ConnectionsPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const requestConnectToken = useServerFn(createPluggyConnectToken);
  const finishConnection = useServerFn(completePluggyConnection);
  const requestSync = useServerFn(syncPluggyConnection);

  const [connectToken, setConnectToken] = useState<string | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: [...CONNECTION_KEY, user.id],
    queryFn: () => requestSync(),
    retry: false,
    refetchOnWindowFocus: false,
  });

  const connection = data?.connection ?? null;
  const snapshot = data?.snapshot ?? null;
  const busy = isPreparing || isFinalizing || isPolling;

  function saveResult(result: PluggySyncResult) {
    queryClient.setQueryData([...CONNECTION_KEY, user.id], result);
  }

  async function handleConnect() {
    if (busy) return;
    setActionError(null);
    setIsPreparing(true);
    try {
      const result = await requestConnectToken();
      setConnectToken(result.connectToken);
    } catch (cause) {
      setActionError(pluggyErrorMessage(cause));
    } finally {
      setIsPreparing(false);
    }
  }

  async function runLimitedPolling() {
    if (isPolling) return;
    setActionError(null);
    setIsPolling(true);
    try {
      for (let attempt = 1; attempt <= MAX_POLL_ATTEMPTS; attempt += 1) {
        setPollAttempt(attempt);
        const result = await requestSync();
        saveResult(result);
        if (result.snapshot || !isPluggySyncing(result.connection?.status)) return;
        if (attempt < MAX_POLL_ATTEMPTS) await wait(POLL_DELAY_MS);
      }
      setActionError("A sincronização continua em andamento após as tentativas limitadas. Use “Tentar atualizar novamente” para consultar o status sem criar outra conexão.");
    } catch (cause) {
      setActionError(pluggyErrorMessage(cause));
    } finally {
      setIsPolling(false);
    }
  }

  async function handleSuccess(itemId: string) {
    setConnectToken(null);
    setActionError(null);
    setIsFinalizing(true);
    try {
      const result = await finishConnection({ data: { itemId } });
      saveResult(result);
      if (!result.snapshot && isPluggySyncing(result.connection?.status)) {
        await runLimitedPolling();
      }
    } catch (cause) {
      setActionError(pluggyErrorMessage(cause));
    } finally {
      setIsFinalizing(false);
    }
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 sm:px-8">
        <Link to="/chat" className="flex min-w-0 items-center gap-2.5">
          <CompassMonogram size="sm" />
          <span className="truncate font-display text-base font-semibold sm:text-lg">Bússola Financeira</span>
        </Link>
        <Button variant="outline" size="sm" onClick={() => void signOutAndReset(queryClient, navigate)}><LogOut />Sair</Button>
      </header>
      <nav aria-label="Áreas da Bússola" className="flex flex-wrap gap-2 border-b border-border bg-card px-4 py-2 sm:px-8">
        <Button asChild variant="ghost" size="sm"><Link to="/chat"><Compass />Explorar demonstração</Link></Button>
        <Button asChild variant="secondary" size="sm"><Link to="/connections" aria-current="page"><ShieldCheck />Minhas conexões</Link></Button>
      </nav>

      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-sm text-muted-foreground">Trilhe o caminho do seu dinheiro.</p>
            <h1 className="mt-2 text-3xl font-semibold">Minhas conexões</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Conecte uma instituição de teste e consulte somente os dados retornados pela Pluggy Sandbox. Esta área não usa a amostra local Plaid.</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground"><Plug className="h-3.5 w-3.5" />Modo conexão · Pluggy Sandbox</span>
        </div>

        <section aria-labelledby="pluggy-connection-title" className="mt-8 rounded-2xl border border-border bg-card p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Plug className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 id="pluggy-connection-title" className="text-xl font-semibold">Pluggy</h2>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{connection?.institutionName ?? "Nenhuma instituição conectada"}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {connection && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void runLimitedPolling()}><RefreshCw className={isPolling ? "animate-spin" : ""} />Tentar atualizar novamente</Button>}
              <Button type="button" size="sm" disabled={busy} onClick={() => void handleConnect()}>{isPreparing ? <LoaderCircle className="animate-spin" /> : <Plug />}{connection ? "Conectar outra instituição" : "Conectar instituição de teste"}</Button>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-border bg-surface-subtle p-4">
            {isLoading ? (
              <p role="status" className="inline-flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" />Verificando sua conexão…</p>
            ) : connection ? (
              <dl className="grid gap-4 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-muted-foreground">Estado</dt><dd className="mt-1 font-medium text-foreground">{pluggyStatusLabel(connection.status)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Última sincronização concluída</dt><dd className="mt-1 font-medium text-foreground">{formatPluggyDateTime(connection.lastSyncedAt)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Status da última consulta</dt><dd className="mt-1 font-medium text-foreground">{formatPluggyDateTime(connection.lastStatusCheckedAt)}</dd></div>
              </dl>
            ) : (
              <p className="text-sm leading-relaxed text-muted-foreground">Nenhuma conexão ainda. Ao continuar, o Pluggy Connect oficial abrirá para você escolher uma instituição de teste. Não pedimos suas credenciais nesta página.</p>
            )}
            {isFinalizing && <p role="status" className="mt-3 text-sm text-muted-foreground">Validando e associando a conexão à sua conta…</p>}
            {isPolling && <p role="status" className="mt-3 text-sm text-muted-foreground">Consultando a sincronização… tentativa {pollAttempt} de {MAX_POLL_ATTEMPTS}.</p>}
          </div>

          {(actionError || queryError) && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-money-debt-soft p-3 text-sm leading-relaxed text-money-debt">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{actionError ?? pluggyErrorMessage(queryError)}</span>
            </div>
          )}
          {connection?.lastError && <p role="alert" className="mt-3 text-sm text-money-debt">{connection.lastError}</p>}
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">A conexão é associada somente após o backend confirmar que o Item pertence à sua sessão e pertence à Sandbox. Números completos de conta, chaves e tokens não são exibidos.</p>
        </section>

        {snapshot ? (
          <div className="mt-10 space-y-10">
            <section aria-labelledby="pluggy-accounts-title">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div><h2 id="pluggy-accounts-title" className="text-xl font-semibold">Contas da conexão</h2><p className="mt-1 text-sm text-muted-foreground">Valores retornados pela Pluggy, sem conversão de moeda.</p></div>
                <span className="text-xs text-muted-foreground">{snapshot.accounts.length} conta(s) · {snapshot.transactions.length} transação(ões)</span>
              </div>
              <PluggyAccounts accounts={snapshot.accounts} />
            </section>

            <section aria-labelledby="pluggy-transactions-title">
              <h2 id="pluggy-transactions-title" className="text-xl font-semibold">Transações</h2>
              <p className="mt-1 text-sm text-muted-foreground">Todas as páginas foram percorridas pelo cursor da Pluggy. Pendentes e confirmadas permanecem identificadas.</p>
              <PluggyTransactions title="Movimentações da conexão Pluggy" transactions={snapshot.transactions} accounts={snapshot.accounts} collapsed />
            </section>

            <PluggyChatPanel userId={user.id} />
          </div>
        ) : connection && !isPluggySyncing(connection.status) && !isLoading ? (
          <div className="mt-8 rounded-xl border border-compass-amber/40 bg-compass-amber-soft p-4 text-sm leading-relaxed text-compass-amber-foreground">
            As contas só aparecem quando a sincronização é concluída com sucesso. No estado atual, nenhum dado Plaid é usado como substituto.
          </div>
        ) : null}
      </main>

      {connectToken && (
        <Suspense fallback={<p role="status" className="fixed inset-x-0 bottom-4 mx-auto w-fit rounded-lg bg-card px-4 py-2 text-sm shadow-lg">Abrindo o Pluggy Connect…</p>}>
          <PluggyConnect
            connectToken={connectToken}
            includeSandbox
            language="pt"
            onSuccess={({ item }) => void handleSuccess(item.id)}
            onClose={() => setConnectToken(null)}
            onError={() => {
              setConnectToken(null);
              setActionError("O Pluggy Connect não concluiu a conexão. Você pode tentar novamente; nenhum dado da demonstração Plaid será usado.");
            }}
            onLoadError={() => {
              setConnectToken(null);
              setActionError("Não foi possível abrir o Pluggy Connect. Verifique sua conexão e tente novamente.");
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
