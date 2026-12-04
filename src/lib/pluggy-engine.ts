import { formatCurrency } from "./bussola-data";
import type { AssistantReply, ResponseBlock } from "./bussola-engine";
import {
  normalizePluggyText as normalize,
  pluggyCategoryLabel,
  requestedPluggyCategories,
} from "./pluggy-categories";
import {
  classifyPluggyTransaction,
  formatPluggyDate,
  type PluggySnapshot,
  type PluggyTransaction,
} from "./pluggy";

function periodLabel(transactions: readonly PluggyTransaction[]): string {
  const dates = transactions.map((transaction) => transaction.date.slice(0, 10)).sort();
  const first = dates[0];
  const last = dates.at(-1);
  if (!first || !last) return "Nenhum período disponível";
  return first === last
    ? formatPluggyDate(first)
    : `${formatPluggyDate(first)} a ${formatPluggyDate(last)}`;
}

export function pluggyTotals(transactions: readonly PluggyTransaction[]) {
  const currencies = new Map<string, { debit: number; credit: number }>();
  let debitCount = 0;
  let creditCount = 0;
  let pendingCount = 0;
  let unclassifiedCount = 0;
  let unknownStatusCount = 0;
  for (const transaction of transactions) {
    const direction = classifyPluggyTransaction(transaction);
    if (!direction) {
      unclassifiedCount += 1;
      continue;
    }
    if (transaction.status === "PENDING") {
      pendingCount += 1;
      continue;
    }
    if (transaction.status !== "POSTED") {
      unknownStatusCount += 1;
      continue;
    }
    const total = currencies.get(transaction.currencyCode) ?? { debit: 0, credit: 0 };
    // Absolute magnitude is only used in totals; the received amount stays unchanged.
    if (direction === "DEBIT") {
      total.debit += Math.abs(transaction.amount);
      debitCount += 1;
    } else {
      total.credit += Math.abs(transaction.amount);
      creditCount += 1;
    }
    currencies.set(transaction.currencyCode, total);
  }
  return {
    currencies,
    debitCount,
    creditCount,
    pendingCount,
    unclassifiedCount,
    unknownStatusCount,
  };
}

function totalLabel(transactions: readonly PluggyTransaction[], spendingOnly: boolean): string {
  const totals = pluggyTotals(transactions);
  const amounts = [...totals.currencies]
    .map(([currency, total]) =>
      spendingOnly
        ? `${formatCurrency(total.debit, currency)} em saídas confirmadas`
        : `${formatCurrency(total.debit, currency)} em saídas e ${formatCurrency(total.credit, currency)} em entradas confirmadas`,
    )
    .join(" · ");
  const counts = `${totals.debitCount} saída(s) confirmada(s)${spendingOnly ? "" : ` e ${totals.creditCount} entrada(s) confirmada(s)`}`;
  const exclusions = [
    totals.pendingCount ? `${totals.pendingCount} pendente(s) fora dos totais` : "",
    totals.unknownStatusCount
      ? `${totals.unknownStatusCount} registro(s) sem confirmação fora dos totais`
      : "",
    totals.unclassifiedCount
      ? `${totals.unclassifiedCount} registro(s): não foi possível classificar com segurança; fora dos totais`
      : "",
    spendingOnly && totals.creditCount
      ? `${totals.creditCount} entrada(s) não somada(s) como gastos`
      : "",
  ]
    .filter(Boolean)
    .join("; ");
  return `${amounts || "Nenhuma saída confirmada para totalizar"}; ${counts}${exclusions ? `; ${exclusions}` : ""}`;
}

function matchingTransactions(question: string, snapshot: PluggySnapshot): PluggyTransaction[] {
  const q = normalize(question);
  const accounts = snapshot.accounts.filter((account) => q.includes(normalize(account.name)));
  const dates = [...q.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)]
    .map((match) => `${match[3]}-${match[2]?.padStart(2, "0")}-${match[1]?.padStart(2, "0")}`)
    .sort();
  const start = dates[0];
  const end = dates.at(-1);
  const months = [
    "janeiro",
    "fevereiro",
    "marco",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
  ];
  const month = months.findIndex((name) => new RegExp(`\\b${name}\\b`).test(q));
  const year = q.match(/\b(20\d{2})\b/)?.[1];
  return snapshot.transactions
    .filter((transaction) => {
      const day = transaction.date.slice(0, 10);
      return (
        (!accounts.length || accounts.some((account) => account.id === transaction.accountId)) &&
        (!start || !end || (day >= start && day <= end)) &&
        (month < 0 || Number(day.slice(5, 7)) === month + 1) &&
        (!year || dates.length > 0 || day.startsWith(year))
      );
    })
    .map((transaction) => ({
      ...transaction,
      accountType:
        snapshot.accounts.find((account) => account.id === transaction.accountId)?.type ??
        "Não informado",
    }));
}

export function answerPluggyQuestion(
  question: string,
  snapshot: PluggySnapshot,
  now: Date = new Date(),
): AssistantReply {
  const q = normalize(question);
  const commonFollowUps = [
    "Mostrar minhas contas Pluggy",
    "Resumir minhas movimentações Pluggy",
    "Mostrar todas as transações Pluggy",
  ];
  const today = now.toISOString().slice(0, 10);
  const throughToday = /ate hoje|ate agora|gastos? de hoje/.test(q);
  const matched = matchingTransactions(question, snapshot);
  const transactions = throughToday
    ? matched.filter((transaction) => transaction.date.slice(0, 10) <= today)
    : matched;
  const syncDay = snapshot.connection.lastSyncedAt?.slice(0, 10);
  const reply = (
    text: string,
    blocks: ResponseBlock[],
    records: readonly PluggyTransaction[] = transactions,
    notesRecords: readonly PluggyTransaction[] = matched,
  ): AssistantReply => {
    const future = notesRecords.filter((transaction) => transaction.date.slice(0, 10) > today);
    const afterSync = notesRecords.filter(
      (transaction) => syncDay && transaction.date.slice(0, 10) > syncDay,
    );
    const dateNotes = [
      future.length
        ? `${future.length} registro(s) com data futura: ${periodLabel(future)}${throughToday ? `, excluído(s) dos gastos até hoje (${formatPluggyDate(today)})` : ", não tratado(s) como gasto passado"}.`
        : "",
      afterSync.length
        ? `${afterSync.length} registro(s) datado(s) de ${periodLabel(afterSync)}, depois da sincronização indicada de ${formatPluggyDate(syncDay)}; a data retornada foi preservada.`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    return {
      text: `${text}${records.some((transaction) => transaction.accountType === "CREDIT" && transaction.type === "CREDIT") ? " Lançamentos CREDIT no cartão foram mantidos como entradas, não como renda ou compras confirmadas; não é possível concluir pelo estabelecimento se são pagamentos ou estornos." : ""}${dateNotes ? ` ${dateNotes}` : ""}`,
      blocks,
      periodUsed: `${periodLabel(records)}${throughToday ? ` · Até hoje: ${formatPluggyDate(today)}` : ""}`,
      recordSummary: `Pluggy Sandbox · ${records.length} transação(ões) no recorte`,
      followUps: commonFollowUps,
    };
  };
  const limitation = (
    title: string,
    detail: string,
    records: readonly PluggyTransaction[] = transactions,
    notesRecords: readonly PluggyTransaction[] = matched,
  ) => reply(detail, [{ type: "limitation", title, detail }], records, notesRecords);

  if (/\b(pagar|transferir|contratar|investir)\b/.test(q)) {
    return limitation(
      "Somente consulta",
      "Esta conexão serve apenas para consultar os dados Sandbox. Não realizo pagamentos, transferências, contratação de crédito nem outras operações de escrita.",
    );
  }

  const requested = requestedPluggyCategories(
    question,
    matched.flatMap((transaction) => (transaction.category ? [transaction.category] : [])),
  );
  const spending = /gast|despes|quanto.*sai|total.*saida/.test(q);
  const allTransactions =
    /\b(todas|todos|completa|completo)\b/.test(q) && /transa|movimenta|extrato|lista/.test(q);
  const categoryIntent =
    requested.length > 0 || /\bcategorias?\b/.test(q) || (spending && /\b(com|em)\b/.test(q));
  const generalCategorySummary =
    /\bcategorias\b/.test(q) &&
    requested.length === 0 &&
    /resum|por categor|todas as categor/.test(q);

  if (categoryIntent && !generalCategorySummary && (requested.length > 0 || !allTransactions)) {
    if (!matched.some((transaction) => transaction.category)) {
      return limitation(
        "Categoria não informada",
        "As transações retornadas pela Pluggy neste recorte não trouxeram categoria. Não classifico estabelecimentos pelo nome nem uso a demonstração Plaid para completar essa resposta.",
      );
    }
    if (!requested.length)
      return limitation(
        "Categoria não identificada",
        "Não identifiquei com segurança a categoria solicitada. Informe o nome de uma categoria retornada pela Pluggy; não deduzi categorias pelos estabelecimentos.",
      );
    const selected = transactions.filter(
      (transaction) => transaction.category && requested.includes(normalize(transaction.category)),
    );
    if (!selected.length)
      return limitation(
        "Nenhuma categoria correspondente",
        "Nenhuma transação da categoria solicitada foi retornada para este recorte. Não usei outras categorias nem a demonstração Plaid para completar a resposta.",
        [],
        matched.filter(
          (transaction) =>
            transaction.category && requested.includes(normalize(transaction.category)),
        ),
      );
    const categories = [
      ...new Set(selected.map((transaction) => pluggyCategoryLabel(transaction.category))),
    ].join(" / ");
    return reply(
      `${categories}: ${totalLabel(selected, true)}. ${selected.length} transação(ões) analisada(s).`,
      [
        {
          type: "pluggy-transactions",
          title: categories,
          transactions: selected,
          collapsed: !allTransactions,
        },
      ],
      selected,
      matched.filter(
        (transaction) =>
          transaction.category && requested.includes(normalize(transaction.category)),
      ),
    );
  }

  if (
    /saldo|disponivel|divida|limite|contas?|cartao|cartoes/.test(q) &&
    !/transa|extrato|movimenta|gast|resum|despes/.test(q)
  ) {
    const matchedAccounts = snapshot.accounts.filter((account) =>
      q.includes(normalize(account.name)),
    );
    const accounts = matchedAccounts.length ? matchedAccounts : snapshot.accounts;
    return {
      text: "Estas são as contas retornadas pela conexão Pluggy Sandbox. Saldo atual, valor disponível, dívida e limite aparecem separadamente; campos ausentes ficam como “Não informado”.",
      blocks: [{ type: "pluggy-accounts", accounts }],
      periodUsed: `Consulta em ${formatPluggyDate(snapshot.fetchedAt)}`,
      recordSummary: `Pluggy Sandbox · ${accounts.length} contas`,
      followUps: commonFollowUps,
    };
  }

  if (
    /transa|extrato|movimenta|gast|saida|entrada|compra|recente|ultima|resum|despes|categor/.test(q)
  ) {
    if (!transactions.length)
      return limitation(
        "Nenhuma transação neste recorte",
        "A conexão Pluggy não retornou transações para o período ou conta solicitados. Não usei registros da demonstração Plaid como alternativa.",
      );
    if (allTransactions)
      return reply(
        `${transactions.length} transação(ões). ${totalLabel(transactions, false)}. Valores preservados como retornados pela Pluggy.`,
        [{ type: "pluggy-transactions", title: "Todas as transações do recorte", transactions }],
      );
    if (/recente|ultima/.test(q)) {
      const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
      return reply(
        `${recent.length} transação(ões) mais recente(s). ${totalLabel(recent, spending)}.`,
        [{ type: "pluggy-transactions", title: "Transações mais recentes", transactions: recent }],
        recent,
      );
    }
    const groups = new Map<string | null, PluggyTransaction[]>();
    for (const transaction of transactions)
      groups.set(transaction.category, [...(groups.get(transaction.category) ?? []), transaction]);
    return reply(
      `${totalLabel(transactions, spending)}. ${transactions.length} transação(ões) analisada(s). Transferências e pagamentos de fatura não significam consumo automaticamente.`,
      [
        {
          type: "pluggy-category-summary",
          items: [...groups].map(([category, items]) => ({
            category,
            summary: totalLabel(items, spending),
            count: items.length,
          })),
        },
        {
          type: "pluggy-transactions",
          title: "Detalhes do recorte",
          transactions,
          collapsed: true,
        },
      ],
    );
  }
  return limitation(
    "Pergunta fora dos dados disponíveis",
    "Posso responder sobre contas, saldos, disponibilidade, dívidas, limites, transações e categorias somente quando esses campos vierem da sua conexão Pluggy Sandbox.",
  );
}
