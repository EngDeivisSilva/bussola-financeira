export type AccountGroup = "deposit" | "credit";

export interface SampleAccount {
  id: string;
  name: string;
  typeLabel: string;
  group: AccountGroup;
  type: "depository" | "credit";
  subtype: string;
  currency: "USD";
  current_balance: number | null;
  available_balance: number | null;
  limit: number | null;
  currentBalance: number | null;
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
  samplePeriod: "06/09/2026 a 25/11/2026",
  codexFullAccountCount: 14,
  codexFullTransactionCount: 48,
  codexFullPeriod: "03/09/2026 a 01/12/2026",
} as const;

export const INITIAL_GREETING =
  "Olá! Sou a Bússola. O que você quer entender sobre suas finanças?";

export const QUICK_SUGGESTIONS: readonly string[] = [
  "Ver minhas \u00faltimas transa\u00e7\u00f5es",
  "Quanto gastei em novembro?",
  "Quais foram minhas entradas?",
  "Resumir minhas movimenta\u00e7\u00f5es",
  "Ver transa\u00e7\u00f5es de outubro",
];

export const SAMPLE_ACCOUNTS: readonly SampleAccount[] = [
  { id: "acc-checking", name: "Plaid Checking", type: "depository", subtype: "checking", current_balance: 110, available_balance: 100, limit: null, typeLabel: "corrente", group: "deposit", currency: "USD", currentBalance: 110, availableBalance: 100, creditLimit: null },
  { id: "acc-saving", name: "Plaid Saving", type: "depository", subtype: "savings", current_balance: 210, available_balance: 200, limit: null, typeLabel: "poupança", group: "deposit", currency: "USD", currentBalance: 210, availableBalance: 200, creditLimit: null },
  { id: "acc-credit", name: "Plaid Credit Card", type: "credit", subtype: "credit card", current_balance: 410, available_balance: null, limit: 2000, typeLabel: "cartão de crédito", group: "credit", currency: "USD", currentBalance: 410, availableBalance: null, creditLimit: 2000 },
  { id: "acc-business-credit", name: "Plaid Business Credit Card", type: "credit", subtype: "credit card", current_balance: 5020, available_balance: 4980, limit: 10000, typeLabel: "cartão de crédito", group: "credit", currency: "USD", currentBalance: 5020, availableBalance: 4980, creditLimit: 10000 },
  { id: "acc-money-market", name: "Plaid Money Market", type: "depository", subtype: "money market", current_balance: 43200, available_balance: 43200, limit: null, typeLabel: "mercado monet\u00e1rio", group: "deposit", currency: "USD", currentBalance: 43200, availableBalance: 43200, creditLimit: null },
  { id: "acc-cd", name: "Plaid CD", type: "depository", subtype: "cd", current_balance: 1000, available_balance: null, limit: null, typeLabel: "certificado de dep\u00f3sito", group: "deposit", currency: "USD", currentBalance: 1000, availableBalance: null, creditLimit: null },
];

export const SAMPLE_TRANSACTIONS: readonly SampleTransaction[] = [
  { id: "tx-1", date: "2026-11-25", dateLabel: "25/11/2026", merchant: "United Airlines", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-2", date: "2026-11-23", dateLabel: "23/11/2026", merchant: "Uber", amount: 6.33, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-3", date: "2026-11-20", dateLabel: "20/11/2026", merchant: "Tectra Inc", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-4", date: "2026-11-19", dateLabel: "19/11/2026", merchant: "AUTOMATIC PAYMENT - THANK", amount: 2078.5, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-5", date: "2026-11-19", dateLabel: "19/11/2026", merchant: "KFC", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-6", date: "2026-11-19", dateLabel: "19/11/2026", merchant: "Madison Bicycle Center", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-7", date: "2026-11-10", dateLabel: "10/11/2026", merchant: "CREDIT CARD 3333 PAYMENT *//", amount: 25, currency: "USD", accountId: "acc-saving", accountName: "Plaid Saving", pending: false, category: null },
  { id: "tx-8", date: "2026-11-10", dateLabel: "10/11/2026", merchant: "Uber", amount: 5.4, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-9", date: "2026-11-09", dateLabel: "09/11/2026", merchant: "ACH Electronic CreditGUSTO PAY 123456", amount: 5850, currency: "USD", accountId: "acc-money-market", accountName: "Plaid Money Market", pending: false, category: null },
  { id: "tx-10", date: "2026-11-09", dateLabel: "09/11/2026", merchant: "CD DEPOSIT .INITIAL.", amount: 1000, currency: "USD", accountId: "acc-cd", accountName: "Plaid CD", pending: false, category: null },
  { id: "tx-11", date: "2026-11-08", dateLabel: "08/11/2026", merchant: "Touchstone Climbing", amount: 78.5, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-12", date: "2026-11-08", dateLabel: "08/11/2026", merchant: "United Airlines", amount: -500, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-13", date: "2026-11-07", dateLabel: "07/11/2026", merchant: "McDonald's", amount: 12, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-14", date: "2026-11-07", dateLabel: "07/11/2026", merchant: "Starbucks", amount: 4.33, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-15", date: "2026-11-06", dateLabel: "06/11/2026", merchant: "FUN", amount: 89.4, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-16", date: "2026-11-05", dateLabel: "05/11/2026", merchant: "INTRST PYMNT", amount: -4.22, currency: "USD", accountId: "acc-saving", accountName: "Plaid Saving", pending: false, category: null },
  { id: "tx-17", date: "2026-10-26", dateLabel: "26/10/2026", merchant: "United Airlines", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-18", date: "2026-10-24", dateLabel: "24/10/2026", merchant: "Uber", amount: 6.33, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-19", date: "2026-10-21", dateLabel: "21/10/2026", merchant: "Tectra Inc", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-20", date: "2026-10-20", dateLabel: "20/10/2026", merchant: "AUTOMATIC PAYMENT - THANK", amount: 2078.5, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-21", date: "2026-10-20", dateLabel: "20/10/2026", merchant: "KFC", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-22", date: "2026-10-20", dateLabel: "20/10/2026", merchant: "Madison Bicycle Center", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-23", date: "2026-10-11", dateLabel: "11/10/2026", merchant: "CREDIT CARD 3333 PAYMENT *//", amount: 25, currency: "USD", accountId: "acc-saving", accountName: "Plaid Saving", pending: false, category: null },
  { id: "tx-24", date: "2026-10-11", dateLabel: "11/10/2026", merchant: "Uber", amount: 5.4, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-25", date: "2026-10-10", dateLabel: "10/10/2026", merchant: "ACH Electronic CreditGUSTO PAY 123456", amount: 5850, currency: "USD", accountId: "acc-money-market", accountName: "Plaid Money Market", pending: false, category: null },
  { id: "tx-26", date: "2026-10-10", dateLabel: "10/10/2026", merchant: "CD DEPOSIT .INITIAL.", amount: 1000, currency: "USD", accountId: "acc-cd", accountName: "Plaid CD", pending: false, category: null },
  { id: "tx-27", date: "2026-10-09", dateLabel: "09/10/2026", merchant: "Touchstone Climbing", amount: 78.5, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-28", date: "2026-10-09", dateLabel: "09/10/2026", merchant: "United Airlines", amount: -500, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-29", date: "2026-10-08", dateLabel: "08/10/2026", merchant: "McDonald's", amount: 12, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-30", date: "2026-10-08", dateLabel: "08/10/2026", merchant: "Starbucks", amount: 4.33, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-31", date: "2026-10-07", dateLabel: "07/10/2026", merchant: "FUN", amount: 89.4, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-32", date: "2026-10-06", dateLabel: "06/10/2026", merchant: "INTRST PYMNT", amount: -4.22, currency: "USD", accountId: "acc-saving", accountName: "Plaid Saving", pending: false, category: null },
  { id: "tx-33", date: "2026-09-26", dateLabel: "26/09/2026", merchant: "United Airlines", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-34", date: "2026-09-24", dateLabel: "24/09/2026", merchant: "Uber", amount: 6.33, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-35", date: "2026-09-21", dateLabel: "21/09/2026", merchant: "Tectra Inc", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-36", date: "2026-09-20", dateLabel: "20/09/2026", merchant: "AUTOMATIC PAYMENT - THANK", amount: 2078.5, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-37", date: "2026-09-20", dateLabel: "20/09/2026", merchant: "KFC", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-38", date: "2026-09-20", dateLabel: "20/09/2026", merchant: "Madison Bicycle Center", amount: 500, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-39", date: "2026-09-11", dateLabel: "11/09/2026", merchant: "CREDIT CARD 3333 PAYMENT *//", amount: 25, currency: "USD", accountId: "acc-saving", accountName: "Plaid Saving", pending: false, category: null },
  { id: "tx-40", date: "2026-09-11", dateLabel: "11/09/2026", merchant: "Uber", amount: 5.4, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-41", date: "2026-09-10", dateLabel: "10/09/2026", merchant: "ACH Electronic CreditGUSTO PAY 123456", amount: 5850, currency: "USD", accountId: "acc-money-market", accountName: "Plaid Money Market", pending: false, category: null },
  { id: "tx-42", date: "2026-09-10", dateLabel: "10/09/2026", merchant: "CD DEPOSIT .INITIAL.", amount: 1000, currency: "USD", accountId: "acc-cd", accountName: "Plaid CD", pending: false, category: null },
  { id: "tx-43", date: "2026-09-09", dateLabel: "09/09/2026", merchant: "Touchstone Climbing", amount: 78.5, currency: "USD", accountId: "acc-credit", accountName: "Plaid Credit Card", pending: false, category: null },
  { id: "tx-44", date: "2026-09-09", dateLabel: "09/09/2026", merchant: "United Airlines", amount: -500, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-45", date: "2026-09-08", dateLabel: "08/09/2026", merchant: "McDonald's", amount: 12, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-46", date: "2026-09-08", dateLabel: "08/09/2026", merchant: "Starbucks", amount: 4.33, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-47", date: "2026-09-07", dateLabel: "07/09/2026", merchant: "FUN", amount: 89.4, currency: "USD", accountId: "acc-checking", accountName: "Plaid Checking", pending: false, category: null },
  { id: "tx-48", date: "2026-09-06", dateLabel: "06/09/2026", merchant: "INTRST PYMNT", amount: -4.22, currency: "USD", accountId: "acc-saving", accountName: "Plaid Saving", pending: false, category: null },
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
      if (acc.currentBalance !== null) {
        depositCurrentTotal = roundCents(depositCurrentTotal + acc.currentBalance);
      }
      if (acc.availableBalance !== null) {
        depositAvailableTotal = roundCents(depositAvailableTotal + acc.availableBalance);
      }
    } else {
      if (acc.currentBalance !== null) {
        creditDebtTotal = roundCents(creditDebtTotal + acc.currentBalance);
      }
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
