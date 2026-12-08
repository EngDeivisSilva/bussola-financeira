import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatCurrency } from "@/lib/bussola-data";
import { pluggyCategoryLabel } from "@/lib/pluggy-categories";
import {
  classifyPluggyTransaction,
  type PluggyAccount,
  type PluggyTransaction,
} from "@/lib/pluggy";

type MonthRow = { month: string; label: string; incoming: number; outgoing: number };
type CardMonthRow = { month: string; label: string; purchases: number; credits: number };
type CategoryExpenseRow = { category: string; total: number; count: number };

const flowConfig = {
  incoming: { label: "Entradas", color: "var(--color-money-available)" },
  outgoing: { label: "Saídas", color: "var(--color-compass-amber)" },
} satisfies ChartConfig;

const cardConfig = {
  purchases: { label: "Compras (DEBIT)", color: "var(--color-money-debt)" },
  credits: { label: "Créditos (CREDIT)", color: "var(--color-money-available)" },
} satisfies ChartConfig;

const categoryConfig = {
  total: { label: "Gastos", color: "var(--color-money-debt)" },
} satisfies ChartConfig;

function shortMonth(key: string): string {
  const date = new Date(`${key}-01T00:00:00Z`);
  return new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" }).format(date);
}

function lastSixMonthKeys(transactions: readonly PluggyTransaction[]): string[] {
  const months = transactions
    .map((transaction) => transaction.date.slice(0, 7))
    .filter((month) => /^\d{4}-\d{2}$/.test(month))
    .sort();
  const latest = months.at(-1);
  if (!latest) return [];
  const end = new Date(`${latest}-01T00:00:00Z`);
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 5 + index, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

function accountTypeFor(transaction: PluggyTransaction, accountById: Map<string, PluggyAccount>) {
  return transaction.accountType ?? accountById.get(transaction.accountId)?.type;
}

function buildFlowRows(
  transactions: readonly PluggyTransaction[],
  accountById: Map<string, PluggyAccount>,
  currency: string,
  months: string[],
): MonthRow[] {
  const totals = new Map(months.map((month) => [month, { incoming: 0, outgoing: 0 }]));
  for (const transaction of transactions) {
    if (transaction.status !== "POSTED" || transaction.currencyCode !== currency) continue;
    if (accountTypeFor(transaction, accountById) !== "BANK") continue;
    const month = transaction.date.slice(0, 7);
    const total = totals.get(month);
    if (!total) continue;
    const direction = classifyPluggyTransaction({ ...transaction, accountType: "BANK" });
    if (direction === "CREDIT") total.incoming += Math.abs(transaction.amount);
    if (direction === "DEBIT") total.outgoing += Math.abs(transaction.amount);
  }
  return months.map((month) => ({ month, label: shortMonth(month), ...totals.get(month)! }));
}

function buildCardRows(
  transactions: readonly PluggyTransaction[],
  accountById: Map<string, PluggyAccount>,
  currency: string,
  months: string[],
): CardMonthRow[] {
  const totals = new Map(months.map((month) => [month, { purchases: 0, credits: 0 }]));
  for (const transaction of transactions) {
    if (transaction.status !== "POSTED" || transaction.currencyCode !== currency) continue;
    if (accountTypeFor(transaction, accountById) !== "CREDIT") continue;
    const month = transaction.date.slice(0, 7);
    const total = totals.get(month);
    if (!total) continue;
    const direction = classifyPluggyTransaction({ ...transaction, accountType: "CREDIT" });
    if (direction === "DEBIT" && transaction.amount > 0) total.purchases += transaction.amount;
    if (direction === "CREDIT" && transaction.amount < 0) total.credits += Math.abs(transaction.amount);
  }
  return months.map((month) => ({ month, label: shortMonth(month), ...totals.get(month)! }));
}

function isCardBillPayment(transaction: PluggyTransaction): boolean {
  if (transaction.operationType?.toUpperCase() === "PAGAMENTO_FATURA") return true;
  const category = (transaction.category ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const description = (transaction.description ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return category.includes("pagamento_fatura") || category.includes("pagamento de fatura") ||
    description.includes("pagamento fatura") || description.includes("pagamento de fatura");
}

function buildCategoryExpenses(
  transactions: readonly PluggyTransaction[],
  accountById: Map<string, PluggyAccount>,
  currency: string,
): CategoryExpenseRow[] {
  const totals = new Map<string, CategoryExpenseRow>();
  for (const transaction of transactions) {
    if (transaction.status !== "POSTED" || transaction.currencyCode !== currency) continue;
    const accountType = accountTypeFor(transaction, accountById);
    const direction = classifyPluggyTransaction({ ...transaction, ...(accountType ? { accountType } : {}) });
    if (direction !== "DEBIT") continue;
    if (accountType === "BANK" && (transaction.amount >= 0 || isCardBillPayment(transaction))) continue;
    if (accountType === "CREDIT" && transaction.amount <= 0) continue;
    if (accountType !== "BANK" && accountType !== "CREDIT") continue;

    const category = pluggyCategoryLabel(transaction.category);
    const row = totals.get(category) ?? { category, total: 0, count: 0 };
    row.total += Math.abs(transaction.amount);
    row.count += 1;
    totals.set(category, row);
  }
  return [...totals.values()].sort((a, b) => b.total - a.total);
}

function FlowChart({ currency, rows }: { currency: string; rows: MonthRow[] }) {
  return (
    <Card className="shadow-2xs">
      <CardHeader>
        <CardTitle className="text-base">Entradas e saídas da conta bancária</CardTitle>
        <p className="text-xs text-muted-foreground">Últimos seis meses do recorte · {currency} · somente transações confirmadas</p>
      </CardHeader>
      <CardContent>
        {rows.some((row) => row.incoming > 0 || row.outgoing > 0) ? (
          <ChartContainer config={flowConfig} className="h-64 w-full aspect-auto">
            <BarChart accessibilityLayer data={rows} margin={{ left: 4, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} tickFormatter={(value: number) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value)} />
              <Tooltip content={<ChartTooltipContent formatter={(value, name) => [formatCurrency(Number(value), currency), name === "incoming" ? "Entradas" : "Saídas"]} />} />
              <Bar dataKey="incoming" fill="var(--color-incoming)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="outgoing" fill="var(--color-outgoing)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        ) : (
          <p className="rounded-lg bg-surface-subtle p-4 text-sm text-muted-foreground">Não há movimentações bancárias confirmadas e classificáveis neste recorte.</p>
        )}
      </CardContent>
    </Card>
  );
}

function CardActivityChart({ currency, rows }: { currency: string; rows: CardMonthRow[] }) {
  const hasData = rows.some((row) => row.purchases > 0 || row.credits > 0);
  return (
    <Card className="shadow-2xs">
      <CardHeader>
        <CardTitle className="text-base">Movimentações do cartão</CardTitle>
        <p className="text-xs text-muted-foreground">Últimos seis meses do recorte · {currency} · compras e créditos separados</p>
      </CardHeader>
      <CardContent>
        {hasData ? (
          <ChartContainer config={cardConfig} className="h-64 w-full aspect-auto">
            <BarChart accessibilityLayer data={rows} margin={{ left: 4, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} tickFormatter={(value: number) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value)} />
              <Tooltip content={<ChartTooltipContent formatter={(value, name) => [formatCurrency(Number(value), currency), name === "purchases" ? "Compras (DEBIT)" : "Créditos (CREDIT)"]} />} />
              <Bar dataKey="purchases" fill="var(--color-purchases)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="credits" fill="var(--color-credits)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        ) : (
          <p className="rounded-lg bg-surface-subtle p-4 text-sm text-muted-foreground">Não há compras ou créditos de cartão confirmados e classificáveis neste recorte.</p>
        )}
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Compras são contadas somente como DEBIT positivo; CREDIT negativo aparece separado e não entra nos gastos.</p>
      </CardContent>
    </Card>
  );
}

function CategoryExpenseChart({ currency, rows }: { currency: string; rows: CategoryExpenseRow[] }) {
  return (
    <Card className="shadow-2xs">
      <CardHeader>
        <CardTitle className="text-base">Gastos por categoria</CardTitle>
        <p className="text-xs text-muted-foreground">{currency} · débitos confirmados · pagamentos de fatura excluídos</p>
      </CardHeader>
      <CardContent>
        {rows.length > 0 ? (
          <ChartContainer config={categoryConfig} className="h-72 w-full aspect-auto">
            <BarChart accessibilityLayer data={rows} layout="vertical" margin={{ left: 8, right: 12, top: 4, bottom: 4 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(value: number) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value)} />
              <YAxis type="category" dataKey="category" tickLine={false} axisLine={false} width={145} />
              <Tooltip content={<ChartTooltipContent formatter={(value) => [formatCurrency(Number(value), currency), "Gastos"]} />} />
              <Bar dataKey="total" fill="var(--color-total)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ChartContainer>
        ) : (
          <p className="rounded-lg bg-surface-subtle p-4 text-sm text-muted-foreground">Não há gastos confirmados e classificáveis por categoria neste recorte.</p>
        )}
        {rows.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{rows.reduce((sum, row) => sum + row.count, 0)} lançamento(s). Pagamentos da fatura não entram para evitar duplicidade com compras do cartão.</p>}
      </CardContent>
    </Card>
  );
}

export function PluggyDashboard({ accounts, transactions }: { accounts: readonly PluggyAccount[]; transactions: readonly PluggyTransaction[] }) {
  const accountById = new Map(accounts.map((account) => [account.id, account]));
  const months = lastSixMonthKeys(transactions.filter((transaction) => transaction.status === "POSTED"));
  const bankCurrencies = [...new Set(transactions.filter((transaction) => transaction.status === "POSTED" && accountTypeFor(transaction, accountById) === "BANK").map((transaction) => transaction.currencyCode))].sort();
  const cardCurrencies = [...new Set(transactions.filter((transaction) => transaction.status === "POSTED" && accountTypeFor(transaction, accountById) === "CREDIT").map((transaction) => transaction.currencyCode))].sort();
  const expenseCurrencies = [...new Set(transactions.filter((transaction) => transaction.status === "POSTED" && (accountTypeFor(transaction, accountById) === "BANK" || accountTypeFor(transaction, accountById) === "CREDIT")).map((transaction) => transaction.currencyCode))].sort();

  return (
    <section aria-label="Gráficos da conexão" className="space-y-5">
      {(bankCurrencies.length > 0 || cardCurrencies.length > 0) && (
        <div className="grid gap-4 xl:grid-cols-2">
          {bankCurrencies.map((currency) => <FlowChart key={`bank-${currency}`} currency={currency} rows={buildFlowRows(transactions, accountById, currency, months)} />)}
          {cardCurrencies.map((currency) => <CardActivityChart key={`card-${currency}`} currency={currency} rows={buildCardRows(transactions, accountById, currency, months)} />)}
        </div>
      )}
      {expenseCurrencies.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-2">
          {expenseCurrencies.map((currency) => <CategoryExpenseChart key={`expenses-${currency}`} currency={currency} rows={buildCategoryExpenses(transactions, accountById, currency)} />)}
        </div>
      )}
    </section>
  );
}
