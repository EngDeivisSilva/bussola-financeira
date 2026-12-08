import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUp, MessageSquare, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createCloudConversation, saveCloudExchange } from "@/lib/bussola-cloud-storage";
import { deriveConversationTitle, type ChatMessage, type Conversation } from "@/lib/bussola-storage";
import { askPluggyQuestion } from "@/lib/pluggy.functions";
import { askLocalPluggyQuestion } from "@/lib/pluggy.local.functions";
import { getLocalPluggyItemId } from "@/lib/pluggy-local-storage";
import { pluggyErrorMessage } from "@/lib/pluggy";
import { CompassMonogram } from "./CompassMonogram";
import { ResponseBlocks } from "./ResponseBlocks";

const CONVERSATIONS_KEY = ["bussola", "conversations", "pluggy"] as const;
const SUGGESTIONS = [
  "Consultar saldos por conta",
  "Resumir entradas e saídas confirmadas",
  "Ver minhas últimas 5 transações",
  "Mostrar movimentações da conta GOLD Conta Corrente",
  "Mostrar movimentações do cartão PLUGGY UNICLASS MASTERCARD BL",
] as const;

interface PluggyChatPanelProps {
  conversations: Conversation[];
  activeId: string;
  isLoadingConversations: boolean;
  composerTarget: HTMLElement | null;
  onActiveIdChange: (id: string) => void;
  onConversationCreated: (conversation: Conversation) => void;
  onConversationUpdated: (conversation: Conversation) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
}

export function PluggyChatPanel({
  conversations,
  activeId,
  isLoadingConversations,
  composerTarget,
  onActiveIdChange,
  onConversationCreated,
  onConversationUpdated,
  onNewConversation,
  onDeleteConversation,
}: PluggyChatPanelProps) {
  const queryClient = useQueryClient();
  const askQuestion = useServerFn(askPluggyQuestion);
  const askLocalQuestion = useServerFn(askLocalPluggyQuestion);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const active = conversations.find((conversation) => conversation.id === activeId) ?? conversations[0];
  const canDeleteActive = Boolean(active);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [active?.messages.length, isSending]);

  function handleNew() {
    onNewConversation();
    setError(null);
  }

  async function send(raw: string) {
    const question = raw.trim();
    if (!question || isSending) return;
    setError(null);
    setIsSending(true);
    try {
      let conversation = active;
      if (!conversation || conversation.id.startsWith("conv-")) {
        conversation = await createCloudConversation(deriveConversationTitle(question), "pluggy");
        onConversationCreated(conversation);
        onActiveIdChange(conversation.id);
      }
      if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") {
        const itemId = getLocalPluggyItemId();
        if (!itemId) throw new Error("Não encontrei a conexão Pluggy salva neste navegador. Reconecte a Sandbox.");
        const { reply } = await askLocalQuestion({ data: { itemId, question } });
        const saved = await saveCloudExchange({
          conversationId: conversation.id,
          userContent: question,
          assistantContent: reply.text,
          reply,
          ...(conversation.messages.length === 0 ? { newTitle: deriveConversationTitle(question) } : {}),
        });
        onConversationUpdated({
          ...conversation,
          title: conversation.messages.length === 0 ? deriveConversationTitle(question) : conversation.title,
          updatedAt: saved.assistantMessage.createdAt,
          messages: [...conversation.messages, saved.userMessage, saved.assistantMessage],
        });
      } else {
        const { reply } = await askQuestion({ data: { conversationId: conversation.id, question } });
        const now = new Date().toISOString();
        const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: question, createdAt: now };
        const assistantMessage: ChatMessage = { id: crypto.randomUUID(), role: "assistant", content: reply.text, reply, createdAt: now };
        onConversationUpdated({
          ...conversation,
          title: conversation.messages.length === 0 ? deriveConversationTitle(question) : conversation.title,
          updatedAt: now,
          messages: [...conversation.messages, userMessage, assistantMessage],
        });
      }
      setInput("");
      await queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
    } catch (cause) {
      setError(pluggyErrorMessage(cause));
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void send(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send(input);
    }
  }

  return (
    <section aria-labelledby="pluggy-chat-title" className="mt-10 space-y-5 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 id="pluggy-chat-title" className="text-base font-semibold">Conversar com a Bússola</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Origem exclusiva: Pluggy Sandbox</p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleNew}><Plus />Nova</Button>
          {active && canDeleteActive && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onDeleteConversation(active.id)} aria-label="Remover conversa Pluggy"><Trash2 /></Button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {isLoadingConversations ? (
          <p role="status" className="text-sm text-muted-foreground">Carregando conversas Pluggy…</p>
        ) : !active || active.messages.length === 0 ? (
          <div className="py-4 text-center">
            <CompassMonogram size="md" className="mx-auto" />
            <h3 className="mt-3 text-lg font-semibold">O que você quer entender nesta conexão?</h3>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">As respostas usam somente contas e transações retornadas pela Pluggy. A amostra Plaid não participa desta conversa.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((suggestion) => <Button key={suggestion} type="button" variant="outline" size="sm" disabled={isSending} onClick={() => void send(suggestion)}>{suggestion}</Button>)}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {active.messages.map((message) => message.role === "user" ? (
              <div key={message.id} className="flex justify-end"><p className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">{message.content}</p></div>
            ) : (
              <div key={message.id} className="flex items-start gap-3">
                <CompassMonogram size="sm" className="mt-1 shrink-0" />
                <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-3">
                  {!message.reply?.blocks.some((block) => block.type === "limitation" && block.detail === message.content) && (
                    <p className="text-sm leading-relaxed text-foreground">{message.content}</p>
                  )}
                  {message.reply && <ResponseBlocks blocks={message.reply.blocks} />}
                  {message.reply && <p className="mt-3 border-t border-border pt-2 text-[11px] text-muted-foreground">{message.reply.periodUsed} · {message.reply.recordSummary}</p>}
                </div>
              </div>
            ))}
            {isSending && <p role="status" className="text-sm text-muted-foreground">Bússola consultando somente os dados Pluggy…</p>}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {composerTarget && createPortal(
      <div className="mx-auto w-full max-w-3xl">
        {error && <p role="alert" className="mb-3 rounded-lg border border-destructive/30 bg-money-debt-soft px-3 py-2 text-xs leading-relaxed text-money-debt">{error}</p>}
        <form onSubmit={handleSubmit} className="flex items-end gap-2 rounded-xl border border-input bg-background p-2 focus-within:border-primary">
          <label htmlFor="pluggy-question" className="sr-only">Pergunta sobre sua conexão Pluggy</label>
          <textarea
            id="pluggy-question"
            rows={1}
            value={input}
            maxLength={500}
            disabled={isSending}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Pergunte sobre os dados Pluggy…"
            className="max-h-28 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <Button type="submit" size="icon" disabled={isSending || !input.trim()} aria-label="Enviar pergunta Pluggy"><ArrowUp /></Button>
        </form>
        <p className="mt-2 text-[11px] text-muted-foreground">Enter envia · Shift+Enter quebra linha</p>
      </div>, composerTarget)}
    </section>
  );
}
