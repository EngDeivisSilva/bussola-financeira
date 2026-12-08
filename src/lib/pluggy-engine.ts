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

const OTHER_INSTITUTIONS = [
  "plaid",
  "nubank",
  "nu bank",
  "itau",
  "bradesco",
  "santander",
  "banco do brasil",
  "caixa economica",
  "banco inter",
  "c6 bank",
  "btg",
  "banco original",
  "neon",
  "banco next",
  "safra",
  "sicoob",
  "sicredi",
  "picpay",
  "mercado pago",
  "pagbank",
  "stone",
  "xp investimentos",
  "wise",
  "revolut",
  "chase",
  "wells fargo",
  "bank of america",
  "capital one",
] as const;

function asksOutsidePluggy(question: string): boolean {
  if (OTHER_INSTITUTIONS.some((institution) =>
    new RegExp(`(?:^|[^a-z0-9])${institution}(?:$|[^a-z0-9])`).test(question),
  )) return true;

  if (/\b(?:outra instituicao|outro banco|instituicao diferente|banco diferente)\b/.test(question)) return true;

  const namedInstitution = question.match(/\b(?:no|na|do|da|em)\s+(?:banco|instituicao)\s+([a-z][a-z0-9 ]{1,35})/);
  return Boolean(namedInstitution?.[1] && !namedInstitution[1].includes("pluggy"));
}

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

type TotalMode = "spending" | "income" | "all";

function absoluteTotalsByCurrency(transactions: readonly PluggyTransaction[]) {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    totals.set(
      transaction.currencyCode,
      (totals.get(transaction.currencyCode) ?? 0) + Math.abs(transaction.amount),
    );
  }
  return totals;
}

function isCardBillPayment(transaction: PluggyTransaction): boolean {
  const operation = normalize(transaction.operationType ?? "");
  const category = normalize(transaction.category ?? "");
  const description = normalize(transaction.description ?? "");
  return operation.includes("pagamento_fatura") ||
    category.includes("credit card payment") ||
    category.includes("pagamento de fatura") ||
    category.includes("pagamento da fatura") ||
    description.includes("pagamento de fatura") ||
    description.includes("pagamento da fatura");
}

function cardMovementContext(transactions: readonly PluggyTransaction[]): string {
  const billPayments = transactions.filter(
    (transaction) => transaction.status === "POSTED" &&
      transaction.accountType === "BANK" &&
      classifyPluggyTransaction(transaction) === "DEBIT" &&
      isCardBillPayment(transaction),
  );
  const cardCredits = transactions.filter(
    (transaction) => transaction.status === "POSTED" &&
      transaction.accountType === "CREDIT" &&
      classifyPluggyTransaction(transaction) === "CREDIT",
  );
  if (!billPayments.length || !cardCredits.length) return "";
  const formatTotals = (items: readonly PluggyTransaction[]) =>
    [...absoluteTotalsByCurrency(items)]
      .map(([currency, amount]) => formatCurrency(amount, currency))
      .join(" · ");
  return ` O total de saídas inclui ${formatTotals(billPayments)} em pagamento(s) de fatura bancários. Separadamente, ${cardCredits.length} crédito(s) no cartão somam ${formatTotals(cardCredits)}; a Pluggy não confirma se esses créditos correspondem a esse pagamento, então não foram compensados entre si.`;
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function cardCreditLabel(transactions: readonly PluggyTransaction[]): string {
  const totals = absoluteTotalsByCurrency(transactions);
  const first = transactions[0];
  const sameValue =
    first &&
    transactions.every(
      (transaction) =>
        transaction.currencyCode === first.currencyCode &&
        Math.abs(transaction.amount) === Math.abs(first.amount),
    );
  const each =
    first && sameValue
      ? ` de ${formatCurrency(Math.abs(first.amount), first.currencyCode)} cada`
      : "";
  const total = [...totals]
    .map(([currency, amount]) => formatCurrency(amount, currency))
    .join(" · ");
  return `${countLabel(transactions.length, "crédito no cartão", "créditos no cartão")}${each}, totalizando ${total} em valores absolutos; origem não confirmada como pagamento ou estorno; ${transactions.length === 1 ? "não somado" : "não somados"} como gasto nem como renda`;
}

function totalLabel(transactions: readonly PluggyTransaction[], mode: TotalMode): string {
  const totals = pluggyTotals(transactions);
  const confirmed = transactions.filter(
    (transaction) =>
      transaction.status === "POSTED" && classifyPluggyTransaction(transaction) !== null,
  );
  const debits = confirmed.filter(
    (transaction) => classifyPluggyTransaction(transaction) === "DEBIT",
  );
  const bankCredits = confirmed.filter(
    (transaction) =>
      transaction.accountType === "BANK" && classifyPluggyTransaction(transaction) === "CREDIT",
  );
  const cardCredits = confirmed.filter(
    (transaction) =>
      transaction.accountType === "CREDIT" && classifyPluggyTransaction(transaction) === "CREDIT",
  );
  const otherCredits = confirmed.filter(
    (transaction) =>
      transaction.accountType !== "BANK" &&
      transaction.accountType !== "CREDIT" &&
      classifyPluggyTransaction(transaction) === "CREDIT",
  );
  const debitTotals = absoluteTotalsByCurrency(debits);
  const bankCreditTotals = absoluteTotalsByCurrency(bankCredits);
  const currencies = [...new Set(confirmed.map((transaction) => transaction.currencyCode))].sort();
  const amounts = currencies
    .map((currency) => {
      const debit = formatCurrency(debitTotals.get(currency) ?? 0, currency);
      const bankCredit = formatCurrency(bankCreditTotals.get(currency) ?? 0, currency);
      if (mode === "spending") return `${debit} em saídas confirmadas`;
      if (mode === "income") return `${bankCredit} em entradas bancárias confirmadas`;
      return `${debit} em saídas e ${bankCredit} em entradas bancárias confirmadas`;
    })
    .join(" · ");
  const emptyAmount =
    mode === "spending"
      ? "Nenhuma saída confirmada para totalizar"
      : mode === "income"
        ? "Nenhuma entrada bancária confirmada para totalizar"
        : "Nenhuma saída ou entrada bancária confirmada para totalizar";
  const counts =
    mode === "spending"
      ? countLabel(debits.length, "saída confirmada", "saídas confirmadas")
      : mode === "income"
        ? `${countLabel(bankCredits.length, "entrada confirmada", "entradas confirmadas")} em contas bancárias`
        : `${countLabel(debits.length, "saída confirmada", "saídas confirmadas")} e ${countLabel(bankCredits.length, "entrada bancária confirmada", "entradas bancárias confirmadas")}`;
  const exclusions = [
    totals.pendingCount ? `${totals.pendingCount} pendente(s) fora dos totais` : "",
    totals.unknownStatusCount
      ? `${totals.unknownStatusCount} registro(s) sem confirmação fora dos totais`
      : "",
    totals.unclassifiedCount
      ? `${totals.unclassifiedCount} registro(s): não foi possível classificar com segurança; fora dos totais`
      : "",
    mode === "spending" && bankCredits.length
      ? `${countLabel(bankCredits.length, "entrada bancária não somada", "entradas bancárias não somadas")} como gastos`
      : "",
    mode === "income" && debits.length
      ? `${countLabel(debits.length, "saída não somada", "saídas não somadas")} como recebimentos`
      : "",
    cardCredits.length
      ? `${cardCreditLabel(cardCredits)}${mode === "spending" ? ". Não é possível confirmar esses registros como gastos porque vieram como CREDIT no cartão" : ""}`
      : "",
    otherCredits.length
      ? `${countLabel(otherCredits.length, "crédito fora de conta bancária", "créditos fora de contas bancárias")}: não incluído(s) nas entradas bancárias`
      : "",
  ]
    .filter(Boolean)
    .join("; ");
  return `${amounts || emptyAmount}; ${counts}${exclusions ? `; ${exclusions}` : ""}`;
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

function brasiliaDate(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values["year"]}-${values["month"]}-${values["day"]}`;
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
  if (asksOutsidePluggy(q)) {
    const detail = "Não consegui consultar dados fora da conexão Pluggy Sandbox desta página. Este chat só responde com as contas e transações disponíveis na Pluggy.";
    return {
      text: detail,
      blocks: [{ type: "limitation", title: "Instituição fora da conexão Pluggy", detail }],
      periodUsed: "Fonte disponível: Pluggy Sandbox",
      recordSummary: "Nenhum dado de outra instituição consultado",
      followUps: commonFollowUps,
    };
  }
  const today = brasiliaDate(now);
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
      text: `${text}${records.some((transaction) => transaction.accountType === "CREDIT" && classifyPluggyTransaction(transaction) === "CREDIT") ? " Créditos no cartão ficaram fora dos totais de gastos e recebimentos; não é possível confirmar pelo estabelecimento se são pagamentos ou estornos." : ""}${cardMovementContext(records)}${dateNotes ? ` ${dateNotes}` : ""}`,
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
  const spending = /gast|despes|quanto.*sai|total.*saida|\bsaidas?\b/.test(q);
  const income = /receb|\bentrou\b|\bentradas?\b|\bsalarios?\b|\brenda\b/.test(q);
  const totalMode: TotalMode = spending === income ? "all" : spending ? "spending" : "income";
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
      `${categories}: ${totalLabel(selected, totalMode)}. ${selected.length} transação(ões) analisada(s).`,
      [
        {
          type: "pluggy-transactions",
          title: categories,
          transactions: selected,
          collapsed: true,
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
    /transa|extrato|movimenta|gast|saida|entrada|receb|entrou|renda|compra|recente|ultima|resum|despes|categor/.test(
      q,
    )
  ) {
    if (!transactions.length)
      return limitation(
        "Nenhuma transação neste recorte",
        "A conexão Pluggy não retornou transações para o período ou conta solicitados. Não usei registros da demonstração Plaid como alternativa.",
      );
    if (allTransactions)
      return reply(
        `${transactions.length} transação(ões). ${totalLabel(transactions, "all")}. Valores preservados como retornados pela Pluggy.`,
        [{ type: "pluggy-transactions", title: "Todas as transações do recorte", transactions, collapsed: true }],
      );
    if (/recente|ultima/.test(q)) {
      const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
      return reply(
        `${recent.length} transação(ões) mais recente(s). ${totalLabel(recent, totalMode)}.`,
        [{ type: "pluggy-transactions", title: "Transações mais recentes", transactions: recent, collapsed: true }],
        recent,
      );
    }
    const groups = new Map<string | null, PluggyTransaction[]>();
    for (const transaction of transactions)
      groups.set(transaction.category, [...(groups.get(transaction.category) ?? []), transaction]);
    return reply(
      `${totalLabel(transactions, totalMode)}. ${transactions.length} transação(ões) analisada(s). Transferências e pagamentos de fatura não significam consumo automaticamente.`,
      [
        ...(/categor/.test(q) ? [{
          type: "pluggy-category-summary" as const,
          items: [...groups].map(([category, items]) => ({
            category,
            summary: totalLabel(items, totalMode),
            count: items.length,
          })),
        }] : []),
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
