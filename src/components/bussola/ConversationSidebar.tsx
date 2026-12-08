import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { Compass, Lock, LogIn, LogOut, MessageSquare, Plug, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { SAMPLE_ACCOUNTS, SAMPLE_METADATA, SAMPLE_TRANSACTIONS } from "@/lib/bussola-data";
import { formatShortTime, type Conversation } from "@/lib/bussola-storage";
import { PLAID_DEMO_SOURCE, type ConversationDataSource } from "@/lib/pluggy";
import { cn } from "@/lib/utils";
import { CompassMonogram } from "./CompassMonogram";

export interface PluggySidebarSummary {
  institutionName: string | null;
  statusLabel: string | null;
  accountsCount: number;
  transactionsCount: number;
}

interface ConversationSidebarProps {
  conversations: Conversation[];
  activeId: string;
  onSelect: (id: string) => void;
  onNewConversation: () => void;
  onDelete: (id: string) => void;
  onCloseMobile?: () => void;
  userEmail?: string | null;
  onSignOut?: () => void;
  isCloudMode?: boolean;
  dataSource?: ConversationDataSource;
  pluggySummary?: PluggySidebarSummary | null;
}

export function ConversationSidebar({
  conversations,
  activeId,
  onSelect,
  onNewConversation,
  onDelete,
  onCloseMobile,
  userEmail,
  onSignOut,
  isCloudMode = false,
  dataSource = PLAID_DEMO_SOURCE,
  pluggySummary = null,
}: ConversationSidebarProps) {
  const isPluggy = dataSource === "pluggy";

  return (
    <aside className="flex h-full w-72 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-4 py-4">
        <div className="flex items-center gap-2.5">
          <CompassMonogram size="md" />
          <div className="min-w-0">
            <p className="truncate font-semibold tracking-tight text-foreground" style={{ fontFamily: "var(--font-display)" }}>
              {SAMPLE_METADATA.brand}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {SAMPLE_METADATA.tagline}
            </p>
          </div>
        </div>
        {onCloseMobile && (
          <Button variant="ghost"
            type="button"
            onClick={onCloseMobile}
            aria-label="Fechar histórico"
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground lg:hidden"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="p-3">
        <Button variant="ghost"
          type="button"
          onClick={() => {
            onNewConversation();
            onCloseMobile?.();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3.5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Nova conversa
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3">
        <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Histórico
        </p>
        <ul className="space-y-1">
          {isPluggy && conversations.length === 0 && (
            <li className="px-2.5 py-3 text-xs text-muted-foreground">Nenhuma conversa salva.</li>
          )}
          {conversations.map((conv) => {
            const isActive = conv.id === activeId;
            const userMsgCount = conv.messages.filter((m) => m.role === "user").length;
            return (
              <li key={conv.id} className="group relative flex items-center">
                <Button variant="ghost"
                  type="button"
                  onClick={() => {
                    onSelect(conv.id);
                    onCloseMobile?.();
                  }}
                  className={cn(
                    "flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 pr-8 text-left text-xs transition-colors",
                    isActive
                      ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60",
                  )}
                >
                  <MessageSquare
                    className={cn(
                      "mt-0.5 h-3.5 w-3.5 shrink-0",
                      isActive ? "text-primary" : "text-muted-foreground",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{conv.title}</span>
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">
                      {userMsgCount === 0
                        ? "Sem perguntas ainda"
                        : `${userMsgCount} ${userMsgCount === 1 ? "pergunta" : "perguntas"}`}{" "}
                      · {formatShortTime(conv.updatedAt)}
                    </span>
                  </span>
                </Button>
                {(conversations.length > 1 || isCloudMode || (isPluggy && !conv.id.startsWith("conv-"))) && (
                  <Button variant="ghost"
                    type="button"
                    onClick={() => onDelete(conv.id)}
                    aria-label={`Remover conversa ${conv.title}`}
                    title="Remover conversa"
                    className={cn(
                      "absolute right-1.5 rounded-md p-1 text-muted-foreground transition-colors hover:bg-background hover:text-destructive",
                      isCloudMode ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus:opacity-100",
                    )}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="border-t border-sidebar-border bg-card/60 p-3.5 text-[11px]">
        <div className="mb-3 rounded-xl border border-border bg-background/80 p-2.5">
          {userEmail ? (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate" title={userEmail}>
                  {userEmail}
                </span>
              </div>
              <p className="text-[10px] leading-snug text-muted-foreground">
                {isPluggy
                  ? "Histórico de conversas da conexão Pluggy."
                  : isCloudMode
                    ? "Histórico de conversas da demonstração local."
                    : "Sessão ativa. Abra sua área autenticada para salvar conversas na nuvem."}
              </p>
              <div className="flex items-center gap-1.5">
                {!isCloudMode && (
                  <Link
                    to="/chat"
                    onClick={onCloseMobile}
                    className="inline-flex flex-1 items-center justify-center rounded-lg bg-primary px-2 py-1.5 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    Área autenticada
                  </Link>
                )}
                {onSignOut && (
                  <Button variant="ghost"
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <LogOut className="h-3 w-3" />
                    Sair
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <Lock className="h-3.5 w-3.5 shrink-0 text-compass-amber-foreground" />
                <span>Acesso por conta</span>
              </div>
              <p className="text-[10px] leading-snug text-muted-foreground">
                Entre com email e senha para acessar a Bússola.
              </p>
              <Link
                to="/auth"
                onClick={onCloseMobile}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-accent px-2.5 py-1.5 text-[11px] font-medium text-accent-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <LogIn className="h-3 w-3" />
                Entrar ou criar conta
              </Link>
            </div>
          )}
        </div>

        {isPluggy ? (
          <>
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Plug className="h-3.5 w-3.5 text-primary" />
              <span>Pluggy Sandbox · dados fictícios</span>
            </div>
            <dl className="mt-2 space-y-1 text-muted-foreground">
              <div className="flex justify-between gap-2">
                <dt>Instituição</dt>
                <dd className="truncate font-medium text-foreground">
                  {pluggySummary?.institutionName ?? "Não conectada"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Origem</dt>
                <dd className="font-medium text-foreground">Pluggy Sandbox</dd>
              </div>
              {pluggySummary?.statusLabel && (
                <div className="flex justify-between gap-2">
                  <dt>Estado</dt>
                  <dd className="font-medium text-foreground">{pluggySummary.statusLabel}</dd>
                </div>
              )}
              {pluggySummary && (pluggySummary.accountsCount > 0 || pluggySummary.transactionsCount > 0) && (
                <div className="flex justify-between gap-2">
                  <dt>Registros</dt>
                  <dd className="font-medium text-foreground">
                    {pluggySummary.accountsCount} contas · {pluggySummary.transactionsCount} transações
                  </dd>
                </div>
              )}
            </dl>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Compass className="h-3.5 w-3.5 text-compass-amber-foreground" />
              <span>Amostra local · Demonstração</span>
            </div>
            <dl className="mt-2 space-y-1 text-muted-foreground">
              <div className="flex justify-between gap-2">
                <dt>Instituição</dt>
                <dd className="truncate font-medium text-foreground">
                  {SAMPLE_METADATA.institutionName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>ID / Origem</dt>
                <dd className="font-medium text-foreground">
                  {SAMPLE_METADATA.institutionId} · {SAMPLE_METADATA.dataSource}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Registros locais</dt>
                <dd className="font-medium text-foreground">
                  {SAMPLE_ACCOUNTS.length} contas · {SAMPLE_TRANSACTIONS.length} transações
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Referência</dt>
                <dd className="font-medium text-foreground">{SAMPLE_METADATA.referenceDate}</dd>
              </div>
            </dl>
          </>
        )}
      </div>
    </aside>
  );
}
