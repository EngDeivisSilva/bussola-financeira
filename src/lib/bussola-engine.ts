import type { PluggyAccount, PluggyTransaction } from "./pluggy";
import {
  SAMPLE_ACCOUNTS,
  SAMPLE_METADATA,
  SAMPLE_TRANSACTIONS,
  computeBalanceSummary,
  computeTransactionTotals,
  formatCurrency,
  roundCents,
  type SampleAccount,
  type SampleTransaction,
} from "./bussola-data";

export type ResponseBlock =
  | { type: "accounts"; accounts: readonly SampleAccount[] }
  | { type: "balances"; accounts: readonly SampleAccount[] }
  | {
      type: "transactions";
      transactions: readonly SampleTransaction[];
      title: string;
      highlightTransferNote?: boolean;
    }
  | {
      type: "account-chart";
      title: string;
      items: { label: string; amount: number; count: number; currency: "USD" }[];
    }
  | { type: "pluggy-accounts"; accounts: readonly PluggyAccount[] }
  | {
      type: "pluggy-transactions";
      transactions: readonly PluggyTransaction[];
      title: string;
      collapsed?: boolean;
    }
  | { type: "pluggy-category-summary"; items: { category: string | null; summary: string; count: number }[] }
  | { type: "limitation"; title: string; detail: string };

export interface AssistantReply {
  text: string;
  blocks: ResponseBlock[];
  periodUsed: string;
  recordSummary: string;
  followUps?: string[];
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function matchAccountFilter(q: string): SampleAccount | null {
  if (q.includes("business") || q.includes("empresarial")) {
    return SAMPLE_ACCOUNTS.find((a) => a.id === "acc-business-credit") ?? null;
  }
  if (q.includes("credit card") || q.includes("cartao de credito") || q.includes("cartao")) {
    if (q.includes("cartoes") || q.includes("todos")) return null;
    return SAMPLE_ACCOUNTS.find((a) => a.id === "acc-credit") ?? null;
  }
  if (q.includes("checking") || q.includes("corrente")) {
    return SAMPLE_ACCOUNTS.find((a) => a.id === "acc-checking") ?? null;
  }
  if (q.includes("saving") || q.includes("poupanca")) {
    return SAMPLE_ACCOUNTS.find((a) => a.id === "acc-saving") ?? null;
  }
  if (q.includes("money market") || q.includes("mercado monetario")) {
    return SAMPLE_ACCOUNTS.find((a) => a.id === "acc-money-market") ?? null;
  }
  if (/\bcd\b/.test(q) || q.includes("certificado de deposito")) {
    return SAMPLE_ACCOUNTS.find((a) => a.id === "acc-cd") ?? null;
  }
  return null;
}

function parseDateFilter(q: string): {
  label: string;
  start: string;
  end: string;
} | null {
  const dateMatches = [...q.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g)];
  if (dateMatches.length >= 2) {
    const first = dateMatches[0];
    const second = dateMatches[1];
    if (first && second) {
      const toIso = (m: RegExpMatchArray) => {
        const day = (m[1] ?? "01").padStart(2, "0");
        const month = (m[2] ?? "11").padStart(2, "0");
        const rawYear = m[3] ?? "2026";
        const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
        return { iso: `${year}-${month}-${day}`, br: `${day}/${month}/${year}` };
      };
      const d1 = toIso(first);
      const d2 = toIso(second);
      return d1.iso <= d2.iso
        ? { start: d1.iso, end: d2.iso, label: `${d1.br} a ${d2.br}` }
        : { start: d2.iso, end: d1.iso, label: `${d2.br} a ${d1.br}` };
    }
  }
  if (dateMatches.length === 1 && dateMatches[0]) {
    const m = dateMatches[0];
    const day = (m[1] ?? "01").padStart(2, "0");
    const month = (m[2] ?? "11").padStart(2, "0");
    const rawYear = m[3] ?? "2026";
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    const iso = `${year}-${month}-${day}`;
    return { start: iso, end: iso, label: `${day}/${month}/${year}` };
  }

  const monthMap: Record<string, { start: string; end: string; label: string }> = {
    setembro: { start: "2026-09-01", end: "2026-09-30", label: "setembro de 2026" },
    outubro: { start: "2026-10-01", end: "2026-10-31", label: "outubro de 2026" },
    novembro: { start: "2026-11-01", end: "2026-11-30", label: "novembro de 2026" },
    dezembro: { start: "2026-12-01", end: "2026-12-31", label: "dezembro de 2026" },
  };
  for (const [monthName, range] of Object.entries(monthMap)) {
    if (q.includes(monthName)) return range;
  }
  return null;
}

export function answerFinancialQuestion(rawQuestion: string): AssistantReply {
  const q = normalizeText(rawQuestion);
  const balances = computeBalanceSummary(SAMPLE_ACCOUNTS);
  const accountsWithBalances = SAMPLE_ACCOUNTS.filter((account) => account.currentBalance !== null).length;
  const allTxTotals = computeTransactionTotals(SAMPLE_TRANSACTIONS);
  const refNote = `Data de referência ${SAMPLE_METADATA.referenceDate}`;

  // 1. Write operations / investment advice (explicitly forbidden)
  if (
    /\b(pix|transferir|transferencia|pagar|pagamento de conta|emprestimo|contratar credito|investir|investimento|aplicar dinheiro|acoes|renda fixa)\b/.test(
      q,
    ) &&
    !q.includes("automatic payment")
  ) {
    return {
      text: "A Bússola ajuda você a consultar e entender suas contas e movimentações em linguagem simples, mas não realiza pagamentos, transferências, contratação de crédito nem recomendações de investimento.",
      blocks: [
        {
          type: "limitation",
          title: "Somente consulta nesta demonstração",
          detail:
            "Nenhuma operação bancária de escrita está habilitada. Você pode consultar contas, saldos separados e as 48 transações da amostra local.",
        },
      ],
      periodUsed: refNote,
      recordSummary: "Amostra local · 6 contas · 48 transações",
      followUps: ["Mostrar minhas contas", "Consultar meus saldos", "Ver minhas últimas transações"],
    };
  }

  // 2. Category queries (missing in local sample — never infer from merchant name!)
  if (
    /\b(alimentacao|comida|restaurante|mercado|supermercado|transporte|viagem|lazer|categoria|categorias|saude|moradia|educacao|delivery)\b/.test(
      q,
    ) && !q.includes("mercado monetario")
  ) {
    return {
      text: "Não consigo calcular gastos por categoria — como alimentação — porque o campo de categoria não está incluído nesta amostra local de 48 transações. Para não gerar um número impreciso, eu não classifico estabelecimentos como KFC ou Uber apenas pelo nome.",
      blocks: [
        {
          type: "limitation",
          title: "Categoria não informada na amostra local",
          detail:
            "As 48 transações disponíveis nesta demonstração trazem data, estabelecimento, valor, conta e status, mas sem categoria. Você pode ver a lista completa das movimentações ou o resumo por conta.",
        },
      ],
      periodUsed: SAMPLE_METADATA.samplePeriod,
      recordSummary: "Amostra local · 48 transações confirmadas · 0 com categoria",
      followUps: [
        "Ver minhas últimas transações",
        "Resumir minhas movimentações",
        "Consultar meus saldos",
      ],
    };
  }

  // 3. Institution / origin / full dataset vs local sample questions
  if (
    /\b(banco|instituicao|origem|plaid|pluggy|platypus|14 contas|48 transacoes|codex|mcp|api|tempo real|real|ficticio)\b/.test(
      q,
    )
  ) {
    return {
      text: `Registros fictícios da ${SAMPLE_METADATA.dataSource}, instituição ${SAMPLE_METADATA.institutionName} (${SAMPLE_METADATA.institutionId}). Esta amostra local inclui 48 transações no período ${SAMPLE_METADATA.samplePeriod} e dados de saldo para ${accountsWithBalances} de ${SAMPLE_ACCOUNTS.length} contas. A consulta completa mencionada no Codex inclui ${SAMPLE_METADATA.codexFullAccountCount} contas (${SAMPLE_METADATA.codexFullPeriod}). Sem conexão com APIs ou atualização em tempo real.`,
      blocks: [
        {
          type: "limitation",
          title: "Sobre a amostra local da Etapa 1",
          detail:
            "Uma integração futura com dados fora desta amostra exigirá um backend próprio com credenciais protegidas no servidor.",
        },
      ],
      periodUsed: `${SAMPLE_METADATA.samplePeriod} (${refNote})`,
      recordSummary: "Amostra local · 6 contas · 48 transações",
      followUps: ["Mostrar minhas contas", "Consultar meus saldos", "Resumir minhas movimentações"],
    };
  }

  // 4. Period or account-filtered transaction queries
  const dateFilter = parseDateFilter(q);
  const accountFilter = matchAccountFilter(q);
  const asksTransactions =
    /\b(transac\w*|extrato\w*|movimentac\w*|gasto\w*|saida\w*|entrada\w*|compra\w*|lancamento\w*|ultimas|recentes|pendente\w*|kfc|uber|united|tectra|automatic payment)\b/.test(
      q,
    );

  if (dateFilter) {
    const filtered = SAMPLE_TRANSACTIONS.filter((tx) => {
      const inDate = tx.date >= dateFilter.start && tx.date <= dateFilter.end;
      const inAccount = accountFilter ? tx.accountId === accountFilter.id : true;
      return inDate && inAccount;
    });

    if (filtered.length === 0) {
      return {
        text: `Não há transações na amostra local para ${dateFilter.label}${accountFilter ? ` na conta ${accountFilter.name}` : ""}. A amostra local cobre ${SAMPLE_METADATA.samplePeriod}, mas nao ha registros nesse recorte.`,
        blocks: [
          {
            type: "limitation",
            title: "Período fora da amostra local",
            detail: `Os registros locais disponíveis cobrem somente ${SAMPLE_METADATA.samplePeriod}.`,
          },
        ],
        periodUsed: dateFilter.label,
        recordSummary: "Amostra local · 0 transações encontradas neste recorte",
        followUps: ["Ver minhas últimas transações", "Resumir minhas movimentações"],
      };
    }

    const totals = computeTransactionTotals(filtered);
    return {
      text: `Encontrei ${filtered.length} ${filtered.length === 1 ? "transação confirmada" : "transações confirmadas"} na amostra local em ${dateFilter.label}${accountFilter ? ` (${accountFilter.name})` : ""}, somando ${formatCurrency(totals.confirmedOutflows)} em saídas confirmadas e ${totals.pendingCount} pendentes.`,
      blocks: [
        {
          type: "transactions",
          transactions: filtered,
          title: `Transações em ${dateFilter.label}`,
          highlightTransferNote: filtered.some((t) =>
            t.merchant.toUpperCase().includes("PAYMENT"),
          ),
        },
      ],
      periodUsed: totals.periodLabel,
      recordSummary: `Amostra local · ${totals.confirmedCount} confirmadas · ${totals.pendingCount} pendentes`,
      followUps: ["Resumir minhas movimentações", "Consultar meus saldos"],
    };
  }

  // 5. Summary of movements ("Resumir minhas movimentações")
  if (/\b(resum\w*|visao geral|panorama|balanco|total de saidas|quanto saiu)\b/.test(q)) {
    const byAccountMap = new Map<string, { amount: number; count: number }>(
      SAMPLE_ACCOUNTS.map((account) => [account.name, { amount: 0, count: 0 }] as const),
    );
    for (const tx of SAMPLE_TRANSACTIONS) {
      const prev = byAccountMap.get(tx.accountName) ?? { amount: 0, count: 0 };
      byAccountMap.set(tx.accountName, {
        amount: roundCents(prev.amount + tx.amount),
        count: prev.count + 1,
      });
    }
    const chartItems = [...byAccountMap.entries()]
      .map(([label, stats]) => ({
        label,
        amount: stats.amount,
        count: stats.count,
        currency: "USD" as const,
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      text: `Na amostra local (${SAMPLE_METADATA.samplePeriod}), há ${allTxTotals.confirmedCount} transações confirmadas e ${allTxTotals.pendingCount} pendentes, totalizando ${formatCurrency(allTxTotals.confirmedOutflows)} em saídas confirmadas (valores positivos na Plaid) e ${formatCurrency(allTxTotals.confirmedInflows)} em entradas. Atenção: o lançamento "AUTOMATIC PAYMENT - THANK" (${formatCurrency(2078.5, "USD", { signed: true })}) aparece como saída na amostra sem categoria, então não deve ser tratado automaticamente como consumo do dia a dia. Os totais incluem os 48 lancamentos; saldos informados para ${accountsWithBalances} de ${SAMPLE_ACCOUNTS.length} contas.`,
      blocks: [
        {
          type: "account-chart",
          title: "Saídas confirmadas por conta (amostra local)",
          items: chartItems,
        },
        {
          type: "transactions",
          transactions: SAMPLE_TRANSACTIONS,
          title: "48 transações da amostra local",
          highlightTransferNote: true,
        },
      ],
      periodUsed: allTxTotals.periodLabel,
      recordSummary: `Amostra local · ${allTxTotals.confirmedCount} confirmadas · ${allTxTotals.pendingCount} pendentes · ${SAMPLE_ACCOUNTS.length} contas`,
      followUps: ["Consultar meus saldos", "Mostrar minhas contas"],
    };
  }

  // 6. Specific account inquiry (balance or transactions)
  if (accountFilter && !q.includes("todas as contas") && !q.includes("minhas contas")) {
    const accTx = SAMPLE_TRANSACTIONS.filter((tx) => tx.accountId === accountFilter.id);
    const accTotals = computeTransactionTotals(accTx);
    const blocks: ResponseBlock[] = [{ type: "accounts", accounts: [accountFilter] }];
    if (accTx.length > 0) {
      blocks.push({
        type: "transactions",
        transactions: accTx,
        title: `Transações em ${accountFilter.name}`,
        highlightTransferNote: accTx.some((t) => t.merchant.toUpperCase().includes("PAYMENT")),
      });
    }
    const balanceLine =
      accountFilter.group === "credit"
        ? `dívida atual de ${formatCurrency(accountFilter.currentBalance)}, crédito disponível ${formatCurrency(accountFilter.availableBalance)} e limite de ${formatCurrency(accountFilter.creditLimit)}`
        : `saldo atual de ${formatCurrency(accountFilter.currentBalance)} e disponível de ${formatCurrency(accountFilter.availableBalance)}`;

    return {
      text: `Na amostra local, a conta ${accountFilter.name} (${accountFilter.typeLabel}, em ${accountFilter.currency}) mostra ${balanceLine}. ${accTx.length > 0 ? `Há ${accTx.length} ${accTx.length === 1 ? "transação confirmada" : "transações confirmadas"} (${formatCurrency(accTotals.confirmedOutflows)} em saídas) no período ${accTotals.periodLabel}.` : "Não há transações registradas para esta conta na amostra local de 48 lançamentos."}`,
      blocks,
      periodUsed: accTx.length > 0 ? accTotals.periodLabel : refNote,
      recordSummary: `Amostra local · 1 conta · ${accTx.length} transações`,
      followUps: ["Mostrar minhas contas", "Consultar meus saldos", "Ver minhas últimas transações"],
    };
  }

  // 7. Balances / available vs debt vs credit limit
  if (
    /\b(saldo|saldos|disponivel|divida|dividas|limite|limites|quanto tenho|dinheiro)\b/.test(q)
  ) {
    return {
      text: `Na amostra local de ${SAMPLE_ACCOUNTS.length} contas (${accountsWithBalances} com saldo informado; ${refNote}), você tem ${formatCurrency(balances.depositAvailableTotal)} em dinheiro disponível nas contas de depósito (saldo atual de ${formatCurrency(balances.depositCurrentTotal)}), ${formatCurrency(balances.creditDebtTotal)} em dívidas de cartão de crédito e ${formatCurrency(balances.creditLimitTotal)} em limites de crédito somados. Mantemos dinheiro disponível, dívidas e limites separados para evitar confusão. No Plaid Credit Card, o crédito disponível consta como "Não informado".`,
      blocks: [{ type: "balances", accounts: SAMPLE_ACCOUNTS }],
      periodUsed: refNote,
      recordSummary: `Amostra local · ${SAMPLE_ACCOUNTS.length} contas · moeda USD`,
      followUps: ["Mostrar minhas contas", "Ver minhas últimas transações", "Resumir minhas movimentações"],
    };
  }

  // 8. List accounts
  if (/\b(conta|contas|cartoes|corrente|poupanca)\b/.test(q)) {
    return {
      text: `Esta amostra local da ${SAMPLE_METADATA.institutionName} (${SAMPLE_METADATA.institutionId}) traz ${SAMPLE_ACCOUNTS.length} contas em USD. Os saldos atuais foram consultados em ${SAMPLE_METADATA.referenceDate}; campos que a Plaid não informou permanecem como "Não informado".`,
      blocks: [{ type: "accounts", accounts: SAMPLE_ACCOUNTS }],
      periodUsed: refNote,
      recordSummary: `Amostra local · ${SAMPLE_ACCOUNTS.length} contas`,
      followUps: ["Consultar meus saldos", "Ver minhas últimas transações", "Resumir minhas movimentações"],
    };
  }

  // 9. Latest / recent transactions or specific merchant lookup
  if (asksTransactions) {
    const merchantMatch = SAMPLE_TRANSACTIONS.filter((tx) =>
      normalizeText(tx.merchant).includes(q) ||
      (q.includes("kfc") && tx.merchant === "KFC") ||
      (q.includes("uber") && tx.merchant === "Uber") ||
      (q.includes("united") && tx.merchant.includes("United")) ||
      (q.includes("tectra") && tx.merchant.includes("Tectra")) ||
      (q.includes("automatic payment") && tx.merchant.includes("AUTOMATIC PAYMENT")),
    );

    const isIncomeQuery = /\b(entrada\w*|recebid\w*|deposito\w*)\b/.test(q);
    const incomingTransactions = SAMPLE_TRANSACTIONS.filter((tx) => tx.amount < 0);
    const latestTransactions = [...SAMPLE_TRANSACTIONS]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
    const targetTx = isIncomeQuery
      ? incomingTransactions
      : merchantMatch.length > 0
        ? merchantMatch
        : latestTransactions;
    const totals = computeTransactionTotals(targetTx);

    return {
      text:
        isIncomeQuery
          ? `Encontrei ${targetTx.length} transa\u00e7\u00f5es com valores negativos, que a Plaid sinaliza como entradas (${totals.periodLabel}), somando ${formatCurrency(totals.confirmedInflows)} em entradas confirmadas.`
          : merchantMatch.length > 0
          ? `Encontrei ${targetTx.length} lançamento na amostra local para sua busca (${totals.periodLabel}), somando ${formatCurrency(totals.confirmedOutflows)} em saídas confirmadas (0 pendentes).`
          : `Aqui estão as ${targetTx.length} transações mais recentes da amostra local (${totals.periodLabel}). Todas estão confirmadas (0 pendentes) e somam ${formatCurrency(totals.confirmedOutflows)} em saídas (no padrão da Plaid, valores positivos representam saídas).`,
      blocks: [
        {
          type: "transactions",
          transactions: targetTx,
          title:
            isIncomeQuery
              ? "Entradas sinalizadas pela Plaid"
              : merchantMatch.length > 0
              ? "Transação encontrada na amostra local"
              : "5 transações mais recentes (amostra local)",
          highlightTransferNote: targetTx.some((t) =>
            t.merchant.toUpperCase().includes("PAYMENT"),
          ),
        },
      ],
      periodUsed: totals.periodLabel,
      recordSummary: `Amostra local · ${totals.confirmedCount} confirmadas · ${totals.pendingCount} pendentes`,
      followUps: ["Resumir minhas movimentações", "Consultar meus saldos"],
    };
  }

  // 10. Fallback for questions outside local sample scope
  return {
    text: "Não consigo responder isso com segurança usando apenas os registros desta amostra local (6 contas e 48 transações da First Platypus Bank, sem categorias). Posso ajudar você com o que está disponível nos dados abaixo:",
    blocks: [
      {
        type: "limitation",
        title: "Pergunta fora dos dados disponíveis",
        detail:
          "Nesta Etapa 1, só respondo com base nas 6 contas e 48 transações locais (ref. 01/12/2026), sem inventar valores ou categorias.",
      },
    ],
    periodUsed: `${SAMPLE_METADATA.samplePeriod} (${refNote})`,
    recordSummary: "Amostra local · 6 contas · 48 transações",
    followUps: [
      "Mostrar minhas contas",
      "Consultar meus saldos",
      "Ver minhas últimas transações",
      "Resumir minhas movimentações",
    ],
  };
}
