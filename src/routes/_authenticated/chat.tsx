import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BussolaChatView } from "@/components/bussola/BussolaChatView";
import { signOutAndReset } from "@/lib/auth";
import {
  createCloudConversation,
  deleteCloudConversation,
  fetchUserConversations,
  saveCloudExchange,
} from "@/lib/bussola-cloud-storage";
import { answerFinancialQuestion } from "@/lib/bussola-engine";
import {
  createEmptyConversation,
  deriveConversationTitle,
  type Conversation,
} from "@/lib/bussola-storage";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({
    meta: [
      { title: "Minha Bússola — Bússola Financeira" },
      {
        name: "description",
        content:
          "Explore a demonstração local com dados fictícios da Plaid Sandbox na sua área protegida.",
      },
      { property: "og:title", content: "Minha Bússola — Bússola Financeira" },
      {
        property: "og:description",
        content: "Consulte saldos e transações da amostra local fictícia após entrar na sua conta.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthenticatedChatPage,
});

const MAX_MESSAGE_LENGTH = 500;
const CLOUD_CONVERSATIONS_KEY = ["bussola", "conversations"] as const;

function AuthenticatedChatPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [activeId, setActiveId] = useState<string>("");
  const [draftConversation, setDraftConversation] = useState<Conversation | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { data: cloudConversations = [], isLoading: isFetching } = useQuery({
    queryKey: [...CLOUD_CONVERSATIONS_KEY, user.id],
    queryFn: () => fetchUserConversations("plaid_demo"),
  });

  const allConversations: Conversation[] = draftConversation
    ? [draftConversation, ...cloudConversations]
    : cloudConversations.length > 0
      ? cloudConversations
      : [createEmptyConversation()];

  useEffect(() => {
    if (!activeId && allConversations[0]) {
      setActiveId(allConversations[0].id);
    } else if (activeId && !allConversations.some((c) => c.id === activeId) && allConversations[0]) {
      setActiveId(allConversations[0].id);
    }
  }, [activeId, allConversations]);

  function handleNewConversation() {
    const fresh = createEmptyConversation();
    setDraftConversation(fresh);
    setActiveId(fresh.id);
    setErrorMessage(null);
  }

  async function handleDeleteConversation(id: string) {
    if (draftConversation?.id === id) {
      setDraftConversation(null);
      return;
    }
    try {
      await deleteCloudConversation(id);
      await queryClient.invalidateQueries({ queryKey: CLOUD_CONVERSATIONS_KEY });
      toast.success("Conversa removida.");
    } catch {
      toast.error("Não foi possível remover a conversa.");
    }
  }

  async function handleSendMessage(rawText: string) {
    if (isSending) return;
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

    setErrorMessage(null);
    setIsSending(true);

    try {
      const reply = answerFinancialQuestion(trimmed);
      const current = allConversations.find((c) => c.id === activeId) ?? allConversations[0];
      const isPersisted = current ? cloudConversations.some((c) => c.id === current.id) : false;

      let conversationId: string;
      let newTitle: string | undefined;

      if (!current || !isPersisted) {
        const created = await createCloudConversation(deriveConversationTitle(trimmed));
        conversationId = created.id;
        setDraftConversation(null);
        setActiveId(created.id);
      } else {
        conversationId = current.id;
        if (current.messages.length === 0) {
          newTitle = deriveConversationTitle(trimmed);
        }
      }

      await saveCloudExchange({
        conversationId,
        userContent: trimmed,
        assistantContent: reply.text,
        reply,
        ...(newTitle ? { newTitle } : {}),
      });

      await queryClient.invalidateQueries({ queryKey: CLOUD_CONVERSATIONS_KEY });
    } catch {
      setErrorMessage("Não foi possível salvar a conversa na sua conta. Tente novamente.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleSignOut() {
    await signOutAndReset(queryClient, navigate);
  }

  return (
    <BussolaChatView
      conversations={allConversations}
      activeId={activeId}
      onSelectConversation={setActiveId}
      onNewConversation={handleNewConversation}
      onDeleteConversation={(id) => void handleDeleteConversation(id)}
      onSendMessage={(text) => void handleSendMessage(text)}
      isLoading={isSending || isFetching}
      errorMessage={errorMessage}
      onClearError={() => setErrorMessage(null)}
      userEmail={user.email ?? null}
      onSignOut={() => void handleSignOut()}
      isCloudMode
    />
  );
}