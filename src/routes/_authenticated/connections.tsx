import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, Compass, LoaderCircle, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Plug, RefreshCw, ShieldCheck, Unplug } from "lucide-react";
import { toast } from "sonner";
import { CompassMonogram } from "@/components/bussola/CompassMonogram";
import { ConversationSidebar } from "@/components/bussola/ConversationSidebar";
import { PluggyAccounts, PluggyTransactions } from "@/components/bussola/PluggyDataBlocks";
import { PluggyDashboard } from "@/components/bussola/PluggyDashboard";
import { PluggyChatPanel } from "@/components/bussola/PluggyChatPanel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { signOutAndReset } from "@/lib/auth";
import { deleteCloudConversation, fetchUserConversations } from "@/lib/bussola-cloud-storage";
import { createEmptyConversation, type Conversation } from "@/lib/bussola-storage";
import {
  completePluggyConnection,
  createPluggyConnectToken,
  disconnectPluggyConnection,
  syncPluggyConnection,
} from "@/lib/pluggy.functions";
import {
  formatPluggyDateTime,
  isPluggySyncing,
  PLUGGY_SANDBOX_CONNECTOR_ID,
  pluggyErrorMessage,
  pluggyStatusLabel,
  type PluggySyncResult,
} from "@/lib/pluggy";
import {
  completeLocalPluggyConnection,
  createLocalPluggyConnectToken,
  disconnectLocalPluggyConnection,
  syncLocalPluggyConnection,
} from "@/lib/pluggy.local.functions";
import { getLocalPluggyItemId, setLocalPluggyItemId } from "@/lib/pluggy-local-storage";
import { loadConversations, saveConversations } from "@/lib/bussola-storage";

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
const PLUGGY_CONVERSATIONS_KEY = ["bussola", "conversations", "pluggy"] as const;
const MAX_POLL_ATTEMPTS = 6;
const POLL_DELAY_MS = 4_000;

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function ConnectionsPage() {
  const { user } = Route.useRouteContext();
  const localMode = import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true";
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const requestConnectToken = useServerFn(createPluggyConnectToken);
  const finishConnection = useServerFn(completePluggyConnection);
  const requestSync = useServerFn(syncPluggyConnection);
  const requestDisconnect = useServerFn(disconnectPluggyConnection);
  const requestLocalConnectToken = useServerFn(createLocalPluggyConnectToken);
  const finishLocalConnection = useServerFn(completeLocalPluggyConnection);
  const requestLocalSync = useServerFn(syncLocalPluggyConnection);
  const requestLocalDisconnect = useServerFn(disconnectLocalPluggyConnection);

  const [connectToken, setConnectToken] = useState<string | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [filterAccountId, setFilterAccountId] = useState("");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const chatDockRef = useRef<HTMLDivElement>(null);
  const [chatDockElement, setChatDockElement] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    setChatDockElement(chatDockRef.current);
  }, []);
  const [draftConversation, setDraftConversation] = useState<Conversation | null>(null);
  const connectLockRef = useRef(false);

  const { data, isLoading, error: queryError } = useQuery({
    queryKey: [...CONNECTION_KEY, user.id],
    queryFn: () => import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true"
      ? requestLocalSync({ data: { itemId: getLocalPluggyItemId() } })
      : requestSync(),
    retry: false,
    refetchOnWindowFocus: false,
  });

  const { data: storedPluggyConversations = [], isLoading: isLoadingConversations } = useQuery({
    queryKey: [...PLUGGY_CONVERSATIONS_KEY, user.id],
    queryFn: () => fetchUserConversations("pluggy"),
  });

  const storedDraft = draftConversation
    ? storedPluggyConversations.find((conversation) => conversation.id === draftConversation.id)
    : undefined;
  const visibleDraft = draftConversation && storedDraft
    ? storedDraft.messages.length >= draftConversation.messages.length ? storedDraft : draftConversation
    : draftConversation;
  const allPluggyConversations: Conversation[] = visibleDraft
    ? [visibleDraft, ...storedPluggyConversations.filter((conversation) => conversation.id !== visibleDraft.id)]
    : storedPluggyConversations;

  useEffect(() => {
    if (draftConversation && storedDraft && storedDraft.messages.length >= draftConversation.messages.length) {
      setDraftConversation(null);
    }
  }, [draftConversation, storedDraft]);

  useEffect(() => {
    if (!activeConversationId && allPluggyConversations[0]) {
      setActiveConversationId(allPluggyConversations[0].id);
    } else if (
      activeConversationId &&
      !allPluggyConversations.some((c) => c.id === activeConversationId)
    ) {
      setActiveConversationId(allPluggyConversations[0]?.id ?? "");
    }
  }, [activeConversationId, allPluggyConversations]);

  const connection = data?.connection ?? null;
  const snapshot = data?.snapshot ?? null;
  const filteredAccounts = snapshot?.accounts.filter((account) => !filterAccountId || account.id === filterAccountId) ?? [];
  const filteredTransactions = snapshot?.transactions.filter((transaction) => {
    const date = transaction.date.slice(0, 10);
    return (!filterAccountId || transaction.accountId === filterAccountId) &&
      (!filterStartDate || date >= filterStartDate) &&
      (!filterEndDate || date <= filterEndDate);
  }) ?? [];
  const hasActiveDataFilters = Boolean(filterAccountId || filterStartDate || filterEndDate);
  const busy = isPreparing || isFinalizing || isPolling || isDisconnecting;
  const pluggySidebarSummary = connection
    ? {
        institutionName: connection.institutionName,
        statusLabel: pluggyStatusLabel(connection.status),
        accountsCount: snapshot?.accounts.length ?? 0,
        transactionsCount: snapshot?.transactions.length ?? 0,
      }
    : null;

  function handleNewConversation() {
    const fresh = createEmptyConversation("pluggy");
    setDraftConversation(fresh);
    setActiveConversationId(fresh.id);
  }

  async function handleDeleteConversation(id: string) {
    if (draftConversation?.id === id && id.startsWith("conv-")) {
      setDraftConversation(null);
      if (activeConversationId === id) setActiveConversationId("");
      return;
    }
    try {
      await deleteCloudConversation(id, "pluggy");
      if (draftConversation?.id === id) setDraftConversation(null);
      if (activeConversationId === id) {
        setActiveConversationId(allPluggyConversations.find((conversation) => conversation.id !== id)?.id ?? "");
      }
      queryClient.setQueryData<Conversation[]>([...PLUGGY_CONVERSATIONS_KEY, user.id], (current) =>
        current?.filter((conversation) => conversation.id !== id),
      );
      await queryClient.invalidateQueries({ queryKey: PLUGGY_CONVERSATIONS_KEY });
      toast.success("Conversa removida.");
    } catch {
      toast.error("Não foi possível remover a conversa.");
    }
  }

  function saveResult(result: PluggySyncResult) {
    queryClient.setQueryData([...CONNECTION_KEY, user.id], result);
  }

  async function handleConnect(mode: "create" | "update" = "create") {
    if (busy || connectLockRef.current) return;
    connectLockRef.current = true;
    setActionError(null);
    setActionNotice(null);
    setIsPreparing(true);
    try {
      const result = import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true"
        ? await requestLocalConnectToken({ data: { mode, ...(getLocalPluggyItemId() ? { itemId: getLocalPluggyItemId()! } : {}) } })
        : await requestConnectToken({ data: { mode } });
      if ("alreadyConnected" in result && mode === "create" && result.alreadyConnected) {
        setActionNotice("Item existente encontrado. Reutilizando, sem criar outro.");
        if ("connectToken" in result) setConnectToken(result.connectToken);
        return;
      }
      if ("reusedExistingItem" in result && result.reusedExistingItem) {
        if ("itemId" in result && result.itemId) setLocalPluggyItemId(result.itemId);
        setActionNotice(mode === "update"
          ? "Reconectando ao Item já vinculado. O fluxo não criará outro Item."
          : "Item existente encontrado antes de abrir o conector. Reutilizando, sem criar outro.");
      } else if (mode === "update" && "alreadyConnected" in result && result.alreadyConnected) {
        setActionNotice("Reconectando ao Item já vinculado. O fluxo não criará outro Item.");
      }
      setConnectToken("connectToken" in result ? result.connectToken : null);
    } catch (cause) {
      setActionError(pluggyErrorMessage(cause));
    } finally {
      connectLockRef.current = false;
      setIsPreparing(false);
    }
  }

  async function runLimitedPolling() {
    if (isPolling) return;
    setActionError(null);
    setActionNotice(null);
    setIsPolling(true);
    try {
      for (let attempt = 1; attempt <= MAX_POLL_ATTEMPTS; attempt += 1) {
        setPollAttempt(attempt);
        const result = import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true"
          ? await requestLocalSync({ data: { itemId: getLocalPluggyItemId() } })
          : await requestSync();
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
    setActionNotice(null);
    setIsFinalizing(true);
    try {
      const localMode = import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true";
      const expectedLocalItemId = localMode ? getLocalPluggyItemId() : null;
      const result = import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true"
        ? await finishLocalConnection({ data: { itemId, expectedItemId: expectedLocalItemId } })
        : await finishConnection({ data: { itemId } });
      if (localMode) setLocalPluggyItemId(itemId);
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

  async function handleDisconnect() {
    if (busy) return;
    setActionError(null);
    setActionNotice(null);
    setIsDisconnecting(true);
    try {
      const itemId = getLocalPluggyItemId();
      const result = import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true"
        ? itemId ? await requestLocalDisconnect({ data: { itemId } }) : { connection: null, snapshot: null }
        : await requestDisconnect();
      if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") {
        setLocalPluggyItemId(null);
        saveConversations(loadConversations().filter((conversation) => conversation.dataSource !== "pluggy"));
      }
      setConnectToken(null);
      saveResult(result);
      setDraftConversation(null);
      setActiveConversationId("");
      queryClient.setQueryData([...PLUGGY_CONVERSATIONS_KEY, user.id], []);
      await queryClient.invalidateQueries({ queryKey: PLUGGY_CONVERSATIONS_KEY });
      setConfirmDisconnectOpen(false);
      setActionNotice("Sandbox desconectada. O Item foi excluído na Pluggy e os dados locais e o histórico de conversas da Pluggy foram removidos.");
    } catch (cause) {
      setConfirmDisconnectOpen(false);
      setActionError(pluggyErrorMessage(cause));
    } finally {
      setIsDisconnecting(false);
    }
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      {sidebarOpen && (
        <div className="hidden shrink-0 lg:block">
          <ConversationSidebar
            conversations={allPluggyConversations}
            activeId={activeConversationId}
            onSelect={setActiveConversationId}
            onNewConversation={handleNewConversation}
            onDelete={(id) => void handleDeleteConversation(id)}
            userEmail={user.email ?? null}
            {...(localMode ? {} : { onSignOut: () => void signOutAndReset(queryClient, navigate) })}
            isCloudMode
            dataSource="pluggy"
            pluggySummary={pluggySidebarSummary}
          />
        </div>
      )}

      {mobileHistoryOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/30 backdrop-blur-[1px]"
            onClick={() => setMobileHistoryOpen(false)}
          />
          <div className="relative z-10 h-full">
            <ConversationSidebar
              conversations={allPluggyConversations}
              activeId={activeConversationId}
              onSelect={setActiveConversationId}
              onNewConversation={handleNewConversation}
              onDelete={(id) => void handleDeleteConversation(id)}
              onCloseMobile={() => setMobileHistoryOpen(false)}
              userEmail={user.email ?? null}
              {...(localMode ? {} : { onSignOut: () => void signOutAndReset(queryClient, navigate) })}
              isCloudMode
              dataSource="pluggy"
              pluggySummary={pluggySidebarSummary}
            />
          </div>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              aria-label="Abrir histórico de conversas"
              className="lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-expanded={sidebarOpen}
              aria-label={sidebarOpen ? "Recolher histórico" : "Expandir histórico"}
              className="hidden lg:inline-flex"
            >
              {sidebarOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
              <span>{sidebarOpen ? "Recolher histórico" : "Expandir histórico"}</span>
            </Button>
            <Link to="/chat" className={`flex min-w-0 items-center gap-2.5 ${sidebarOpen ? "lg:hidden" : ""}`}>
              <CompassMonogram size="sm" />
              <span className="truncate font-display text-base font-semibold sm:text-lg">Bússola Financeira</span>
            </Link>
          </div>
          {localMode ? (
            <span className="rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground">Modo local</span>
          ) : (
            <Button variant="outline" size="sm" onClick={() => void signOutAndReset(queryClient, navigate)}><LogOut />Sair</Button>
          )}
        </header>
        <nav aria-label="Áreas da Bússola" className="flex shrink-0 flex-wrap gap-2 border-b border-border bg-card px-4 py-2 sm:px-8">
          <Button asChild variant="ghost" size="sm"><Link to="/chat"><Compass />Explorar demonstração</Link></Button>
          <Button asChild variant="secondary" size="sm"><Link to="/connections" aria-current="page"><ShieldCheck />Minhas conexões</Link></Button>
        </nav>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-semibold">Minhas conexões</h1>
            {!connection && (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Conecte sua conta de teste na Pluggy Sandbox para consultar saldos e transações.</p>
            )}
          </div>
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
            <div className="flex flex-wrap items-center gap-2.5">
              {connection ? (
                <>
                  <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void runLimitedPolling()}><RefreshCw className={isPolling ? "animate-spin" : ""} />Atualizar</Button>
                  {["LOGIN_ERROR", "WAITING_USER_INPUT"].includes(connection.status) && (
                    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void handleConnect("update")}>{isPreparing ? <LoaderCircle className="animate-spin" /> : <Plug />}Reconectar</Button>
                  )}
                  <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => setConfirmDisconnectOpen(true)}><Unplug />Desconectar Sandbox</Button>
                </>
              ) : (
                <Button type="button" size="sm" disabled={busy} onClick={() => void handleConnect("create")}>{isPreparing ? <LoaderCircle className="animate-spin" /> : <Plug />}Conectar Sandbox</Button>
              )}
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
              <p className="text-sm leading-relaxed text-muted-foreground">Nenhuma conexão ainda. Ao continuar, o Pluggy Connect abrirá diretamente no conector Pluggy Bank Sandbox. Não pedimos suas credenciais nesta página.</p>
            )}
            {isFinalizing && <p role="status" className="mt-3 text-sm text-muted-foreground">Validando e associando a conexão à sua conta…</p>}
            {isPolling && <p role="status" className="mt-3 text-sm text-muted-foreground">Consultando a sincronização… tentativa {pollAttempt} de {MAX_POLL_ATTEMPTS}.</p>}
            {isDisconnecting && <p role="status" className="mt-3 text-sm text-muted-foreground">Excluindo o Item na Pluggy e limpando os dados sincronizados…</p>}
          </div>

          {actionNotice && (
            <div role="status" className="mt-4 rounded-xl border border-primary/25 bg-accent p-3 text-sm leading-relaxed text-accent-foreground">
              {actionNotice}
            </div>
          )}
          {(actionError || queryError) && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-money-debt-soft p-3 text-sm leading-relaxed text-money-debt">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{actionError ?? pluggyErrorMessage(queryError)}</span>
            </div>
          )}
          {connection?.lastError && <p role="alert" className="mt-3 text-sm text-money-debt">{connection.lastError}</p>}
        </section>

        {snapshot ? (
          <div className="mt-10 space-y-8">
            <section aria-labelledby="pluggy-accounts-title">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div><h2 id="pluggy-accounts-title" className="text-xl font-semibold">Contas</h2></div>

              </div>
              <PluggyAccounts accounts={snapshot.accounts} />
            </section>

            <section aria-label="Filtros dos gráficos e transações" className="rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
                  Conta
                  <select
                    value={filterAccountId}
                    onChange={(event) => setFilterAccountId(event.target.value)}
                    className="h-10 rounded-lg border border-input bg-background px-3 text-sm font-normal text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">Todas as contas</option>
                    {snapshot.accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
                  De
                  <input
                    type="date"
                    value={filterStartDate}
                    max={filterEndDate || undefined}
                    onChange={(event) => setFilterStartDate(event.target.value)}
                    className="h-10 rounded-lg border border-input bg-background px-3 text-sm font-normal text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
                  Até
                  <input
                    type="date"
                    value={filterEndDate}
                    min={filterStartDate || undefined}
                    onChange={(event) => setFilterEndDate(event.target.value)}
                    className="h-10 rounded-lg border border-input bg-background px-3 text-sm font-normal text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <p aria-live="polite" className="text-xs text-muted-foreground">
                  {filteredTransactions.length} de {snapshot.transactions.length} transações no recorte
                </p>
                {hasActiveDataFilters && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => {
                    setFilterAccountId("");
                    setFilterStartDate("");
                    setFilterEndDate("");
                  }}>Limpar filtros</Button>
                )}
              </div>
            </section>

            <PluggyDashboard accounts={filteredAccounts} transactions={filteredTransactions} />

            <section aria-labelledby="pluggy-transactions-title">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 id="pluggy-transactions-title" className="text-xl font-semibold">Transações</h2>
                <span className="text-xs text-muted-foreground">{filteredTransactions.length} registro(s)</span>
              </div>
              <PluggyTransactions title="Movimentações" transactions={filteredTransactions} accounts={filteredAccounts} collapsed />
            </section>
            <PluggyChatPanel
              conversations={allPluggyConversations}
              activeId={activeConversationId}
              isLoadingConversations={isLoadingConversations}
              composerTarget={chatDockElement}
              onActiveIdChange={setActiveConversationId}
              onConversationCreated={(conversation) => {
                setDraftConversation(conversation);
                setActiveConversationId(conversation.id);
              }}
              onConversationUpdated={(conversation) => {
                setDraftConversation((current) => current?.id === conversation.id ? conversation : current);
              }}
              onNewConversation={handleNewConversation}
              onDeleteConversation={(id) => void handleDeleteConversation(id)}
            />
          </div>
        ) : connection && !isPluggySyncing(connection.status) && !isLoading ? (
          <div className="mt-8 rounded-xl border border-compass-amber/40 bg-compass-amber-soft p-4 text-sm leading-relaxed text-compass-amber-foreground">
            As contas aparecem assim que a sincronização for concluída.
          </div>
        ) : null}
          </div>
        </main>
        <div
          ref={chatDockRef}
          className={snapshot ? "z-10 shrink-0 border-t border-border bg-card px-4 pt-3 pb-[env(safe-area-inset-bottom)] sm:px-8" : "hidden"}
        />
      </div>

      {connectToken && (
        <Suspense fallback={<p role="status" className="fixed inset-x-0 bottom-4 mx-auto w-fit rounded-lg bg-card px-4 py-2 text-sm shadow-lg">Abrindo o Pluggy Connect…</p>}>
          <PluggyConnect
            connectToken={connectToken}
            includeSandbox
            connectorIds={[PLUGGY_SANDBOX_CONNECTOR_ID]}
            selectedConnectorId={PLUGGY_SANDBOX_CONNECTOR_ID}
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

      <AlertDialog open={confirmDisconnectOpen} onOpenChange={(open) => { if (!isDisconnecting) setConfirmDisconnectOpen(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desconectar Sandbox da Pluggy?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Esta ação desconecta apenas a integração Pluggy Sandbox e não encerra sua sessão no app.</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>O Item e os dados associados serão apagados na Pluggy.</li>
                  <li>O vínculo da conexão e os dados sincronizados localmente serão removidos.</li>
                  <li>Todo o histórico de conversas da Pluggy (e suas mensagens) será apagado permanentemente. As conversas da demonstração Plaid não serão alteradas.</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDisconnecting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDisconnecting}
              onClick={(event) => {
                event.preventDefault();
                void handleDisconnect();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDisconnecting ? "Desconectando…" : "Desconectar Sandbox"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
