import { ArrowDownLeft, ArrowUpRight, ReceiptText, WalletCards } from "lucide-react";
import {
  SAMPLE_ACCOUNTS,
  SAMPLE_METADATA,
  SAMPLE_TRANSACTIONS,
  computeBalanceSummary,
  computeTransactionTotals,
  formatCurrency,
  roundCents,
} from "@/lib/bussola-data";

type MonthSummary = {
  key: string;
  label: string;
  inflows: number;
  outflows: number;
};

function getMonthlySummaries(): MonthSummary[] {
  const months = new Map<string, MonthSummary>();

  for (const transaction of SAMPLE_TRANSACTIONS) {
    const key = transaction.date.slice(0, 7);
    const month = months.get(key) ?? {
      key,
      label: new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" }).format(
        new Date(`${key}-01T00:00:00Z`),
      ),
      inflows: 0,
      outflows: 0,
    };

    if (transaction.amount < 0) {
      month.inflows = roundCents(month.inflows + Math.abs(transaction.amount));
    } else {
      month.outflows = roundCents(month.outflows + transaction.amount);
    }

    months.set(key, month);
  }

  return [...months.values()].sort((a, b) => a.key.localeCompare(b.key));
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof ArrowDownLeft;
  tone: "primary" | "amber" | "debt";
}) {
  const toneClass = {
    primary: "bg-accent text-primary",
    amber: "bg-compass-amber-soft text-compass-amber-foreground",
    debt: "bg-money-debt-soft text-money-debt",
  }[tone];

  return (
    <article className="rounded-xl border border-border bg-card p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 tabular-money text-xl font-semibold tracking-tight text-foreground">
            {value}
          </p>
        </div>
        <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{detail}</p>
    </article>
  );
}

export function PlaidDashboard() {
  const totals = computeTransactionTotals(SAMPLE_TRANSACTIONS);
  const balances = computeBalanceSummary(SAMPLE_ACCOUNTS);
  const accountsWithBalances = SAMPLE_ACCOUNTS.filter((account) => account.currentBalance !== null).length;
  const months = getMonthlySummaries();
  const maximumMonthlyAmount = Math.max(
    ...months.flatMap((month) => [month.inflows, month.outflows]),
    1,
  );
  const countsByAccount = new Map<string, number>(
    SAMPLE_ACCOUNTS.map((account) => [account.name, 0] as const),
  );
  for (const transaction of SAMPLE_TRANSACTIONS) {
    countsByAccount.set(transaction.accountName, (countsByAccount.get(transaction.accountName) ?? 0) + 1);
  }
  const accountCounts = [...countsByAccount.entries()].sort((a, b) => b[1] - a[1]);
  const maximumAccountCount = Math.max(...accountCounts.map(([, count]) => count), 1);

  return (
    <section aria-labelledby="plaid-dashboard-title" className="mx-auto w-full max-w-5xl space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-primary uppercase">
            Visão geral
          </p>
          <h2 id="plaid-dashboard-title" className="mt-0.5 text-lg font-semibold tracking-tight text-foreground">
            Sua amostra financeira
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">USD · {SAMPLE_METADATA.samplePeriod}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Entradas sinalizadas"
          value={formatCurrency(totals.confirmedInflows)}
          detail="Soma dos valores negativos informados pela Plaid."
          icon={ArrowDownLeft}
          tone="primary"
        />
        <MetricCard
          label="Saídas registradas"
          value={formatCurrency(totals.confirmedOutflows)}
          detail="Soma dos valores positivos informados pela Plaid."
          icon={ArrowUpRight}
          tone="amber"
        />
        <MetricCard
          label="Transações"
          value={String(totals.confirmedCount + totals.pendingCount)}
          detail={`${totals.pendingCount} pendentes · ${totals.confirmedCount} confirmadas`}
          icon={ReceiptText}
          tone="primary"
        />
        <MetricCard
          label="Saldo disponível em depósitos"
          value={`${formatCurrency(balances.depositAvailableTotal)} disponíveis`}
          detail={`${formatCurrency(balances.creditDebtTotal)} em cartões · saldos informados em ${accountsWithBalances} de ${SAMPLE_ACCOUNTS.length} contas`}
          icon={WalletCards}
          tone="debt"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <article className="rounded-xl border border-border bg-card p-4 shadow-2xs">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Entradas e saídas por mês</h3>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Classificação pelo sinal dos valores retornados pela Plaid.
            </p>
          </div>
          <div className="mt-4 space-y-4">
            {months.map((month) => (
              <div key={month.key}>
                <p className="mb-2 text-xs font-medium text-foreground capitalize">{month.label}</p>
                <div className="space-y-2">
                  <MonthlyBar
                    label="Entradas"
                    amount={month.inflows}
                    maxAmount={maximumMonthlyAmount}
                    tone="bg-primary"
                  />
                  <MonthlyBar
                    label="Saídas"
                    amount={month.outflows}
                    maxAmount={maximumMonthlyAmount}
                    tone="bg-compass-amber"
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
            <LegendDot color="bg-primary" label="Entradas (valores negativos)" />
            <LegendDot color="bg-compass-amber" label="Saídas (valores positivos)" />
          </div>
        </article>

        <article className="rounded-xl border border-border bg-card p-4 shadow-2xs">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Lançamentos por conta</h3>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Quantidade de registros na amostra local.
            </p>
          </div>
          <div className="mt-4 space-y-4">
            {accountCounts.map(([accountName, count]) => (
              <div key={accountName}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                  <span className="truncate font-medium text-foreground">{accountName}</span>
                  <span className="shrink-0 tabular-money text-muted-foreground">
                    {count} {count === 1 ? "registro" : "registros"}
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-surface-subtle"
                  role="img"
                  aria-label={`${accountName}: ${count} registros`}
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(count / maximumAccountCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>

      <p className="rounded-lg border border-compass-amber/30 bg-compass-amber-soft/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
        Dados fictícios e históricos da Plaid Sandbox; saldos consultados em {SAMPLE_METADATA.referenceDate}. Os valores são históricos, não atualizados em tempo real. Campos não informados pela Plaid permanecem como "Não informado".
      </p>
    </section>
  );
}

function MonthlyBar({
  label,
  amount,
  maxAmount,
  tone,
}: {
  label: string;
  amount: number;
  maxAmount: number;
  tone: string;
}) {
  const width = amount > 0 ? Math.max((amount / maxAmount) * 100, 1) : 0;

  return (
    <div className="grid grid-cols-[4.25rem_minmax(0,1fr)_5.75rem] items-center gap-2 text-[11px]">
      <span className="text-muted-foreground">{label}</span>
      <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${width}%` }} />
      </div>
      <span className="tabular-money text-right font-medium text-foreground">
        {formatCurrency(amount)}
      </span>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${color}`} aria-hidden="true" />
      {label}
    </span>
  );
}
