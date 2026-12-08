import type {
  PluggyAccount,
  PluggyConnectionView,
  PluggySnapshot,
  PluggyTransaction,
} from "./pluggy";

const PLUGGY_API_BASE = "https://api.pluggy.ai";

export interface PluggyItem {
  id: string;
  status: string;
  executionStatus?: string | null;
  clientUserId?: string | null;
  connector?: {
    id?: number;
    name?: string;
    isSandbox?: boolean;
  } | null;
}

interface RawAccount {
  id: string;
  itemId: string;
  name?: string | null;
  marketingName?: string | null;
  type?: string | null;
  subtype?: string | null;
  balance?: number | null;
  currencyCode?: string | null;
  bankData?: { closingBalance?: number | null } | null;
  creditData?: {
    availableCreditLimit?: number | null;
    creditLimit?: number | null;
  } | null;
}

interface RawTransaction {
  id: string;
  accountId: string;
  description?: string | null;
  descriptionRaw?: string | null;
  amount: number;
  currencyCode?: string | null;
  date: string;
  type?: string | null;
  status?: string | null;
  category?: string | null;
  operationType?: string | null;
}

interface Page<T> {
  results: T[];
  page?: number;
  totalPages?: number;
  next?: string | null;
}

export class PluggyConfigurationError extends Error {
  constructor() {
    super(
      "A configuração da Pluggy está pendente. Adicione PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET em Configurações do projeto → Segredos.",
    );
    this.name = "PluggyConfigurationError";
  }
}

export class PluggyOwnershipError extends Error {
  constructor() {
    super("Esta conexão não pertence à conta autenticada ou não é uma conexão Sandbox válida.");
    this.name = "PluggyOwnershipError";
  }
}

export class PluggyApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "PluggyApiError";
    this.status = status;
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function providerError(status: number, body: unknown): Error {
  const codeDescription =
    body && typeof body === "object" && "codeDescription" in body
      ? String((body as { codeDescription?: unknown }).codeDescription ?? "")
      : "";
  const suffix = codeDescription ? ` (${codeDescription})` : "";
  return new PluggyApiError(
    status,
    `A Pluggy não conseguiu concluir a consulta [${status}]${suffix}. Tente novamente.`,
  );
}

async function pluggyRequest<T>(
  path: string,
  options: { method?: "GET" | "POST" | "DELETE"; apiKey?: string; body?: unknown } = {},
): Promise<T> {
  const headers = new Headers({ Accept: "application/json" });
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.apiKey) headers.set("X-API-KEY", options.apiKey);

  const response = await fetch(`${PLUGGY_API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    const body = await readJson(response);
    throw providerError(response.status, body);
  }

  if (response.status === 204) return null as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

export async function createPluggyApiKey(): Promise<string> {
  const clientId = process.env["PLUGGY_CLIENT_ID"];
  const clientSecret = process.env["PLUGGY_CLIENT_SECRET"];
  if (!clientId || !clientSecret) throw new PluggyConfigurationError();

  const result = await pluggyRequest<{ apiKey?: string }>("/auth", {
    method: "POST",
    body: { clientId, clientSecret },
  });
  if (!result.apiKey) throw new Error("A Pluggy não retornou uma chave de acesso válida.");
  return result.apiKey;
}

export async function createConnectToken(
  apiKey: string,
  userId: string,
  existingItemId?: string,
): Promise<string> {
  const result = await pluggyRequest<{ accessToken?: string }>("/connect_token", {
    method: "POST",
    apiKey,
    body: {
      ...(existingItemId ? { itemId: existingItemId } : {}),
      options: { clientUserId: userId },
    },
  });
  if (!result.accessToken) throw new Error("A Pluggy não retornou o token necessário para abrir a conexão.");
  return result.accessToken;
}

export async function fetchPluggyItem(apiKey: string, itemId: string): Promise<PluggyItem> {
  return pluggyRequest<PluggyItem>(`/items/${encodeURIComponent(itemId)}`, { apiKey });
}

export async function fetchPluggySandboxItemsByUser(
  apiKey: string,
  clientUserId: string,
  connectorId: number,
): Promise<PluggyItem[]> {
  const items: PluggyItem[] = [];
  const visited = new Set<string>();
  let next: string | null = null;
  do {
    const path = next
      ? `/v2/items${next}`
      : `/v2/items?clientUserId=${encodeURIComponent(clientUserId)}&connectorId=${connectorId}`;
    let result: Page<PluggyItem>;
    try {
      result = await pluggyRequest<Page<PluggyItem>>(path, { apiKey });
    } catch (error) {
      if (error instanceof PluggyApiError && error.status === 403 && error.message.includes("LIST_ITEMS_FEATURE_NOT_ENABLED")) {
        return [];
      }
      throw error;
    }
    if (!Array.isArray(result.results)) throw new Error("A lista de conexões Pluggy veio incompleta.");
    items.push(...result.results);
    next = result.next ?? null;
    if (next) {
      if (!next.startsWith("?")) throw new Error("A Pluggy retornou um cursor de itens inválido.");
      if (visited.has(next)) throw new Error("A paginação de itens da Pluggy repetiu um cursor.");
      visited.add(next);
    }
  } while (next);
  return items.filter((item) => item.clientUserId === clientUserId && item.connector?.id === connectorId && item.connector.isSandbox === true);
}

export async function deletePluggyItem(apiKey: string, itemId: string): Promise<void> {
  await pluggyRequest<unknown>(`/items/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
    apiKey,
  });
}

export function assertPluggyItemOwnership(item: PluggyItem, userId: string): void {
  if (item.clientUserId !== userId || item.connector?.isSandbox !== true) {
    throw new PluggyOwnershipError();
  }
}

export async function verifyAndDeleteOwnedPluggyItem(
  apiKey: string,
  itemId: string,
  userId: string,
): Promise<{ deletedOnPluggy: boolean }> {
  let item: PluggyItem;
  try {
    item = await fetchPluggyItem(apiKey, itemId);
  } catch (error) {
    if (error instanceof PluggyApiError && error.status === 404) {
      return { deletedOnPluggy: false };
    }
    throw error;
  }

  assertPluggyItemOwnership(item, userId);

  try {
    await deletePluggyItem(apiKey, itemId);
    return { deletedOnPluggy: true };
  } catch (error) {
    if (error instanceof PluggyApiError && error.status === 404) {
      return { deletedOnPluggy: false };
    }
    throw error;
  }
}

function mapAccount(account: RawAccount): PluggyAccount {
  const isCredit = account.type === "CREDIT";
  return {
    id: account.id,
    name: account.marketingName || account.name || "Não informado",
    type: account.type || "Não informado",
    subtype: account.subtype || "Não informado",
    currencyCode: account.currencyCode || "Não informado",
    currentBalance: isCredit
      ? (account.balance ?? null)
      : (account.bankData?.closingBalance ?? account.balance ?? null),
    availableBalance: isCredit
      ? (account.creditData?.availableCreditLimit ?? null)
      : (account.balance ?? null),
    creditLimit: isCredit ? (account.creditData?.creditLimit ?? null) : null,
  };
}

async function fetchAccounts(apiKey: string, itemId: string): Promise<PluggyAccount[]> {
  const accounts: PluggyAccount[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const result = await pluggyRequest<Page<RawAccount>>(
      `/accounts?itemId=${encodeURIComponent(itemId)}&page=${page}&pageSize=500`,
      { apiKey },
    );
    if (!Array.isArray(result.results)) throw new Error("A resposta de contas da Pluggy veio incompleta.");
    accounts.push(...result.results.map(mapAccount));
    totalPages = Math.max(1, result.totalPages ?? 1);
    page += 1;
  } while (page <= totalPages);

  return accounts;
}

export function transactionPagePath(accountId: string, next?: string | null): string {
  if (!next) return `/v2/transactions?accountId=${encodeURIComponent(accountId)}`;
  if (!next.startsWith("?")) throw new Error("A Pluggy retornou um cursor de paginação inválido.");
  const params = new URLSearchParams(next);
  if (params.get("accountId") !== accountId) {
    throw new Error("A Pluggy retornou um cursor para uma conta diferente.");
  }
  return `/v2/transactions${next}`;
}

function mapTransaction(
  transaction: RawTransaction,
  account: PluggyAccount,
): PluggyTransaction {
  return {
    id: transaction.id,
    accountId: account.id,
    accountName: account.name,
    date: transaction.date,
    description: transaction.description || transaction.descriptionRaw || "Não informado",
    amount: transaction.amount,
    currencyCode: transaction.currencyCode || account.currencyCode,
    type: transaction.type ?? null,
    status: transaction.status ?? null,
    category: transaction.category?.trim() || null,
    operationType: transaction.operationType ?? null,
  };
}

async function fetchAccountTransactions(
  apiKey: string,
  account: PluggyAccount,
): Promise<PluggyTransaction[]> {
  const transactions: PluggyTransaction[] = [];
  const visitedCursors = new Set<string>();
  let next: string | null | undefined;

  do {
    const path = transactionPagePath(account.id, next);
    const result = await pluggyRequest<Page<RawTransaction>>(path, { apiKey });
    if (!Array.isArray(result.results)) {
      throw new Error("A resposta de transações da Pluggy veio incompleta.");
    }
    transactions.push(...result.results.map((transaction) => mapTransaction(transaction, account)));
    next = result.next ?? null;
    if (next) {
      if (visitedCursors.has(next)) throw new Error("A paginação da Pluggy repetiu um cursor.");
      visitedCursors.add(next);
    }
  } while (next);

  return transactions;
}

export async function fetchPluggySnapshot(
  apiKey: string,
  item: PluggyItem,
  connection: PluggyConnectionView,
): Promise<PluggySnapshot> {
  const accounts = await fetchAccounts(apiKey, item.id);
  const transactionsByAccount = await Promise.all(
    accounts.map((account) => fetchAccountTransactions(apiKey, account)),
  );
  const transactions = transactionsByAccount
    .flat()
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    connection,
    accounts,
    transactions,
    fetchedAt: new Date().toISOString(),
  };
}
