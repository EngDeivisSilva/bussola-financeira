import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { BussolaChatView } from "@/components/bussola/BussolaChatView";
import { signOutAndReset, useAuthUser } from "@/lib/auth";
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
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: user } = useAuthUser();

  const [conversations, setConversations] = useState<Conversation[]>(() => [
    createEmptyConversation(),
  ]);
  const [activeId, setActiveId] = useState<string>(() => conversations[0]?.id ?? "");
  const [hydrated, setHydrated] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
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

  return (
    <BussolaChatView
      conversations={conversations}
      activeId={activeConversation?.id ?? ""}
      onSelectConversation={setActiveId}
      onNewConversation={handleNewConversation}
      onDeleteConversation={handleDeleteConversation}
      onSendMessage={sendMessage}
      isLoading={isLoading}
      errorMessage={errorMessage}
      onClearError={() => setErrorMessage(null)}
      userEmail={user?.email ?? null}
      onSignOut={() => void signOutAndReset(queryClient, navigate)}
    />
  );
}
