import { describe, expect, it, vi } from "vitest";
import { answerPluggyQuestion, pluggyTotals } from "@/lib/pluggy-engine";
import { pluggyCategoryLabel, requestedPluggyCategories } from "@/lib/pluggy-categories";
import {
  classifyPluggyTransaction,
  pluggyTransactionDirectionLabel,
  type PluggySnapshot,
  type PluggyTransaction,
} from "@/lib/pluggy";
import { fetchPluggySnapshot } from "@/lib/pluggy.server";

const now = new Date("2026-12-02T12:00:00Z");
function tx(
  id: string,
  category: string | null,
  amount: number,
  type: string | null = "DEBIT",
  accountType = "BANK",
): PluggyTransaction {
  return {
    id,
    accountId: accountType,
    accountName: accountType,
    accountType,
    category,
    amount,
    type,
    currencyCode: "BRL",
    status: "POSTED",
    date: "2026-12-01T03:00:00Z",
    description: id,
  };
}
function snapshot(transactions: PluggyTransaction[]): PluggySnapshot {
  return {
    connection: {
      id: "connection",
      institutionName: "Pluggy Bank",
      connectorId: 200,
      environment: "sandbox",
      status: "UPDATED",
      lastSyncedAt: "2026-12-02T12:00:00Z",
      lastStatusCheckedAt: null,
      lastError: null,
    },
    accounts: ["BANK", "CREDIT"].map((type) => ({
      id: type,
      name: type,
      type,
      subtype: type === "BANK" ? "CHECKING_ACCOUNT" : "CREDIT_CARD",
      currencyCode: "BRL",
      currentBalance: 0,
      availableBalance: 0,
      creditLimit: null,
    })),
    transactions,
    fetchedAt: now.toISOString(),
  };
}
const records = [
  tx("music-debit", "Music streaming", 21.9, "DEBIT", "CREDIT"),
  tx("music-credit", "Music streaming", -5, "CREDIT", "CREDIT"),
  tx("video-debit", "Video streaming", 55.9, "DEBIT", "CREDIT"),
  tx("housing", "Housing", -800),
];

describe("Pluggy category scope", () => {
  it("returns only music and sums only its confirmed outflows", () => {
    const result = answerPluggyQuestion(
      "Quanto gastei com serviços de música?",
      snapshot(records),
      now,
    );
    const block = result.blocks[0];
    if (block?.type !== "pluggy-transactions") throw new Error("Wrong category response");
    expect(block.transactions.map((item) => item.id)).toEqual(["music-debit", "music-credit"]);
    expect(result.text).toContain("21,90");
    expect(result.text).not.toContain("55,90");
    expect(result.recordSummary).toContain("2 transação");
    expect(result.periodUsed).toBe("01/12/2026");
  });
  it("filters a non-food category instead of returning all categories", () => {
    const result = answerPluggyQuestion("Quanto gastei com moradia?", snapshot(records), now);
    const block = result.blocks[0];
    if (block?.type !== "pluggy-transactions") throw new Error("Wrong category response");
    expect(block.transactions.map((item) => item.id)).toEqual(["housing"]);
  });
  it("does not fall back to all transactions for an unknown requested category", () => {
    const result = answerPluggyQuestion("Quanto gastei com animais?", snapshot(records), now);
    expect(result.blocks[0]?.type).toBe("limitation");
  });
  it("does not infer a food category from KFC", () => {
    const result = answerPluggyQuestion(
      "Quanto gastei com alimentação?",
      snapshot([tx("KFC", null, -50)]),
      now,
    );
    expect(result.blocks[0]?.type).toBe("limitation");
  });
  it("recognizes both original and Portuguese category names", () => {
    expect(requestedPluggyCategories("Quanto gastei em Music streaming?", [])).toEqual([
      "music streaming",
    ]);
    expect(requestedPluggyCategories("Quanto gastei em academias?", [])).toEqual([
      "gyms and fitness centers",
    ]);
  });
  it("preserves category filtering even when all transactions of that category are requested", () => {
    const result = answerPluggyQuestion(
      "Todas as transações de serviços de música",
      snapshot(records),
      now,
    );
    const block = result.blocks[0];
    if (block?.type !== "pluggy-transactions") throw new Error("Wrong category response");
    expect(block.transactions.map((item) => item.id)).toEqual(["music-debit", "music-credit"]);
  });
});

describe("Pluggy totals and direction", () => {
  it("uses DEBIT as outflow in a bank account despite a negative amount", () => {
    const record = tx("bank", "Housing", -800, "DEBIT");
    expect(classifyPluggyTransaction(record)).toBe("DEBIT");
    expect(pluggyTotals([record]).currencies.get("BRL")?.debit).toBe(800);
    expect(record.amount).toBe(-800);
  });
  it("uses DEBIT as outflow in a credit account with a positive amount", () => {
    expect(classifyPluggyTransaction(tx("card", "Music streaming", 21.9, "DEBIT", "CREDIT"))).toBe(
      "DEBIT",
    );
  });
  it("labels a card CREDIT as an unconfirmed payment or refund, never as income", () => {
    expect(pluggyTransactionDirectionLabel("CREDIT", "CREDIT")).toBe(
      "Crédito no cartão — pagamento ou estorno, origem não confirmada",
    );
  });
  it("preserves provider CREDIT for Spotify/Netflix/Smart Fit without inferring purchases", () => {
    const items = [
      tx("Spotify", "Music streaming", -21.9, "CREDIT", "CREDIT"),
      tx("Netflix", "Video streaming", -55.9, "CREDIT", "CREDIT"),
      tx("Smart Fit", "Gyms and fitness centers", -89.9, "CREDIT", "CREDIT"),
    ];
    const totals = pluggyTotals(items);
    expect(totals.debitCount).toBe(0);
    expect(totals.creditCount).toBe(3);
    expect(totals.currencies.get("BRL")?.credit).toBeCloseTo(167.7);
    expect(items.map((item) => item.amount)).toEqual([-21.9, -55.9, -89.9]);
  });
  it("excludes missing or contradictory types from spending totals", () => {
    const items = [tx("missing", "Housing", -100, null), tx("conflict", "Housing", 50, "DEBIT")];
    expect(pluggyTotals(items).unclassifiedCount).toBe(2);
    expect(pluggyTotals(items).debitCount).toBe(0);
  });
  it("keeps pending and unknown status out of confirmed spending", () => {
    const totals = pluggyTotals([
      tx("posted", "Housing", -800),
      { ...tx("pending", "Housing", -100), status: "PENDING" },
      { ...tx("unknown", "Housing", -50), status: null },
    ]);
    expect(totals.currencies.get("BRL")?.debit).toBe(800);
    expect(totals.pendingCount).toBe(1);
    expect(totals.unknownStatusCount).toBe(1);
  });
  it("never combines BRL with USD", () => {
    const totals = pluggyTotals([
      tx("brl", "Housing", -800),
      { ...tx("usd", "Housing", -10), currencyCode: "USD" },
    ]);
    expect(totals.currencies.get("BRL")?.debit).toBe(800);
    expect(totals.currencies.get("USD")?.debit).toBe(10);
  });
});

describe("Pluggy periods", () => {
  it("excludes 03/12/2026 from spending through 02/12 and flags a date after synchronization", () => {
    const future = { ...tx("future", "Housing", -100), date: "2026-12-03T03:00:00Z" };
    const result = answerPluggyQuestion(
      "Quanto gastei com moradia até hoje?",
      snapshot([tx("past", "Housing", -800), future]),
      now,
    );
    expect(result.text).toContain("800,00");
    expect(result.text).not.toContain("900,00");
    expect(result.text).toContain("03/12/2026");
    expect(result.text).toContain("excluído");
    expect(result.text).toContain("sincronização indicada de 02/12/2026");
    const block = result.blocks[0];
    if (block?.type !== "pluggy-transactions") throw new Error("Wrong category response");
    expect(block.transactions.map((item) => item.id)).toEqual(["past"]);
  });
  it("uses the real today rather than the last synchronization date", () => {
    const result = answerPluggyQuestion(
      "Quanto gastei com moradia até hoje?",
      snapshot([{ ...tx("dec3", "Housing", -100), date: "2026-12-03T03:00:00Z" }]),
      new Date("2026-12-04T12:00:00Z"),
    );
    expect(result.recordSummary).toContain("1 transação");
    expect(result.periodUsed).toContain("04/12/2026");
    expect(result.text).not.toContain("data futura");
    expect(result.text).toContain("depois da sincronização");
  });
  it("uses Brasília's current date instead of UTC near midnight", () => {
    const result = answerPluggyQuestion(
      "Quanto gastei com moradia até hoje?",
      snapshot([{ ...tx("dec3", "Housing", -100), date: "2026-12-03T03:00:00Z" }]),
      new Date("2026-12-04T02:00:00Z"),
    );
    expect(result.periodUsed).toContain("03/12/2026");
    expect(result.text).not.toContain("data futura");
  });
  it("includes the entire requested date range, not only its endpoints", () => {
    const result = answerPluggyQuestion(
      "Todas as transações de 01/11/2026 a 30/11/2026",
      snapshot(records.map((item) => ({ ...item, date: "2026-11-15T03:00:00Z" }))),
      now,
    );
    expect(result.recordSummary).toContain("4 transação");
    expect(result.periodUsed).toBe("15/11/2026");
  });
});

describe("Pluggy response intent", () => {
  const salaryRecords = [
    tx("salary-jun", "Salary", 8500, "CREDIT"),
    tx("salary-jul", "Salary", 8500, "CREDIT"),
    tx("salary-aug", "Salary", 8500, "CREDIT"),
    tx("salary-sep", "Salary", 8500, "CREDIT"),
    { ...tx("salary-oct", "Salary", 8500, "CREDIT"), date: "2026-10-30T03:00:00Z" },
    tx("salary-nov", "Salary", 8500, "CREDIT"),
  ].map((transaction, index) =>
    index === 4
      ? transaction
      : { ...transaction, date: `2026-${String(index + 6).padStart(2, "0")}-28T03:00:00Z` },
  );

  it("totals R$ 51.000,00 in 6 confirmed salary credits", () => {
    const result = answerPluggyQuestion("Quanto recebi de salário?", snapshot(salaryRecords), now);
    expect(result.text).toContain("R$ 51.000,00");
    expect(result.text).toContain("6 entradas confirmadas");
    expect(result.text).not.toContain("R$ 0,00 em saídas");
  });

  it("limits salary income to R$ 8.500,00 in 1 confirmed October 2026 credit", () => {
    const result = answerPluggyQuestion(
      "Quanto recebi de salário em outubro de 2026?",
      snapshot(salaryRecords),
      now,
    );
    expect(result.text).toContain("R$ 8.500,00");
    expect(result.text).toContain("1 entrada confirmada");
    expect(result.recordSummary).toContain("1 transação");
  });

  it("keeps 6 gym card credits separate from spending and income", () => {
    const gymRecords = Array.from({ length: 6 }, (_, index) =>
      tx(`gym-${index}`, "Gyms and fitness centers", -89.9, "CREDIT", "CREDIT"),
    );
    const result = answerPluggyQuestion("Quanto gastei com academias?", snapshot(gymRecords), now);
    expect(result.text).toContain("R$ 0,00 em saídas confirmadas");
    expect(result.text).toContain("0 saídas confirmadas");
    expect(result.text).toContain("6 créditos no cartão de R$ 89,90 cada");
    expect(result.text).toContain("R$ 539,40 em valores absolutos");
    expect(result.text).toContain("Não é possível confirmar esses registros como gastos");
    expect(result.text).not.toContain("6 entradas");
    const block = result.blocks[0];
    if (block?.type !== "pluggy-transactions") throw new Error("Wrong category response");
    expect(block.transactions).toHaveLength(6);
    expect(block.transactions.every((transaction) => transaction.amount === -89.9)).toBe(true);
  });

  it("does not count gym card credits as income", () => {
    const gymRecords = Array.from({ length: 6 }, (_, index) =>
      tx(`gym-income-${index}`, "Gyms and fitness centers", -89.9, "CREDIT", "CREDIT"),
    );
    const result = answerPluggyQuestion("Quanto recebi com academias?", snapshot(gymRecords), now);
    expect(result.text).toContain("R$ 0,00 em entradas bancárias confirmadas");
    expect(result.text).toContain("0 entradas confirmadas");
    expect(result.text).toContain("6 créditos no cartão");
    expect(result.text).toContain("não somados como gasto nem como renda");
  });

  it("shows separated totals for a neutral category question", () => {
    const result = answerPluggyQuestion(
      "Mostrar movimentações de moradia",
      snapshot([tx("rent", "Housing", -800, "DEBIT"), tx("refund", "Housing", 100, "CREDIT")]),
      now,
    );
    expect(result.text).toContain("R$ 800,00 em saídas");
    expect(result.text).toContain("R$ 100,00 em entradas bancárias");
  });

  it("does not silently choose spending or income when both intents appear", () => {
    const result = answerPluggyQuestion(
      "Quais foram os gastos e recebimentos de moradia?",
      snapshot([tx("rent", "Housing", -800, "DEBIT"), tx("refund", "Housing", 100, "CREDIT")]),
      now,
    );
    expect(result.text).toContain("R$ 800,00 em saídas");
    expect(result.text).toContain("R$ 100,00 em entradas bancárias");
  });

  it("preserves R$ 1.295,00 across 7 confirmed electricity debits", () => {
    const electricityRecords = Array.from({ length: 7 }, (_, index) => ({
      ...tx(`electricity-${index}`, "Electricity", -185, "DEBIT"),
      date: `2026-${String(index + 5).padStart(2, "0")}-10T03:00:00Z`,
    }));
    const result = answerPluggyQuestion(
      "Quanto gastei com energia elétrica?",
      snapshot(electricityRecords),
      now,
    );
    expect(result.text).toContain("R$ 1.295,00");
    expect(result.text).toContain("7 saídas confirmadas");
  });

  it("preserves one R$ 185,00 electricity debit in October 2026", () => {
    const electricityRecords = Array.from({ length: 7 }, (_, index) => ({
      ...tx(`electricity-${index}`, "Electricity", -185, "DEBIT"),
      date: `2026-${String(index + 5).padStart(2, "0")}-10T03:00:00Z`,
    }));
    const result = answerPluggyQuestion(
      "Quanto gastei com energia elétrica em outubro de 2026?",
      snapshot(electricityRecords),
      now,
    );
    expect(result.text).toContain("R$ 185,00");
    expect(result.text).toContain("1 saída confirmada");
    expect(result.recordSummary).toContain("1 transação");
  });
});

describe("Pluggy translations", () => {
  it.each([
    ["Music streaming", "Serviços de música"],
    ["Video streaming", "Serviços de vídeo"],
    ["Telecommunications", "Telecomunicações"],
    ["Electricity", "Energia elétrica"],
    ["Gyms and fitness centers", "Academias e atividades físicas"],
    ["Housing", "Moradia"],
    ["Salary", "Salário"],
    ["Credit card payment", "Pagamento de fatura do cartão"],
    ["Transfer - Bank Slip", "Transferência por boleto"],
  ])("translates %s without changing the original", (original, translated) => {
    expect(pluggyCategoryLabel(original)).toBe(translated);
  });
  it("does not invent a translation for an unknown category", () => {
    expect(pluggyCategoryLabel("Provider unknown")).toBe(
      "Categoria não informada (Provider unknown)",
    );
    expect(pluggyCategoryLabel(null)).toBe("Categoria não informada");
  });
});

it("maps actual provider amount/type/category without sign inversion", async () => {
  const provider = [
    {
      id: "spotify",
      accountId: "CREDIT",
      amount: -21.9,
      type: "CREDIT",
      category: "Music streaming",
      date: "2026-12-01T03:00:00Z",
      status: "POSTED",
      description: "SPOTIFY AB",
    },
  ];
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const path = String(input);
    return new Response(
      JSON.stringify(
        path.includes("/accounts?")
          ? {
              results: [
                {
                  id: "CREDIT",
                  itemId: "item",
                  name: "Cartão",
                  type: "CREDIT",
                  subtype: "CREDIT_CARD",
                  currencyCode: "BRL",
                  balance: -1084,
                },
              ],
              totalPages: 1,
            }
          : { results: provider, next: null },
      ),
      { status: 200 },
    );
  });
  try {
    const result = await fetchPluggySnapshot(
      "test-key",
      { id: "item", status: "UPDATED" },
      snapshot([]).connection,
    );
    expect(result.transactions[0]?.amount).toBe(-21.9);
    expect(result.transactions[0]?.type).toBe("CREDIT");
    expect(result.transactions[0]?.category).toBe("Music streaming");
  } finally {
    fetchMock.mockRestore();
  }
});
