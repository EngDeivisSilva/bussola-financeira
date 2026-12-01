import { describe, expect, it } from "vitest";
import {
  SAMPLE_ACCOUNTS,
  SAMPLE_TRANSACTIONS,
  computeBalanceSummary,
  computeTransactionTotals,
  formatCurrency,
} from "@/lib/bussola-data";
import { answerFinancialQuestion } from "@/lib/bussola-engine";

describe("Bússola Financeira — regras da amostra local (Etapa 1)", () => {
  it("formata valores em USD como US$ 110,00 sem converter para reais e marca ausentes como Não informado", () => {
    expect(formatCurrency(110, "USD")).toBe("US$ 110,00");
    expect(formatCurrency(4084.83, "USD")).toBe("US$ 4.084,83");
    expect(formatCurrency(500, "USD", { signed: true })).toBe("US$ +500,00");
    expect(formatCurrency(null, "USD")).toBe("Não informado");
  });

  it("separa dinheiro disponível (US$ 300,00), dívidas (US$ 5.430,00) e limites de crédito (US$ 12.000,00)", () => {
    const summary = computeBalanceSummary(SAMPLE_ACCOUNTS);
    expect(summary.depositAvailableTotal).toBe(300);
    expect(summary.depositCurrentTotal).toBe(320);
    expect(summary.creditDebtTotal).toBe(5430);
    expect(summary.creditLimitTotal).toBe(12000);
    expect(summary.creditAvailableReportedTotal).toBe(4980);
    expect(summary.creditAccountsMissingAvailable).toEqual(["Plaid Credit Card"]);
  });

  it("soma exatamente US$ 3.584,83 nas 5 saídas confirmadas (500 + 6,33 + 500 + 2.078,50 + 500) e 0 pendentes", () => {
    const totals = computeTransactionTotals(SAMPLE_TRANSACTIONS);
    expect(totals.confirmedCount).toBe(5);
    expect(totals.pendingCount).toBe(0);
    expect(totals.confirmedOutflows).toBe(3584.83);
    expect(totals.confirmedInflows).toBe(0);
  });

  it("não inventa nem deduz categoria para alimentação (nem classifica KFC)", () => {
    const reply = answerFinancialQuestion("Quanto gastei com alimentação?");
    expect(reply.text.toLowerCase()).toContain("categoria");
    expect(reply.text).toContain("não classifico");
    expect(reply.blocks.some((b) => b.type === "limitation")).toBe(true);
    expect(reply.text).not.toContain("US$ 500,00 em alimentação");
  });

  it("responde sobre saldos separando disponível, dívida e limite e informando amostra local", () => {
    const reply = answerFinancialQuestion("Consultar meus saldos");
    expect(reply.text).toContain("US$ 300,00");
    expect(reply.text).toContain("US$ 5.430,00");
    expect(reply.text).toContain("US$ 12.000,00");
    expect(reply.recordSummary).toContain("Amostra local");
  });

  it("recusa operações bancárias de escrita como transferências e pagamentos", () => {
    const reply = answerFinancialQuestion("Quero fazer uma transferência Pix agora");
    expect(reply.text.toLowerCase()).toContain("não realiza pagamentos");
    expect(reply.blocks.some((b) => b.type === "limitation")).toBe(true);
  });

  it("responde corretamente ao resumo de movimentações com gráfico e total de US$ 3.584,83", () => {
    const reply = answerFinancialQuestion("Resumir minhas movimentações");
    expect(reply.text).toContain("US$ 3.584,83");
    expect(reply.blocks.some((b) => b.type === "account-chart")).toBe(true);
    expect(reply.blocks.some((b) => b.type === "transactions")).toBe(true);
  });
});