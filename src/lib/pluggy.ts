export const PLUGGY_SOURCE = "pluggy" as const;
export const PLAID_DEMO_SOURCE = "plaid_demo" as const;
export type ConversationDataSource = typeof PLUGGY_SOURCE | typeof PLAID_DEMO_SOURCE;
export const PLUGGY_SANDBOX_CONNECTOR_ID = 2;

export interface PluggyConnectionView {
  id: string;
  institutionName: string | null;
  connectorId: number | null;
  environment: "sandbox";
  status: string;
  lastSyncedAt: string | null;
  lastStatusCheckedAt: string | null;
  lastError: string | null;
}

export interface PluggyAccount {
  id: string;
  name: string;
  type: string;
  subtype: string;
  currencyCode: string;
  currentBalance: number | null;
  availableBalance: number | null;
  creditLimit: number | null;
}

export interface PluggyTransaction {
  id: string;
  accountId: string;
  accountName: string;
  date: string;
  description: string;
  amount: number;
  currencyCode: string;
  type: string | null;
  status: string | null;
  category: string | null;
  operationType?: string | null;
  accountType?: string;
}

export interface PluggySnapshot {
  connection: PluggyConnectionView;
  accounts: PluggyAccount[];
  transactions: PluggyTransaction[];
  fetchedAt: string;
}

export interface PluggySyncResult {
  connection: PluggyConnectionView | null;
  snapshot: PluggySnapshot | null;
}

export interface PluggyConnectionRowLike {
  id: string;
  institution_name: string | null;
  connector_id: number | null;
  environment: string;
  status: string;
  last_synced_at: string | null;
  last_status_checked_at: string | null;
  last_error: string | null;
}

export function toPluggyConnectionView(row: PluggyConnectionRowLike): PluggyConnectionView {
  return {
    id: row.id,
    institutionName: row.institution_name,
    connectorId: row.connector_id,
    environment: "sandbox",
    status: row.status,
    lastSyncedAt: row.last_synced_at,
    lastStatusCheckedAt: row.last_status_checked_at,
    lastError: row.last_error,
  };
}

export function isPluggySyncing(status: string | null | undefined): boolean {
  return status === "UPDATING" || status === "CREATED" || status === "syncing";
}

export function pluggyStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "UPDATED":
      return "Sincronização concluída";
    case "UPDATING":
    case "CREATED":
    case "syncing":
      return "Sincronização em andamento";
    case "LOGIN_ERROR":
      return "A instituição pediu novas credenciais";
    case "OUTDATED":
      return "A última sincronização não foi concluída";
    case "WAITING_USER_INPUT":
      return "A instituição precisa de uma confirmação";
    default:
      return status ? `Status: ${status}` : "Nenhuma conexão";
  }
}

export function pluggyAccountTypeLabel(account: Pick<PluggyAccount, "type" | "subtype">): string {
  if (account.subtype === "CHECKING_ACCOUNT") return "Conta corrente";
  if (account.subtype === "SAVINGS_ACCOUNT") return "Conta poupança";
  if (account.subtype === "CREDIT_CARD") return "Cartão de crédito";
  return account.subtype || account.type || "Não informado";
}

export function formatPluggyDate(value: string | null | undefined): string {
  if (!value) return "Não informado";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Não informado";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatPluggyDateTime(value: string | null | undefined): string {
  if (!value) return "Não informado";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Não informado";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export function pluggyTransactionStatusLabel(status: string | null): string {
  if (status === "POSTED") return "Confirmada";
  if (status === "PENDING") return "Pendente";
  return "Não informado";
}

export function classifyPluggyTransaction(
  transaction: Pick<PluggyTransaction, "type" | "amount" | "accountType">,
): "DEBIT" | "CREDIT" | null {
  if (
    !Number.isFinite(transaction.amount) ||
    (transaction.type !== "DEBIT" && transaction.type !== "CREDIT")
  )
    return null;
  // Pluggy normalizes type for both account kinds. The amount is never rewritten.
  // A known account's contradictory sign is flagged, not used to invent a type.
  if (
    transaction.amount !== 0 &&
    (transaction.accountType === "BANK" || transaction.accountType === "CREDIT")
  ) {
    const expectedPositive =
      transaction.accountType === "CREDIT"
        ? transaction.type === "DEBIT"
        : transaction.type === "CREDIT";
    if (transaction.amount > 0 !== expectedPositive) return null;
  }
  return transaction.type;
}

export function pluggyTransactionDirectionLabel(type: string | null, accountType?: string): string {
  if (type === "DEBIT") return accountType === "CREDIT" ? "Saída no cartão" : "Saída";
  if (type === "CREDIT")
    return accountType === "CREDIT"
      ? "Crédito no cartão — pagamento ou estorno, origem não confirmada"
      : "Entrada";
  return "Não foi possível classificar com segurança";
}

export function pluggyErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Não foi possível consultar a Pluggy. Tente novamente.";
}
