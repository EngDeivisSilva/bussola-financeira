import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { AssistantReply } from "./bussola-engine";
import { createEmptyConversation, loadConversations, saveConversations, type ChatMessage, type Conversation } from "./bussola-storage";
import { PLAID_DEMO_SOURCE, type ConversationDataSource } from "./pluggy";

export interface PlaidConnectionSummary {
  id: string;
  itemId: string;
  institutionId: string | null;
  institutionName: string | null;
  environment: string;
  status: string;
  lastSyncedAt: string | null;
}

function parseReply(raw: Json | null): AssistantReply | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate["text"] !== "string" || !Array.isArray(candidate["blocks"])) {
    return undefined;
  }
  return raw as unknown as AssistantReply;
}

export async function fetchUserConversations(
  dataSource: ConversationDataSource = PLAID_DEMO_SOURCE,
): Promise<Conversation[]> {
  if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") {
    return loadConversations().filter((conversation) => conversation.dataSource === dataSource)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  const { data: convRows, error: convError } = await supabase
    .from("conversations")
    .select("id, title, data_source, created_at, updated_at")
    .eq("data_source", dataSource)
    .order("updated_at", { ascending: false });

  if (convError) throw new Error(convError.message);
  if (!convRows || convRows.length === 0) return [];

  const convIds = convRows.map((c) => c.id);
  const { data: msgRows, error: msgError } = await supabase
    .from("chat_messages")
    .select("id, conversation_id, role, content, reply, created_at")
    .in("conversation_id", convIds)
    .order("created_at", { ascending: true });

  if (msgError) throw new Error(msgError.message);

  const byConv = new Map<string, ChatMessage[]>();
  for (const row of msgRows ?? []) {
    const list = byConv.get(row.conversation_id) ?? [];
    const reply = parseReply(row.reply);
    const msg: ChatMessage = {
      id: row.id,
      role: row.role === "assistant" ? "assistant" : "user",
      content: row.content,
      createdAt: row.created_at,
      ...(reply ? { reply } : {}),
    };
    list.push(msg);
    byConv.set(row.conversation_id, list);
  }

  return convRows.map((conv) => ({
    id: conv.id,
    title: conv.title,
    dataSource: conv.data_source === "pluggy" ? "pluggy" : "plaid_demo",
    createdAt: conv.created_at,
    updatedAt: conv.updated_at,
    messages: byConv.get(conv.id) ?? [],
  }));
}

export async function createCloudConversation(
  title = "Nova conversa",
  dataSource: ConversationDataSource = PLAID_DEMO_SOURCE,
): Promise<Conversation> {
  if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") {
    const conversation = { ...createEmptyConversation(dataSource), id: crypto.randomUUID(), title };
    saveConversations([conversation, ...loadConversations()]);
    return conversation;
  }
  const { data, error } = await supabase
    .from("conversations")
    .insert({ title, data_source: dataSource })
    .select("id, title, data_source, created_at, updated_at")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Não foi possível criar a conversa.");
  }

  return {
    id: data.id,
    title: data.title,
    dataSource: data.data_source === "pluggy" ? "pluggy" : "plaid_demo",
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    messages: [],
  };
}

export async function deleteCloudConversation(
  conversationId: string,
  dataSource?: ConversationDataSource,
): Promise<void> {
  if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") {
    saveConversations(loadConversations().filter((conversation) => conversation.id !== conversationId));
    return;
  }
  let query = supabase.from("conversations").delete().eq("id", conversationId);
  if (dataSource) {
    query = query.eq("data_source", dataSource);
  }
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function saveCloudExchange(params: {
  conversationId: string;
  userContent: string;
  assistantContent: string;
  reply: AssistantReply;
  newTitle?: string;
}): Promise<{ userMessage: ChatMessage; assistantMessage: ChatMessage }> {
  if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") {
    const conversations = loadConversations();
    const index = conversations.findIndex((conversation) => conversation.id === params.conversationId);
    if (index < 0) throw new Error("Conversa local não encontrada.");
    const now = new Date().toISOString();
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: params.userContent, createdAt: now };
    const assistantMessage: ChatMessage = { id: crypto.randomUUID(), role: "assistant", content: params.assistantContent, createdAt: now, reply: params.reply };
    const current = conversations[index]!;
    conversations[index] = {
      ...current,
      title: params.newTitle ?? (current.title === "Nova conversa" ? params.userContent.slice(0, 44) : current.title),
      updatedAt: now,
      messages: [...current.messages, userMessage, assistantMessage],
    };
    saveConversations(conversations);
    return { userMessage, assistantMessage };
  }
  const { data: userRow, error: userErr } = await supabase
    .from("chat_messages")
    .insert({
      conversation_id: params.conversationId,
      role: "user",
      content: params.userContent,
    })
    .select("id, role, content, created_at")
    .single();

  if (userErr || !userRow) {
    throw new Error(userErr?.message ?? "Não foi possível salvar sua mensagem.");
  }

  const { data: assistantRow, error: assistantErr } = await supabase
    .from("chat_messages")
    .insert({
      conversation_id: params.conversationId,
      role: "assistant",
      content: params.assistantContent,
      reply: params.reply as unknown as Json,
    })
    .select("id, role, content, reply, created_at")
    .single();

  if (assistantErr || !assistantRow) {
    throw new Error(assistantErr?.message ?? "Não foi possível salvar a resposta da Bússola.");
  }

  const updatePayload: { updated_at: string; title?: string } = {
    updated_at: assistantRow.created_at,
    ...(params.newTitle ? { title: params.newTitle } : {}),
  };
  await supabase.from("conversations").update(updatePayload).eq("id", params.conversationId);

  return {
    userMessage: {
      id: userRow.id,
      role: "user",
      content: userRow.content,
      createdAt: userRow.created_at,
    },
    assistantMessage: {
      id: assistantRow.id,
      role: "assistant",
      content: assistantRow.content,
      createdAt: assistantRow.created_at,
      reply: params.reply,
    },
  };
}

export async function fetchUserPlaidConnections(): Promise<PlaidConnectionSummary[]> {
  if (import.meta.env.DEV && import.meta.env["VITE_LOCAL_PLUGGY_MODE"] === "true") return [];
  const { data, error } = await supabase
    .from("plaid_connections")
    .select("id, item_id, institution_id, institution_name, environment, status, last_synced_at")
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    itemId: row.item_id,
    institutionId: row.institution_id,
    institutionName: row.institution_name,
    environment: row.environment,
    status: row.status,
    lastSyncedAt: row.last_synced_at,
  }));
}
