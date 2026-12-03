import type { AssistantReply } from "./bussola-engine";
import { PLAID_DEMO_SOURCE, type ConversationDataSource } from "./pluggy";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  reply?: AssistantReply;
}

export interface Conversation {
  id: string;
  title: string;
  dataSource: ConversationDataSource;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

const STORAGE_KEY = "bussola-financeira:conversations:v1";

export function createEmptyConversation(
  dataSource: ConversationDataSource = PLAID_DEMO_SOURCE,
): Conversation {
  const now = new Date().toISOString();
  return {
    id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: "Nova conversa",
    dataSource,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function deriveConversationTitle(firstUserMessage: string): string {
  const trimmed = firstUserMessage.trim().replace(/\s+/g, " ");
  if (trimmed.length <= 44) return trimmed;
  return `${trimmed.slice(0, 41)}...`;
}

export function loadConversations(): Conversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Conversation =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Conversation).id === "string" &&
        typeof (item as Conversation).title === "string" &&
        Array.isArray((item as Conversation).messages),
    );
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function formatShortTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}