import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUp, MessageSquare, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createCloudConversation,
  deleteCloudConversation,
  fetchUserConversations,
} from "@/lib/bussola-cloud-storage";
import {
  createEmptyConversation,
  deriveConversationTitle,
  type Conversation,
} from "@/lib/bussola-storage";
import { askPluggyQuestion } from "@/lib/pluggy.functions";
import { pluggyErrorMessage } from "@/lib/pluggy";
import { CompassMonogram } from "./CompassMonogram";
import { ResponseBlocks } from "./ResponseBlocks";

const CONVERSATIONS_KEY = ["bussola", "conversations", "pluggy"] as const;
const SUGGESTIONS = [
  "Mostrar minhas contas Pluggy",
  "Consultar meus saldos Pluggy",
  "Resumir minhas movimentações Pluggy",
  "Mostrar todas as transações Pluggy",
  "Quanto gastei com alimentação?",
] as const;

export function PluggyChatPanel({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const askQuestion = useServerFn(askPluggyQuestion);
  const [activeId, setActiveId] = useState("");
  const [draft, setDraft] = useState<Conversation | null>(null);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const { data: stored = [], isLoading } = useQuery({
    queryKey: [...CONVERSATIONS_KEY, userId],
    queryFn: () => fetchUserConversations("pluggy"),
  });
  const conversations = draft ? [draft, ...stored] : stored;
  const active = conversations.find((conversation) => conversation.id === activeId) ?? conversations[0];

  useEffect(() => {
    if (active && active.id !== activeId) setActiveId(active.id);
  }, [active, activeId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [active?.messages.length, isSending]);

  function handleNew() {
    const fresh = createEmptyConversation("pluggy");
    setDraft(fresh);
    setActiveId(fresh.id);
    setError(null);
  }

  async function handleDelete() {
    if (!active) return;
    if (draft?.id === active.id) {
      setDraft(null);
      return;
    }
    try {
      await deleteCloudConversation(active.id);
      await queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
    } catch {
      setError("Não foi possível remover esta conversa.");
    }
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
        setDraft(null);
        setActiveId(conversation.id);
      }
      await askQuestion({ data: { conversationId: conversation.id, question } });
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
    <section aria-labelledby="pluggy-chat-title" className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-subtle px-4 py-3 sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 id="pluggy-chat-title" className="text-base font-semibold">Conversar com a Bússola</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Origem exclusiva: Pluggy Sandbox</p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          {conversations.length > 0 && (
            <label className="sr-only" htmlFor="pluggy-conversation">Conversa Pluggy</label>
          )}
          {conversations.length > 0 && (
            <select
              id="pluggy-conversation"
              value={active?.id ?? ""}
              onChange={(event) => setActiveId(event.target.value)}
              className="max-w-44 rounded-md border border-input bg-background px-2 py-2 text-xs text-foreground"
            >
              {conversations.map((conversation) => <option key={conversation.id} value={conversation.id}>{conversation.title}</option>)}
            </select>
          )}
          <Button type="button" variant="outline" size="sm" onClick={handleNew}><Plus />Nova</Button>
          {active && <Button type="button" variant="ghost" size="sm" onClick={() => void handleDelete()} aria-label="Remover conversa Pluggy"><Trash2 /></Button>}
        </div>
      </div>

      <div className="max-h-[32rem] min-h-64 overflow-y-auto px-4 py-5 sm:px-5">
        {isLoading ? (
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
                <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-border bg-background px-4 py-3">
                  <p className="text-sm leading-relaxed text-foreground">{message.content}</p>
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

      <div className="border-t border-border p-4 sm:px-5">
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
      </div>
    </section>
  );
}
