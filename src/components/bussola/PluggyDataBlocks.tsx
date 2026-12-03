import { ArrowDownLeft, ArrowUpRight, CreditCard, Landmark } from "lucide-react";
import { formatCurrency } from "@/lib/bussola-data";
import {
  formatPluggyDate,
  pluggyAccountTypeLabel,
  pluggyTransactionDirectionLabel,
  pluggyTransactionStatusLabel,
  type PluggyAccount,
  type PluggyTransaction,
} from "@/lib/pluggy";

export function PluggyAccounts({ accounts }: { accounts: readonly PluggyAccount[] }) {
  if (accounts.length === 0) {
    return <p className="mt-3 rounded-xl border border-border bg-surface-subtle p-4 text-sm text-muted-foreground">A sincronização terminou, mas a Pluggy não retornou contas.</p>;
  }
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      {accounts.map((account) => {
        const isCredit = account.type === "CREDIT";
        return (
          <article key={account.id} className="rounded-xl border border-border bg-card p-4 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-foreground">{account.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{pluggyAccountTypeLabel(account)} · {account.currencyCode}</p>
              </div>
              {isCredit ? <CreditCard className="h-5 w-5 shrink-0 text-compass-amber-foreground" aria-hidden="true" /> : <Landmark className="h-5 w-5 shrink-0 text-money-available" aria-hidden="true" />}
            </div>
            <dl className="mt-4 space-y-2 border-t border-border pt-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">{isCredit ? "Dívida atual" : "Saldo atual"}</dt>
                <dd className={`tabular-money font-semibold ${isCredit ? "text-money-debt" : "text-foreground"}`}>{formatCurrency(account.currentBalance, account.currencyCode)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">{isCredit ? "Crédito disponível" : "Disponível"}</dt>
                <dd className="tabular-money font-medium text-foreground">{formatCurrency(account.availableBalance, account.currencyCode)}</dd>
              </div>
              {isCredit && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Limite de crédito</dt>
                  <dd className="tabular-money font-medium text-compass-amber-foreground">{formatCurrency(account.creditLimit, account.currencyCode)}</dd>
                </div>
              )}
            </dl>
          </article>
        );
      })}
    </div>
  );
}

export function PluggyTransactions({
  transactions,
  title,
}: {
  transactions: readonly PluggyTransaction[];
  title: string;
}) {
  if (transactions.length === 0) {
    return <p className="mt-3 rounded-xl border border-border bg-surface-subtle p-4 text-sm text-muted-foreground">Nenhuma transação foi retornada para este recorte.</p>;
  }
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <span className="text-xs text-muted-foreground">{transactions.length} registro(s)</span>
      </div>
      <div className="divide-y divide-border">
        {transactions.map((transaction) => {
          const isCredit = transaction.type === "CREDIT";
          return (
            <article key={transaction.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium text-foreground">{transaction.description}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {formatPluggyDate(transaction.date)} · {transaction.accountName} · {pluggyTransactionStatusLabel(transaction.status)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Categoria: {transaction.category ?? "Não informado"}</p>
              </div>
              <div className="text-right">
                <p className="tabular-money text-sm font-semibold text-foreground">{formatCurrency(transaction.amount, transaction.currencyCode, { signed: true })}</p>
                <p className={`mt-1 inline-flex items-center gap-1 text-[11px] ${isCredit ? "text-money-available" : "text-muted-foreground"}`}>
                  {isCredit ? <ArrowDownLeft className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                  {pluggyTransactionDirectionLabel(transaction.type)}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
