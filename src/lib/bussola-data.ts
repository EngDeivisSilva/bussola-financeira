export type AccountGroup = "deposit" | "credit";

export interface SampleAccount {
  id: string;
  name: string;
  typeLabel: "corrente" | "poupança" | "cartão de crédito";
  group: AccountGroup;
  currency: "USD";
  currentBalance: number;
  availableBalance: number | null;
  creditLimit: number | null;
}

export interface SampleTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  dateLabel: string; // DD/MM/YYYY
  merchant: string;
  amount: number; // Plaid convention: positive = outflow, negative = inflow
  currency: "USD";
  accountId: string;
  accountName: string;
  pending: boolean;
  category: string | null;
}

export const SAMPLE_METADATA = {
  brand: "Bússola Financeira",
  tagline: "Trilhe o caminho do seu dinheiro.",
  assistantName: "Bússola",
  institutionName: "First Platypus Bank",
  institutionId: "ins_109508",
  dataSource: "Plaid Sandbox",
  documentationSource: "Pluggy",
  referenceDate: "01/12/2026",
  samplePeriod: "19/11/2026 a 25/11/2026",
  codexFullAccountCount: 14,
  codexFullTransactionCount: 48,
  codexFullPeriod: "03/09/2026 a 01/12/2026",
} as const;

export const INITIAL_GREETING =
  "Olá! Sou a Bússola. O que você quer entender sobre suas finanças?";

export const QUICK_SUGGESTIONS: readonly string[] = [
  "Mostrar minhas contas",
  "Consultar meus saldos",
  "Ver minhas últimas transações",
  "Quanto gastei com alimentação?",
  "Resumir minhas movimentações",
];

export const SAMPLE_ACCOUNTS: readonly SampleAccount[] = [
  { id: "acc-checking", name: "Plaid Checking", typeLabel: "corrente", group: "deposit", currency: "USD", currentBalance: 110, availableBalance: 100, creditLimit: null },
  { id: "acc-saving", name: "Plaid Saving", typeLabel: "poupança", group: "deposit", currency: "USD", currentBalance: 210, availableBalance: 200, creditLimit: null },
  { id: "acc-credit", name: "Plaid Credit Card", typeLabel: "cartão de crédito", group: "credit", currency: "USD", currentBalance: 410, availableBalance: null, creditLimit: 2000 },
  { id: "acc-business-credit", name: "Plaid Business Credit Card", typeLabel: "cartão de crédito", group: "credit", currency: "USD", currentBalance: 5020, availableBalance: 4980, creditLimit: 10000 },
];

export const SAMPLE_TRANSACTIONS: readonly SampleTransaction[] = [
  { id: "tx-1", date: "2026-11-25", dateLabel: "25/11/2026", merchant: "United Airlines", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-2", date: "2026-11-23", dateLabel: "23/11/2026", merchant: "Uber", amount: 6.33, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-3", date: "2026-11-20", dateLabel: "20/11/2026", merchant: "Tectra Inc", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-4", date: "2026-11-19", dateLabel: "19/11/2026", merchant: "AUTOMATIC PAYMENT - THANK", amount: 2078.5, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-5", date: "2026-11-19", dateLabel: "19/11/2026", merchant: "KFC", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
];

const ptBrNumber = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(
  value: number | null | undefined,
  currency = "USD",
  options?: { signed?: boolean },
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "Não informado";
  }
  const prefix = currency === "USD" ? "US$" : currency === "BRL" ? "R$" : currency;
  const formatted = ptBrNumber.format(Math.abs(value));
  if (options?.signed) {
    if (value > 0) return `${prefix} +${formatted}`;
    if (value < 0) return `${prefix} -${formatted}`;
    return `${prefix} ${formatted}`;
  }
  return value < 0 ? `-${prefix} ${formatted}` : `${prefix} ${formatted}`;
}

export function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface BalanceSummary {
  depositAvailableTotal: number;
  depositCurrentTotal: number;
  creditDebtTotal: number;
  creditLimitTotal: number;
  creditAvailableReportedTotal: number;
  creditAccountsMissingAvailable: string[];
}

export function computeBalanceSummary(
  accounts: readonly SampleAccount[] = SAMPLE_ACCOUNTS,
): BalanceSummary {
  let depositAvailableTotal = 0;
  let depositCurrentTotal = 0;
  let creditDebtTotal = 0;
  let creditLimitTotal = 0;
  let creditAvailableReportedTotal = 0;
  const creditAccountsMissingAvailable: string[] = [];

  for (const acc of accounts) {
    if (acc.group === "deposit") {
      depositCurrentTotal = roundCents(depositCurrentTotal + acc.currentBalance);
      if (acc.availableBalance !== null) {
        depositAvailableTotal = roundCents(depositAvailableTotal + acc.availableBalance);
      }
    } else {
      creditDebtTotal = roundCents(creditDebtTotal + acc.currentBalance);
      if (acc.creditLimit !== null) {
        creditLimitTotal = roundCents(creditLimitTotal + acc.creditLimit);
      }
      if (acc.availableBalance !== null) {
        creditAvailableReportedTotal = roundCents(
          creditAvailableReportedTotal + acc.availableBalance,
        );
      } else {
        creditAccountsMissingAvailable.push(acc.name);
      }
    }
  }

  return {
    depositAvailableTotal,
    depositCurrentTotal,
    creditDebtTotal,
    creditLimitTotal,
    creditAvailableReportedTotal,
    creditAccountsMissingAvailable,
  };
}

export interface TransactionTotals {
  confirmedOutflows: number;
  confirmedInflows: number;
  confirmedCount: number;
  pendingOutflows: number;
  pendingInflows: number;
  pendingCount: number;
  periodLabel: string;
}

export function computeTransactionTotals(
  transactions: readonly SampleTransaction[] = SAMPLE_TRANSACTIONS,
): TransactionTotals {
  let confirmedOutflows = 0;
  let confirmedInflows = 0;
  let confirmedCount = 0;
  let pendingOutflows = 0;
  let pendingInflows = 0;
  let pendingCount = 0;

  for (const tx of transactions) {
    if (tx.pending) {
      pendingCount += 1;
      if (tx.amount >= 0) pendingOutflows = roundCents(pendingOutflows + tx.amount);
      else pendingInflows = roundCents(pendingInflows + Math.abs(tx.amount));
    } else {
      confirmedCount += 1;
      if (tx.amount >= 0) confirmedOutflows = roundCents(confirmedOutflows + tx.amount);
      else confirmedInflows = roundCents(confirmedInflows + Math.abs(tx.amount));
    }
  }

  let periodLabel = "Sem transações no recorte";
  if (transactions.length > 0) {
    const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (first && last) {
      periodLabel =
        first.dateLabel === last.dateLabel
          ? first.dateLabel
          : `${first.dateLabel} a ${last.dateLabel}`;
    }
  }

  return {
    confirmedOutflows,
    confirmedInflows,
    confirmedCount,
    pendingOutflows,
    pendingInflows,
    pendingCount,
    periodLabel,
  };
}