import { AlertCircle, ArrowUpRight, ChevronDown, CreditCard, Landmark, ShieldAlert } from "lucide-react";
import { useState } from "react";
import {
  computeBalanceSummary,
  computeTransactionTotals,
  formatCurrency,
  type SampleAccount,
  type SampleTransaction,
} from "@/lib/bussola-data";
import type { ResponseBlock } from "@/lib/bussola-engine";
import { PluggyAccounts, PluggyCategorySummary, PluggyTransactions } from "./PluggyDataBlocks";

function AccountsBlock({ accounts }: { accounts: readonly SampleAccount[] }) {
  return (
    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
      {accounts.map((acc) => {
        const isCredit = acc.group === "credit";
        return (
          <div
            key={acc.id}
            className="rounded-xl border border-border bg-surface-subtle/70 p-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{acc.name}</p>
                <p className="text-xs text-muted-foreground capitalize">
                  {acc.typeLabel} · {acc.currency}
                </p>
              </div>
              {isCredit ? (
                <CreditCard className="h-4 w-4 shrink-0 text-compass-amber-foreground" />
              ) : (
                <Landmark className="h-4 w-4 shrink-0 text-money-available" />
              )}
            </div>

            <dl className="mt-3 space-y-1.5 border-t border-border/70 pt-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">{isCredit ? "Dívida atual" : "Saldo atual"}</dt>
                <dd
                  className={
                    isCredit
                      ? "tabular-money font-semibold text-money-debt"
                      : "tabular-money font-semibold text-foreground"
                  }
                >
                  {formatCurrency(acc.currentBalance, acc.currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">
                  {isCredit ? "Crédito disponível" : "Disponível"}
                </dt>
                <dd className="tabular-money font-medium text-foreground">
                  {formatCurrency(acc.availableBalance, acc.currency)}
                </dd>
              </div>
              {isCredit && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Limite de crédito</dt>
                  <dd className="tabular-money font-medium text-compass-amber-foreground">
                    {formatCurrency(acc.creditLimit, acc.currency)}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        );
      })}
    </div>
  );
}

function BalancesBlock({ accounts }: { accounts: readonly SampleAccount[] }) {
  const summary = computeBalanceSummary(accounts);
  const maxTotal = Math.max(
    summary.depositAvailableTotal,
    summary.creditDebtTotal,
    summary.creditLimitTotal,
    1,
  );

  const bars = [
    {
      label: "Dinheiro disponível (depósito)",
      value: summary.depositAvailableTotal,
      barClass: "bg-money-available",
    },
    {
      label: "Dívidas em cartão de crédito",
      value: summary.creditDebtTotal,
      barClass: "bg-money-debt",
    },
    {
      label: "Limites de crédito somados",
      value: summary.creditLimitTotal,
      barClass: "bg-compass-amber",
    },
  ];

  return (
    <div className="mt-3 space-y-3">
      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-money-available/25 bg-money-available-soft p-3">
          <p className="text-xs font-medium text-money-available">Dinheiro disponível</p>
          <p className="tabular-money mt-1 text-lg font-bold text-foreground">
            {formatCurrency(summary.depositAvailableTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Saldo atual em depósito: {formatCurrency(summary.depositCurrentTotal)}
          </p>
        </div>

        <div className="rounded-xl border border-money-debt/25 bg-money-debt-soft p-3">
          <p className="text-xs font-medium text-money-debt">Dívidas (cartões)</p>
          <p className="tabular-money mt-1 text-lg font-bold text-foreground">
            {formatCurrency(summary.creditDebtTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Saldo devedor não é dinheiro disponível
          </p>
        </div>

        <div className="rounded-xl border border-compass-amber/35 bg-compass-amber-soft p-3">
          <p className="text-xs font-medium text-compass-amber-foreground">Limites de crédito</p>
          <p className="tabular-money mt-1 text-lg font-bold text-foreground">
            {formatCurrency(summary.creditLimitTotal)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Crédito disp. informado: {formatCurrency(summary.creditAvailableReportedTotal)}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface-subtle/60 p-3.5">
        <p className="text-xs font-semibold text-foreground">Comparação separada (USD)</p>
        <div className="mt-2.5 space-y-2.5">
          {bars.map((item) => {
            const widthPct = Math.max((item.value / maxTotal) * 100, 3);
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className="tabular-money font-semibold text-foreground">
                    {formatCurrency(item.value)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-border/70">
                  <div
                    className={`h-full rounded-full transition-all ${item.barClass}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <AccountsBlock accounts={accounts} />
    </div>
  );
}

function TransactionsBlock({
  transactions,
  title,
  highlightTransferNote,
}: {
  transactions: readonly SampleTransaction[];
  title: string;
  highlightTransferNote?: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const totals = computeTransactionTotals(transactions);

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle/70 px-3.5 py-2.5">
        <p className="text-xs font-semibold text-foreground">{title}</p>
        <span className="text-[11px] text-muted-foreground">
          {totals.confirmedCount} confirmadas · {totals.pendingCount} pendentes
        </span>
      </div>

      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((expanded) => !expanded)}
        className="flex w-full items-center justify-between border-b border-border px-3.5 py-2 text-xs font-medium text-primary hover:bg-accent/60"
      >
        <span>
          {isExpanded ? "Recolher transa\u00e7\u00f5es" : `Expandir transa\u00e7\u00f5es (${transactions.length})`}
        </span>
        <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
      </button>
      {isExpanded && <div className="divide-y divide-border/80">
        {transactions.map((tx) => (
          <div
            key={tx.id}
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2.5 text-xs"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-foreground">{tx.merchant}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {tx.dateLabel} · {tx.accountName} · {tx.pending ? "pendente" : "confirmada"}
              </p>
            </div>
            <div className="flex items-center gap-1 text-right">
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-money-debt" />
              <span className="tabular-money font-semibold text-foreground">
                {formatCurrency(tx.amount, tx.currency, { signed: true })}
              </span>
            </div>
          </div>
        ))}
      </div>}

      <div className="grid gap-2 border-t border-border bg-surface-subtle/60 px-3.5 py-2.5 text-xs sm:grid-cols-2">
        <div className="flex items-center justify-between sm:block">
          <span className="text-muted-foreground">Saídas confirmadas</span>
          <p className="tabular-money font-semibold text-foreground">
            {formatCurrency(totals.confirmedOutflows)}
          </p>
        </div>
        <div className="flex items-center justify-between sm:block">
          <span className="text-muted-foreground">Pendentes</span>
          <p className="tabular-money font-semibold text-foreground">
            {totals.pendingCount === 0
              ? "Nenhuma (US$ 0,00)"
              : `${totals.pendingCount} (${formatCurrency(totals.pendingOutflows)})`}
          </p>
        </div>
      </div>

      {highlightTransferNote && (
        <div className="flex items-start gap-2 border-t border-border bg-compass-amber-soft/70 px-3.5 py-2 text-[11px] text-compass-amber-foreground">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Na Plaid, valores positivos são saídas. “AUTOMATIC PAYMENT - THANK” aparece sem
            categoria e não deve ser tratado automaticamente como consumo.
          </span>
        </div>
      )}
    </div>
  );
}

function AccountChartBlock({
  title,
  items,
}: {
  title: string;
  items: { label: string; amount: number; count: number; currency: "USD" }[];
}) {
  const maxVal = Math.max(...items.map((i) => i.amount), 1);

  return (
    <div className="mt-3 rounded-xl border border-border bg-surface-subtle/70 p-3.5">
      <p className="text-xs font-semibold text-foreground">{title}</p>
      <div className="mt-3 space-y-2.5">
        {items.map((item, idx) => {
          const pct = Math.max((item.amount / maxVal) * 100, 4);
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-foreground">
                  {item.label}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({item.count} {item.count === 1 ? "lançamento" : "lançamentos"})
                  </span>
                </span>
                <span className="tabular-money font-semibold text-foreground">
                  {formatCurrency(item.amount, item.currency)}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-border/70">
                <div
                  className={idx === 0 ? "h-full rounded-full bg-primary" : "h-full rounded-full bg-compass-amber"}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LimitationBlock({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-compass-amber/40 bg-compass-amber-soft/80 p-3 text-xs">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-compass-amber-foreground" />
      <div>
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 leading-relaxed text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

export function ResponseBlocks({ blocks }: { blocks: ResponseBlock[] }) {
  if (blocks.length === 0) return null;

  return (
    <div className="space-y-2">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "accounts":
            return <AccountsBlock key={index} accounts={block.accounts} />;
          case "balances":
            return <BalancesBlock key={index} accounts={block.accounts} />;
          case "transactions":
            return (
              <TransactionsBlock
                key={`plaid-transactions-collapsed-${index}`}
                transactions={block.transactions}
                title={block.title}
                highlightTransferNote={block.highlightTransferNote ?? false}
              />
            );
          case "account-chart":
            return <AccountChartBlock key={index} title={block.title} items={block.items} />;
          case "pluggy-accounts":
            return <PluggyAccounts key={index} accounts={block.accounts} />;
          case "pluggy-transactions":
            return <PluggyTransactions key={index} title={block.title} transactions={block.transactions} collapsed={block.collapsed ?? false} />;
          case "pluggy-category-summary":
            return <PluggyCategorySummary key={index} items={block.items} />;
          case "limitation":
            return <LimitationBlock key={index} title={block.title} detail={block.detail} />;
        }
      })}
    </div>
  );
}
