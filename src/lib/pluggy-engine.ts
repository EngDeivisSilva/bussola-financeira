import { formatCurrency } from "./bussola-data";
import type { AssistantReply, ResponseBlock } from "./bussola-engine";
import {
  formatPluggyDate,
  type PluggyAccount,
  type PluggySnapshot,
  type PluggyTransaction,
} from "./pluggy";

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function periodLabel(transactions: readonly PluggyTransaction[]): string {
  if (transactions.length === 0) return "Nenhum período disponível";
  const dates = transactions.map((transaction) => transaction.date).sort();
  const first = dates[0];
  const last = dates.at(-1);
  if (!first || !last) return "Não informado";
  return first === last
    ? formatPluggyDate(first)
    : `${formatPluggyDate(first)} a ${formatPluggyDate(last)}`;
}

function totalsByCurrency(transactions: readonly PluggyTransaction[]): string {
  const totals = new Map<string, { debit: number; credit: number; pending: number }>();
  for (const transaction of transactions) {
    if (transaction.status === "PENDING") {
      const current = totals.get(transaction.currencyCode) ?? { debit: 0, credit: 0, pending: 0 };
      current.pending += 1;
      totals.set(transaction.currencyCode, current);
      continue;
    }
    if (transaction.status !== "POSTED") continue;
    const current = totals.get(transaction.currencyCode) ?? { debit: 0, credit: 0, pending: 0 };
    if (transaction.type === "DEBIT") current.debit = round(current.debit + Math.abs(transaction.amount));
    if (transaction.type === "CREDIT") current.credit = round(current.credit + Math.abs(transaction.amount));
    totals.set(transaction.currencyCode, current);
  }
  if (totals.size === 0) return "Não há valores confirmados para totalizar";
  return [...totals.entries()]
    .map(
      ([currency, total]) =>
        `${formatCurrency(total.debit, currency)} em saídas e ${formatCurrency(total.credit, currency)} em entradas confirmadas; ${total.pending} pendente(s) separada(s)`,
    )
    .join(" · ");
}

function limitation(
  title: string,
  detail: string,
  snapshot: PluggySnapshot,
  followUps: string[],
): AssistantReply {
  return {
    text: detail,
    blocks: [{ type: "limitation", title, detail }],
    periodUsed: periodLabel(snapshot.transactions),
    recordSummary: `Pluggy Sandbox · ${snapshot.accounts.length} contas · ${snapshot.transactions.length} transações`,
    followUps,
  };
}

function matchingTransactions(
  question: string,
  transactions: readonly PluggyTransaction[],
): readonly PluggyTransaction[] {
  const normalizedQuestion = normalize(question);
  const dateMatches = [...normalizedQuestion.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)];
  if (dateMatches.length === 0) return transactions;
  return transactions.filter((transaction) => {
    const formatted = formatPluggyDate(transaction.date);
    return dateMatches.some((match) => formatted === `${match[1]?.padStart(2, "0")}/${match[2]?.padStart(2, "0")}/${match[3]}`);
  });
}

export function answerPluggyQuestion(question: string, snapshot: PluggySnapshot): AssistantReply {
  const q = normalize(question);
  const accounts = snapshot.accounts;
  const transactions = matchingTransactions(question, snapshot.transactions);
  const commonFollowUps = ["Mostrar minhas contas Pluggy", "Ver minhas transações Pluggy"];
  const recordSummary = `Pluggy Sandbox · ${accounts.length} contas · ${transactions.length} transações no recorte`;
  const periodUsed = periodLabel(transactions);

  if (/\b(pix|pagar|transferir|transferencia|emprestimo|contratar credito|investir)\b/.test(q)) {
    return limitation(
      "Somente consulta",
      "Esta conexão serve apenas para consultar os dados Sandbox. Não realizo pagamentos, transferências, contratação de crédito nem outras operações de escrita.",
      snapshot,
      commonFollowUps,
    );
  }

  if (/\b(categoria|categorias|alimentacao|comida|restaurante|mercado|transporte|lazer|saude)\b/.test(q)) {
    const categorized = transactions.filter((transaction) => transaction.category !== null);
    if (categorized.length === 0) {
      return limitation(
        "Categoria não informada",
        "As transações retornadas pela Pluggy neste recorte não trouxeram categoria. Não classifico estabelecimentos pelo nome nem uso a demonstração Plaid para completar essa resposta.",
        snapshot,
        commonFollowUps,
      );
    }

    const wantsFood = /\b(alimentacao|comida|restaurante|mercado)\b/.test(q);
    const selected = wantsFood
      ? categorized.filter((transaction) => /aliment|food|restaurant|grocery|mercado/.test(normalize(transaction.category ?? "")))
      : categorized;
    if (selected.length === 0) {
      return limitation(
        "Nenhuma categoria correspondente",
        "A Pluggy retornou categorias, mas nenhuma corresponde ao recorte pedido. Não deduzi categorias pelos nomes dos estabelecimentos.",
        snapshot,
        commonFollowUps,
      );
    }

    const byCategory = new Map<string, PluggyTransaction[]>();
    for (const transaction of selected) {
      const category = transaction.category ?? "Não informado";
      byCategory.set(category, [...(byCategory.get(category) ?? []), transaction]);
    }
    const summary = [...byCategory.entries()]
      .map(([category, items]) => `${category}: ${items.length} transação(ões), ${totalsByCurrency(items)}`)
      .join(" · ");
    return {
      text: `Usei somente as categorias retornadas pela Pluggy. ${summary}.`,
      blocks: [{ type: "pluggy-transactions", title: "Transações com categoria informada", transactions: selected }],
      periodUsed,
      recordSummary,
      followUps: commonFollowUps,
    };
  }

  if (/\b(saldo|saldos|disponivel|divida|limite|conta|contas|cartao|cartoes)\b/.test(q) && !/\b(transac|extrato|movimentac)\b/.test(q)) {
    const matchedAccounts = accounts.filter((account) => q.includes(normalize(account.name)));
    const selectedAccounts = matchedAccounts.length > 0 ? matchedAccounts : accounts;
    const blocks: ResponseBlock[] = [{ type: "pluggy-accounts", accounts: selectedAccounts }];
    return {
      text: `Estas são as contas retornadas pela conexão Pluggy Sandbox. Saldo atual, valor disponível, dívida e limite aparecem separadamente; campos ausentes ficam como “Não informado”.`,
      blocks,
      periodUsed: `Consulta em ${formatPluggyDate(snapshot.fetchedAt)}`,
      recordSummary: `Pluggy Sandbox · ${selectedAccounts.length} contas`,
      followUps: ["Ver minhas transações Pluggy", "Resumir minhas movimentações Pluggy"],
    };
  }

  if (/\b(transac|extrato|movimentac|gasto|saida|entrada|compra|recente|recentes|ultimas|resum)\b/.test(q)) {
    if (transactions.length === 0) {
      return limitation(
        "Nenhuma transação neste recorte",
        "A conexão Pluggy não retornou transações para o período ou conta solicitados. Não usei registros da demonstração Plaid como alternativa.",
        snapshot,
        commonFollowUps,
      );
    }
    return {
      text: `Encontrei ${transactions.length} transação(ões) na conexão Pluggy Sandbox. ${totalsByCurrency(transactions)}. Valores e moedas foram preservados como retornados.`,
      blocks: [{ type: "pluggy-transactions", title: "Transações da conexão Pluggy", transactions }],
      periodUsed,
      recordSummary,
      followUps: commonFollowUps,
    };
  }

  return limitation(
    "Pergunta fora dos dados disponíveis",
    "Posso responder sobre contas, saldos, disponibilidade, dívidas, limites, transações e categorias somente quando esses campos vierem da sua conexão Pluggy Sandbox.",
    snapshot,
    commonFollowUps,
  );
}
