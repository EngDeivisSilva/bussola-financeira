import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { answerPluggyQuestion } from "./pluggy-engine";
import {
  assertPluggyItemOwnership,
  createConnectToken,
  createPluggyApiKey,
  fetchPluggyItem,
  fetchPluggySandboxItemsByUser,
  fetchPluggySnapshot,
  PluggyApiError,
  verifyAndDeleteOwnedPluggyItem,
} from "./pluggy.server";
import type { PluggyConnectionView, PluggySyncResult } from "./pluggy";

const LOCAL_USER_ID = "bussola-local-user";

function assertLocalRequest() {
  const request = getRequest();
  const hostname = request ? new URL(request.url).hostname : "";
  const isLoopback = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
  if (process.env["NODE_ENV"] !== "development" || process.env["VITE_LOCAL_PLUGGY_MODE"] !== "true" || !isLoopback) {
    throw new Error("O modo local Pluggy só pode ser usado durante o desenvolvimento neste computador.");
  }
}

async function loadLocalItem(itemId: string) {
  assertLocalRequest();
  const apiKey = await createPluggyApiKey();
  const item = await fetchPluggyItem(apiKey, itemId);
  assertPluggyItemOwnership(item, LOCAL_USER_ID);
  const checkedAt = new Date().toISOString();
  const connection: PluggyConnectionView = {
    id: item.id,
    institutionName: item.connector?.name ?? null,
    connectorId: item.connector?.id ?? null,
    environment: "sandbox",
    status: item.status,
    lastSyncedAt: item.status === "UPDATED" ? checkedAt : null,
    lastStatusCheckedAt: checkedAt,
    lastError: null,
  };
  const snapshot = item.status === "UPDATED" ? await fetchPluggySnapshot(apiKey, item, connection) : null;
  return { apiKey, item, result: { connection, snapshot } satisfies PluggySyncResult };
}

export const createLocalPluggyConnectToken = createServerFn({ method: "POST" })
  .inputValidator((input: { mode?: "create" | "update"; itemId?: string } | undefined) =>
    z.object({ mode: z.enum(["create", "update"]).default("create"), itemId: z.string().uuid().optional() }).parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    assertLocalRequest();
    const apiKey = await createPluggyApiKey();
    let itemId: string | undefined;
    let reusedExistingItem = false;
    if (data.mode === "update" && !data.itemId) {
      throw new Error("Nenhum Item local dispon?vel para reconectar.");
    }
    if (data.itemId) {
      try {
        const item = await fetchPluggyItem(apiKey, data.itemId);
        assertPluggyItemOwnership(item, LOCAL_USER_ID);
        itemId = item.id;
        reusedExistingItem = true;
      } catch (error) {
        if (data.mode === "update" || !(error instanceof PluggyApiError) || error.status !== 404) throw error;
      }
    }
    if (data.mode === "create" && !itemId) {
      const [recoveredItem] = await fetchPluggySandboxItemsByUser(apiKey, LOCAL_USER_ID, 2);
      if (recoveredItem) {
        const item = await fetchPluggyItem(apiKey, recoveredItem.id);
        assertPluggyItemOwnership(item, LOCAL_USER_ID);
        itemId = item.id;
        reusedExistingItem = true;
      }
    }
    return {
      connectToken: await createConnectToken(apiKey, LOCAL_USER_ID, itemId),
      reusedExistingItem,
      itemId: itemId ?? null,
    };
  });

export const completeLocalPluggyConnection = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ itemId: z.string().uuid(), expectedItemId: z.string().uuid().nullable().optional() }).parse(input))
  .handler(async ({ data }) => {
    if (data.expectedItemId && data.itemId !== data.expectedItemId) {
      throw new Error("A Pluggy retornou um Item diferente do que já estava vinculado. Mantive a conexão anterior salva.");
    }
    return (await loadLocalItem(data.itemId)).result;
  });

export const syncLocalPluggyConnection = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ itemId: z.string().uuid().nullable() }).parse(input ?? { itemId: null }))
  .handler(async ({ data }): Promise<PluggySyncResult> => {
    if (!data.itemId) {
      assertLocalRequest();
      return { connection: null, snapshot: null };
    }
    return (await loadLocalItem(data.itemId)).result;
  });

export const disconnectLocalPluggyConnection = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ itemId: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<PluggySyncResult> => {
    assertLocalRequest();
    const apiKey = await createPluggyApiKey();
    await verifyAndDeleteOwnedPluggyItem(apiKey, data.itemId, LOCAL_USER_ID);
    return { connection: null, snapshot: null };
  });

export const askLocalPluggyQuestion = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ itemId: z.string().uuid(), question: z.string().trim().min(1).max(500) }).parse(input))
  .handler(async ({ data }) => {
    const { result } = await loadLocalItem(data.itemId);
    if (!result.snapshot) throw new Error("A sincronização Pluggy ainda não foi concluída. Tente novamente em instantes.");
    return { reply: answerPluggyQuestion(data.question, result.snapshot) };
  });
