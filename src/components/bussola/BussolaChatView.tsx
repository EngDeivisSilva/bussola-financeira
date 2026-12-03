import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { AlertCircle, ArrowUp, Compass, LogIn, LogOut, Menu, Plus, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  INITIAL_GREETING,
  QUICK_SUGGESTIONS,
  SAMPLE_ACCOUNTS,
  SAMPLE_METADATA,
  SAMPLE_TRANSACTIONS,
} from "@/lib/bussola-data";
import type { Conversation } from "@/lib/bussola-storage";
import { CompassMonogram } from "./CompassMonogram";
import { ConversationSidebar } from "./ConversationSidebar";
import { ResponseBlocks } from "./ResponseBlocks";

interface BussolaChatViewProps {
  conversations: Conversation[];
  activeId: string;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onSendMessage: (text: string) => void;
  isLoading: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  userEmail: string | null;
  onSignOut?: () => void;
  isCloudMode?: boolean;
}

export function BussolaChatView({
  conversations,
  activeId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onSendMessage,
  isLoading,
  errorMessage,
  onClearError,
  userEmail,
  onSignOut,
  isCloudMode = false,
}: BussolaChatViewProps) {
  const [input, setInput] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeConversation = conversations.find((c) => c.id === activeId) ?? conversations[0];
  const messages = activeConversation?.messages ?? [];
  const isEmpty = messages.length === 0;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isLoading]);

  function submitText(raw: string) {
    onSendMessage(raw);
    if (raw.trim().length > 0 && raw.trim().length <= 500 && !isLoading) {
      setInput("");
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submitText(input);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitText(input);
    }
  }

  function handleNew() {
    onNewConversation();
    setInput("");
    textareaRef.current?.focus();
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <div className="hidden lg:block">
        <ConversationSidebar
          conversations={conversations}
          activeId={activeConversation?.id ?? ""}
          onSelect={onSelectConversation}
          onNewConversation={handleNew}
          onDelete={onDeleteConversation}
          userEmail={userEmail}
          isCloudMode={isCloudMode}
          {...(onSignOut ? { onSignOut } : {})}
        />
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-foreground/30 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 h-full">
            <ConversationSidebar
              conversations={conversations}
              activeId={activeConversation?.id ?? ""}
              onSelect={onSelectConversation}
              onNewConversation={handleNew}
              onDelete={onDeleteConversation}
              onCloseMobile={() => setMobileMenuOpen(false)}
              userEmail={userEmail}
              isCloudMode={isCloudMode}
              {...(onSignOut ? { onSignOut } : {})}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card/90 px-4 py-3 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button variant="ghost"
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir histórico de conversas"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2 lg:hidden">
              <CompassMonogram size="sm" />
              <span className="truncate text-sm font-semibold text-foreground" style={{ fontFamily: "var(--font-display)" }}>
                {SAMPLE_METADATA.brand}
              </span>
            </div>
            <div className="hidden items-center gap-2 lg:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-compass-amber/40 bg-compass-amber-soft px-2.5 py-1 text-xs font-medium text-compass-amber-foreground">
                <Compass className="h-3.5 w-3.5" />
                Modo demonstração
              </span>
              <span className="text-xs text-muted-foreground">
                Ref. {SAMPLE_METADATA.referenceDate} · {SAMPLE_METADATA.institutionName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center rounded-full border border-primary/20 bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground sm:inline-flex">
              Demonstração · Dados fictícios
            </span>
            {userEmail ? (
              <>
                {!isCloudMode && (
                  <Link
                    to="/chat"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Minha conta
                  </Link>
                )}
                {onSignOut && (
                  <Button variant="ghost"
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sair
                  </Button>
                )}
              </>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <LogIn className="h-3.5 w-3.5" />
                Entrar
              </Link>
            )}
            <Button variant="ghost"
              type="button"
              onClick={handleNew}
              aria-label="Iniciar nova conversa"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted lg:hidden"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova
            </Button>
          </div>
        </header>

        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-surface-subtle px-4 py-1.5 text-[11px] text-muted-foreground lg:hidden">
          <span className="font-medium text-compass-amber-foreground">Demonstração · Dados fictícios</span>
          <span>
            Ref. {SAMPLE_METADATA.referenceDate} · {SAMPLE_ACCOUNTS.length} contas ·{" "}
            {SAMPLE_TRANSACTIONS.length} transações
          </span>
        </div>

        <nav aria-label="Áreas da Bússola" className="flex shrink-0 gap-2 border-b border-border bg-card px-4 py-2 sm:px-6">
          <Button asChild variant="secondary" size="sm"><Link to="/chat" activeOptions={{ exact: true }} aria-current="page"><Compass />Explorar demonstração</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link to="/connections"><ShieldCheck />Minhas conexões</Link></Button>
        </nav>

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto flex w-full max-w-3xl flex-col">
            {isEmpty ? (
              <section className="mx-auto my-auto flex w-full max-w-xl flex-col items-center py-6 text-center sm:py-12">
                <CompassMonogram size="lg" />
                <p className="mt-4 text-xs font-semibold tracking-wider text-compass-amber-foreground uppercase">
                  {SAMPLE_METADATA.tagline}
                </p>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                  {INITIAL_GREETING}
                </h1>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Estou consultando a amostra local de {SAMPLE_ACCOUNTS.length} contas e{" "}
                  {SAMPLE_TRANSACTIONS.length} transações da {SAMPLE_METADATA.institutionName} (
                  {SAMPLE_METADATA.dataSource}, ref. {SAMPLE_METADATA.referenceDate}).

                </p>

                <div className="mt-7 flex w-full flex-wrap justify-center gap-2">
                  {QUICK_SUGGESTIONS.map((suggestion) => (
                    <Button variant="ghost"
                      key={suggestion}
                      type="button"
                      disabled={isLoading}
                      onClick={() => submitText(suggestion)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-left text-xs font-medium text-foreground shadow-2xs transition-all hover:border-primary/40 hover:bg-accent hover:text-accent-foreground disabled:opacity-50 sm:text-sm"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-compass-amber-foreground" />
                      {suggestion}
                    </Button>
                  ))}
                </div>
              </section>
            ) : (
              <div className="space-y-5 pb-4">
                <div className="flex items-start gap-3">
                  <CompassMonogram size="sm" className="mt-0.5" />
                  <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3 text-sm text-foreground shadow-2xs">
                    {INITIAL_GREETING}
                  </div>
                </div>

                {messages.map((msg) =>
                  msg.role === "user" ? (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-primary-foreground shadow-2xs">
                        {msg.content}
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="flex items-start gap-3">
                      <CompassMonogram size="sm" className="mt-0.5" />
                      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3.5 shadow-2xs">
                        <p className="text-sm leading-relaxed text-foreground">{msg.content}</p>

                        {msg.reply && <ResponseBlocks blocks={msg.reply.blocks} />}

                        {msg.reply && (
                          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground">
                            <span>Período: {msg.reply.periodUsed}</span>
                            <span aria-hidden="true">·</span>
                            <span>{msg.reply.recordSummary}</span>
                          </div>
                        )}

                        {msg.reply?.followUps && msg.reply.followUps.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {msg.reply.followUps.map((sug) => (
                              <Button variant="ghost"
                                key={sug}
                                type="button"
                                disabled={isLoading}
                                onClick={() => submitText(sug)}
                                className="rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
                              >
                                {sug}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                )}

                {isLoading && (
                  <div role="status" className="flex items-start gap-3">
                    <CompassMonogram size="sm" className="mt-0.5 animate-pulse" />
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3 text-xs text-muted-foreground shadow-2xs">
                      <Compass className="h-3.5 w-3.5 animate-spin text-compass-amber-foreground" />
                      Bússola consultando os dados...
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </main>

        <footer className="shrink-0 border-t border-border bg-card px-4 pt-3 pb-3 sm:px-6">
          <div className="mx-auto w-full max-w-3xl">
            {errorMessage && (
              <div
                role="alert"
                className="mb-2 flex items-center gap-2 rounded-xl border border-destructive/30 bg-money-debt-soft px-3 py-2 text-xs text-money-debt"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="flex items-end gap-2 rounded-2xl border border-input bg-background p-2 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15"
            >
              <label htmlFor="bussola-input" className="sr-only">
                Escreva sua pergunta para a Bússola
              </label>
              <textarea
                id="bussola-input"
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (errorMessage) onClearError();
                }}
                onKeyDown={handleKeyDown}
                placeholder="Pergunte sobre contas, saldos ou transações..."
                disabled={isLoading}
                className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-sm leading-snug text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-60"
              />
              <Button variant="ghost"
                type="submit"
                disabled={isLoading}
                aria-label="Enviar mensagem"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span>Enter envia · Shift+Enter quebra linha</span>
              <span>
                {`Amostra local · ${SAMPLE_METADATA.institutionName} (${SAMPLE_METADATA.dataSource})`}
              </span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}