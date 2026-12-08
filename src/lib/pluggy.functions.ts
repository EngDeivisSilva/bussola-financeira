import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { answerPluggyQuestion } from "./pluggy-engine";
import {
  assertPluggyItemOwnership,
  createConnectToken,
  createPluggyApiKey,
  fetchPluggyItem,
  fetchPluggySandboxItemsByUser,
  fetchPluggySnapshot,
  verifyAndDeleteOwnedPluggyItem,
} from "./pluggy.server";
import {
  toPluggyConnectionView,
  type PluggyConnectionRowLike,
  type PluggySyncResult,
} from "./pluggy";
import { deriveConversationTitle } from "./bussola-storage";

type OwnedConnectionRow = PluggyConnectionRowLike & {
  user_id: string;
  item_id: string;
};

async function updateConnectionStatus(
  row: OwnedConnectionRow,
  status: string,
  synced: boolean,
  lastError: string | null = null,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  await supabaseAdmin
    .from("pluggy_connections")
    .update({
      status,
      last_status_checked_at: now,
      ...(synced ? { last_synced_at: now } : {}),
      last_error: lastError,
      updated_at: now,
    })
    .eq("id", row.id)
    .eq("user_id", row.user_id);
  return { ...row, status, last_status_checked_at: now, ...(synced ? { last_synced_at: now } : {}), last_error: lastError };
}

async function syncOwnedConnection(row: OwnedConnectionRow): Promise<PluggySyncResult> {
  const apiKey = await createPluggyApiKey();
  const item = await fetchPluggyItem(apiKey, row.item_id);
  assertPluggyItemOwnership(item, row.user_id);

  if (item.status !== "UPDATED") {
    const updated = await updateConnectionStatus(row, item.status, false);
    return { connection: toPluggyConnectionView(updated), snapshot: null };
  }

  const updated = await updateConnectionStatus(row, item.status, true);
  const connection = toPluggyConnectionView(updated);
  const snapshot = await fetchPluggySnapshot(apiKey, item, connection);
  return { connection, snapshot };
}

export const createPluggyConnectToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { mode?: "create" | "update" } | undefined) =>
    z
      .object({ mode: z.enum(["create", "update"]).default("create") })
      .parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { data: existing, error } = await context.supabase
      .from("pluggy_connections")
      .select("id, user_id, item_id, connector_id, institution_name, environment, status, last_synced_at, last_status_checked_at, last_error")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error("Não foi possível verificar sua conexão Pluggy atual.");

    if (data.mode === "create") {
      if (existing) {
        const apiKey = await createPluggyApiKey();
        const item = await fetchPluggyItem(apiKey, existing.item_id);
        assertPluggyItemOwnership(item, context.userId);
        const connectToken = await createConnectToken(apiKey, context.userId, item.id);
        return {
          alreadyConnected: true as const,
          connectToken,
          connection: toPluggyConnectionView(existing),
        };
      }
      const apiKey = await createPluggyApiKey();
      const [recoveredItem] = await fetchPluggySandboxItemsByUser(apiKey, context.userId, 2);
      const item = recoveredItem
        ? await fetchPluggyItem(apiKey, recoveredItem.id)
        : null;
      if (item) assertPluggyItemOwnership(item, context.userId);
      const connectToken = await createConnectToken(apiKey, context.userId, item?.id);
      return {
        alreadyConnected: item !== null,
        connectToken,
        connection: null,
      };
    }

    if (!existing) {
      throw new Error("Nenhuma conexão Pluggy Sandbox ativa para reconectar. Conecte uma nova Sandbox.");
    }
    const apiKey = await createPluggyApiKey();
    const item = await fetchPluggyItem(apiKey, existing.item_id);
    assertPluggyItemOwnership(item, context.userId);
    const connectToken = await createConnectToken(apiKey, context.userId, existing.item_id);
    return {
      alreadyConnected: true as const,
      connectToken,
      connection: toPluggyConnectionView(existing),
    };
  });

export const completePluggyConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ itemId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<PluggySyncResult> => {
    const apiKey = await createPluggyApiKey();
    const item = await fetchPluggyItem(apiKey, data.itemId);
    assertPluggyItemOwnership(item, context.userId);

    const { data: existing, error: existingError } = await context.supabase
      .from("pluggy_connections")
      .select("id, user_id, item_id, connector_id, institution_name, environment, status, last_synced_at, last_status_checked_at, last_error")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (existingError) throw new Error("Não foi possível verificar sua conexão Pluggy atual.");
    if (existing && existing.item_id !== item.id) {
      throw new Error("Você já possui uma conexão Pluggy Sandbox ativa. Atualize ou desconecte a atual antes de criar outro Item.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    const query = existing
      ? supabaseAdmin
          .from("pluggy_connections")
          .update({
            connector_id: item.connector?.id ?? null,
            institution_name: item.connector?.name ?? null,
            status: item.status,
            last_status_checked_at: now,
            last_error: null,
            updated_at: now,
          })
          .eq("id", existing.id)
          .eq("user_id", context.userId)
      : supabaseAdmin.from("pluggy_connections").insert({
          user_id: context.userId,
          item_id: item.id,
          connector_id: item.connector?.id ?? null,
          institution_name: item.connector?.name ?? null,
          environment: "sandbox",
          status: item.status,
          last_status_checked_at: now,
          last_error: null,
          updated_at: now,
        });

    const { data: saved, error } = await query
      .select("id, user_id, item_id, connector_id, institution_name, environment, status, last_synced_at, last_status_checked_at, last_error")
      .single();

    if (error || !saved) {
      if (error?.code === "23505") {
        throw new Error("Você já possui uma conexão Pluggy Sandbox ativa. Atualize ou desconecte a atual antes de criar outro Item.");
      }
      throw new Error("Não foi possível associar esta conexão à sua conta.");
    }
    return syncOwnedConnection(saved);
  });

export const getPluggyConnection = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PluggySyncResult> => {
    const { data, error } = await context.supabase
      .from("pluggy_connections")
      .select("id, user_id, item_id, connector_id, institution_name, environment, status, last_synced_at, last_status_checked_at, last_error")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error("Não foi possível ler o estado da sua conexão.");
    return { connection: data ? toPluggyConnectionView(data) : null, snapshot: null };
  });

export const syncPluggyConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PluggySyncResult> => {
    const { data, error } = await context.supabase
      .from("pluggy_connections")
      .select("id, user_id, item_id, connector_id, institution_name, environment, status, last_synced_at, last_status_checked_at, last_error")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error("Não foi possível localizar sua conexão Pluggy.");
    if (!data) return { connection: null, snapshot: null };
    return syncOwnedConnection(data);
  });

export const disconnectPluggyConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PluggySyncResult> => {
    const { data: connection, error } = await context.supabase
      .from("pluggy_connections")
      .select("id, user_id, item_id, connector_id, institution_name, environment, status, last_synced_at, last_status_checked_at, last_error")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error("Não foi possível localizar sua conexão Pluggy.");

    if (connection) {
      const apiKey = await createPluggyApiKey();
      await verifyAndDeleteOwnedPluggyItem(apiKey, connection.item_id, context.userId);

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: deleteConnectionError } = await supabaseAdmin
        .from("pluggy_connections")
        .delete()
        .eq("id", connection.id)
        .eq("user_id", context.userId);
      if (deleteConnectionError) {
        throw new Error("O Item foi removido na Pluggy, mas não foi possível limpar a conexão local.");
      }
    }

    const { error: deleteConversationsError } = await context.supabase
      .from("conversations")
      .delete()
      .eq("user_id", context.userId)
      .eq("data_source", "pluggy");
    if (deleteConversationsError) {
      throw new Error("A conexão foi encerrada, mas não foi possível apagar o histórico de conversas da Pluggy.");
    }

    return { connection: null, snapshot: null };
  });

export const askPluggyQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ conversationId: z.string().uuid(), question: z.string().trim().min(1).max(500) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: conversation, error: conversationError } = await context.supabase
      .from("conversations")
      .select("id, title, data_source")
      .eq("id", data.conversationId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (conversationError || !conversation) throw new Error("Conversa não encontrada.");
    if (conversation.data_source !== "pluggy") {
      throw new Error("Esta conversa pertence a outra fonte de dados e não pode consultar a Pluggy.");
    }

    const { data: connection, error: connectionError } = await context.supabase
      .from("pluggy_connections")
      .select("id, user_id, item_id, connector_id, institution_name, environment, status, last_synced_at, last_status_checked_at, last_error")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (connectionError || !connection) {
      throw new Error("Não há uma conexão Pluggy ativa para esta conversa. A demonstração Plaid não será usada como alternativa.");
    }

    const { snapshot } = await syncOwnedConnection(connection);
    if (!snapshot) {
      throw new Error("A sincronização Pluggy ainda não foi concluída. Atualize a conexão antes de perguntar; nenhum dado Plaid foi usado.");
    }

    const reply = answerPluggyQuestion(data.question, snapshot);
    const { error: userMessageError } = await context.supabase.from("chat_messages").insert({
      conversation_id: conversation.id,
      role: "user",
      content: data.question,
    });
    if (userMessageError) throw new Error("Não foi possível salvar sua pergunta.");

    const { error: assistantMessageError } = await context.supabase.from("chat_messages").insert({
      conversation_id: conversation.id,
      role: "assistant",
      content: reply.text,
      reply: reply as unknown as Json,
    });
    if (assistantMessageError) throw new Error("Não foi possível salvar a resposta da Bússola.");

    const now = new Date().toISOString();
    await context.supabase
      .from("conversations")
      .update({
        updated_at: now,
        ...(conversation.title === "Nova conversa" ? { title: deriveConversationTitle(data.question) } : {}),
      })
      .eq("id", conversation.id);
    return { reply };
  });
