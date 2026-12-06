import { afterEach, describe, expect, it, vi } from "vitest";
import { answerPluggyQuestion } from "@/lib/pluggy-engine";
import {
  assertPluggyItemOwnership,
  createConnectToken,
  PluggyOwnershipError,
  transactionPagePath,
  verifyAndDeleteOwnedPluggyItem,
} from "@/lib/pluggy.server";
import { PLUGGY_SANDBOX_CONNECTOR_ID, type PluggySnapshot } from "@/lib/pluggy";

const userId = "4fb8e1b7-8319-4f3c-a6f2-e6f2ea6ddb28";

function snapshot(): PluggySnapshot {
  return {
    connection: {
      id: "connection-1",
      institutionName: "Pluggy Bank Sandbox",
      connectorId: 200,
      environment: "sandbox",
      status: "UPDATED",
      lastSyncedAt: "2026-12-03T00:00:00.000Z",
      lastStatusCheckedAt: "2026-12-03T00:00:00.000Z",
      lastError: null,
    },
    accounts: [
      {
        id: "account-1",
        name: "Conta Sandbox",
        type: "BANK",
        subtype: "CHECKING_ACCOUNT",
        currencyCode: "BRL",
        currentBalance: 21544.6,
        availableBalance: 21544.6,
        creditLimit: null,
      },
    ],
    transactions: [
      {
        id: "transaction-1",
        accountId: "account-1",
        accountName: "Conta Sandbox",
        date: "2026-12-01T12:00:00.000Z",
        description: "KFC",
        amount: 50,
        currencyCode: "BRL",
        type: "DEBIT",
        status: "POSTED",
        category: null,
      },
    ],
    fetchedAt: "2026-12-03T00:00:00.000Z",
  };
}

describe("Pluggy Sandbox ownership", () => {
  it("accepts only an Item whose opaque clientUserId matches the session and whose connector is Sandbox", () => {
    expect(() => assertPluggyItemOwnership({ id: "item", status: "UPDATED", clientUserId: userId, connector: { isSandbox: true } }, userId)).not.toThrow();
  });

  it("rejects another user's Item even when it is Sandbox", () => {
    expect(() => assertPluggyItemOwnership({ id: "item", status: "UPDATED", clientUserId: "another-user", connector: { isSandbox: true } }, userId)).toThrow(PluggyOwnershipError);
  });

  it("rejects a live connector even when clientUserId matches", () => {
    expect(() => assertPluggyItemOwnership({ id: "item", status: "UPDATED", clientUserId: userId, connector: { isSandbox: false } }, userId)).toThrow(PluggyOwnershipError);
  });

  it("restricts the widget to the Pluggy Bank Sandbox connector id", () => {
    expect(PLUGGY_SANDBOX_CONNECTOR_ID).toBe(2);
  });

  it("creates connect tokens scoped to clientUserId without avoidDuplicates, and binds itemId only in update mode", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: "tok-create" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: "tok-update" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const createToken = await createConnectToken("api-key-test", userId);
    expect(createToken).toBe("tok-create");
    const createBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(createBody).toEqual({ options: { clientUserId: userId } });
    expect(createBody.options.avoidDuplicates).toBeUndefined();

    const updateToken = await createConnectToken("api-key-test", userId, "item-existing");
    expect(updateToken).toBe("tok-update");
    const updateBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(updateBody).toEqual({ itemId: "item-existing", options: { clientUserId: userId } });
    expect(updateBody.options.avoidDuplicates).toBeUndefined();

    vi.restoreAllMocks();
  });
});

describe("Pluggy Sandbox disconnect", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("verifies ownership and deletes the Item on Pluggy when owned and Sandbox", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: "item-1", status: "UPDATED", clientUserId: userId, connector: { id: 2, isSandbox: true } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const result = await verifyAndDeleteOwnedPluggyItem("api-key-test", "item-1", userId);
    expect(result.deletedOnPluggy).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[0]).toBe("https://api.pluggy.ai/items/item-1");
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe("DELETE");
  });

  it("refuses to delete an Item on Pluggy when ownership check fails", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ id: "item-1", status: "UPDATED", clientUserId: "other-user", connector: { id: 2, isSandbox: true } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await expect(verifyAndDeleteOwnedPluggyItem("api-key-test", "item-1", userId)).rejects.toThrow(PluggyOwnershipError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("succeeds gracefully when the Item was already removed on Pluggy (404)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ codeDescription: "Item not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await verifyAndDeleteOwnedPluggyItem("api-key-test", "item-1", userId);
    expect(result.deletedOnPluggy).toBe(false);
  });
});

describe("Pluggy transaction cursor", () => {
  it("uses GET /v2/transactions with accountId for the first page", () => {
    expect(transactionPagePath("account-1")).toBe("/v2/transactions?accountId=account-1");
  });

  it("appends the exact next cursor without dropping its filters", () => {
    expect(transactionPagePath("account-1", "?accountId=account-1&after=cursor%2B2")).toBe("/v2/transactions?accountId=account-1&after=cursor%2B2");
  });

  it("rejects a cursor that switches to another account", () => {
    expect(() => transactionPagePath("account-1", "?accountId=account-2&after=next")).toThrow("conta diferente");
  });
});

describe("Pluggy-only answers", () => {
  it("does not infer food spending from a merchant when Pluggy omitted category", () => {
    const reply = answerPluggyQuestion("Quanto gastei com alimentação?", snapshot());
    expect(reply.text).toContain("não trouxeram categoria");
    expect(reply.text).toContain("Não classifico estabelecimentos pelo nome");
    expect(reply.recordSummary).toContain("Pluggy Sandbox");
  });

  it("preserves Pluggy account values without borrowing Plaid sample accounts", () => {
    const reply = answerPluggyQuestion("Mostrar minhas contas Pluggy", snapshot());
    const block = reply.blocks[0];
    expect(block?.type).toBe("pluggy-accounts");
    if (block?.type !== "pluggy-accounts") throw new Error("Wrong block");
    expect(block.accounts).toHaveLength(1);
    expect(block.accounts[0]?.currentBalance).toBe(21544.6);
    expect(block.accounts[0]?.currencyCode).toBe("BRL");
  });
});
