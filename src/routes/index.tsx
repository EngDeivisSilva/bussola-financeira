import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, ArrowUp, Compass, Menu, Plus, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { CompassMonogram } from "@/components/bussola/CompassMonogram";
import { ConversationSidebar } from "@/components/bussola/ConversationSidebar";
import { ResponseBlocks } from "@/components/bussola/ResponseBlocks";
import {
  INITIAL_GREETING,
  QUICK_SUGGESTIONS,
  SAMPLE_ACCOUNTS,
  SAMPLE_METADATA,
  SAMPLE_TRANSACTIONS,
} from "@/lib/bussola-data";
import { answerFinancialQuestion } from "@/lib/bussola-engine";
import {
  createEmptyConversation,
  deriveConversationTitle,
  loadConversations,
  saveConversations,
  type ChatMessage,
  type Conversation,
} from "@/lib/bussola-storage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bússola Financeira — Trilhe o caminho do seu dinheiro" },
      {
        name: "description",
        content:
          "Chat financeiro educacional com dados fictícios da First Platypus Bank (Plaid Sandbox). Consulte contas, saldos e transações em linguagem simples.",
      },
      { property: "og:title", content: "Bússola Financeira — Trilhe o caminho do seu dinheiro" },
      {
        property: "og:description",
        content:
          "Consulte contas, saldos e transações em linguagem simples com a Bússola. Demonstração com dados fictícios.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const MAX_MESSAGE_LENGTH = 500;

function Index() {
  const [conversations, setConversations] = useState<Conversation[]>(() => [
    createEmptyConversation(),
  ]);
  const [activeId, setActiveId] = useState<string>(() => conversations[0]?.id ?? "");
  const [hydrated, setHydrated] = useState(false);
  const [input, setInput] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const stored = loadConversations();
    if (stored.length > 0 && stored[0]) {
      setConversations(stored);
      setActiveId(stored[0].id);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveConversations(conversations);
  }, [conversations, hydrated]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
      }
    };
  }, []);

  const activeConversation =
    conversations.find((c) => c.id === activeId) ?? conversations[0];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages.length, isLoading]);

  function handleNewConversation() {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setIsLoading(false);
    setErrorMessage(null);
    const fresh = createEmptyConversation();
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setInput("");
    textareaRef.current?.focus();
  }

  function handleDeleteConversation(id: string) {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) {
        const fresh = createEmptyConversation();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId && next[0]) {
        setActiveId(next[0].id);
      }
      return next;
    });
  }

  function sendMessage(rawText: string) {
    if (isLoading) return;
    const trimmed = rawText.trim();
    if (!trimmed) {
      setErrorMessage("Digite uma pergunta ou toque em uma sugestão para começar.");
      return;
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setErrorMessage(
        `Sua mensagem passou de ${MAX_MESSAGE_LENGTH} caracteres. Tente resumir a pergunta.`,
      );
      return;
    }
    if (!activeConversation) return;

    setErrorMessage(null);
    setInput("");

    const targetConvId = activeConversation.id;
    const now = new Date().toISOString();
    const userMessage: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      content: trimmed,
      createdAt: now,
    };

    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== targetConvId) return conv;
        const isFirst = conv.messages.length === 0;
        return {
          ...conv,
          title: isFirst ? deriveConversationTitle(trimmed) : conv.title,
          updatedAt: now,
          messages: [...conv.messages, userMessage],
        };
      }),
    );

    setIsLoading(true);
    pendingTimerRef.current = window.setTimeout(() => {
      try {
        const reply = answerFinancialQuestion(trimmed);
        const replyNow = new Date().toISOString();
        const assistantMessage: ChatMessage = {
          id: `msg-a-${Date.now()}`,
          role: "assistant",
          content: reply.text,
          createdAt: replyNow,
          reply,
        };
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === targetConvId
              ? { ...conv, updatedAt: replyNow, messages: [...conv.messages, assistantMessage] }
              : conv,
          ),
        );
      } catch {
        setErrorMessage(
          "Não foi possível processar essa consulta na amostra local. Tente reformular a pergunta.",
        );
      } finally {
        setIsLoading(false);
        pendingTimerRef.current = null;
      }
    }, 320);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  const messages = activeConversation?.messages ?? [];
  const isEmpty = messages.length === 0;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <div className="hidden lg:block">
        <ConversationSidebar
          conversations={conversations}
          activeId={activeConversation?.id ?? ""}
          onSelect={setActiveId}
          onNewConversation={handleNewConversation}
          onDelete={handleDeleteConversation}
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
              onSelect={setActiveId}
              onNewConversation={handleNewConversation}
              onDelete={handleDeleteConversation}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card/90 px-4 py-3 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir histórico de conversas"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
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
            <span className="inline-flex items-center rounded-full border border-primary/20 bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground">
              Demonstração · Dados fictícios
            </span>
            <button
              type="button"
              onClick={handleNewConversation}
              aria-label="Iniciar nova conversa"
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted lg:hidden"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova
            </button>
          </div>
        </header>

        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-surface-subtle px-4 py-1.5 text-[11px] text-muted-foreground lg:hidden">
          <span className="font-medium text-compass-amber-foreground">Modo demonstração</span>
          <span>
            Ref. {SAMPLE_METADATA.referenceDate} · {SAMPLE_ACCOUNTS.length} contas ·{" "}
            {SAMPLE_TRANSACTIONS.length} transações
          </span>
        </div>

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
                    <button
                      key={suggestion}
                      type="button"
                      disabled={isLoading}
                      onClick={() => sendMessage(suggestion)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-left text-xs font-medium text-foreground shadow-2xs transition-all hover:border-primary/40 hover:bg-accent hover:text-accent-foreground disabled:opacity-50 sm:text-sm"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-compass-amber-foreground" />
                      {suggestion}
                    </button>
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
                              <button
                                key={sug}
                                type="button"
                                disabled={isLoading}
                                onClick={() => sendMessage(sug)}
                                className="rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
                              >
                                {sug}
                              </button>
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
                      Bússola consultando a amostra local...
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
                  if (errorMessage) setErrorMessage(null);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Pergunte sobre contas, saldos ou transações..."
                disabled={isLoading}
                className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-2.5 text-sm leading-snug text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isLoading}
                aria-label="Enviar mensagem"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span>Enter envia · Shift+Enter quebra linha</span>
              <span>
                Amostra local · {SAMPLE_METADATA.institutionName} ({SAMPLE_METADATA.dataSource})
              </span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
