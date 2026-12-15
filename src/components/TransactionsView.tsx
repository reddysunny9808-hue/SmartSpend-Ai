import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Download,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  type Category,
  type Transaction,
  type TransactionType,
} from "../types/finance";
import { formatCurrency, formatShortDate } from "../lib/analytics";
import { CategoryIcon } from "./CategoryIcon";
import { ConfirmDialog } from "./ConfirmDialog";

interface TransactionsViewProps {
  transactions: Transaction[];
  demoCount: number;
  externalSearch?: string;
  onExternalSearchChange?: (query: string) => void;
  onAdd: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onRemoveDemoData: () => void;
  onRestoreDemoData: () => void;
}

type SortOption = "date-desc" | "date-asc" | "amount-desc" | "amount-asc";

const CATEGORY_COLOR_MAP: Record<string, string> = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.value, c.color])
);

export function TransactionsView({
  transactions,
  demoCount,
  externalSearch,
  onExternalSearchChange,
  onAdd,
  onEdit,
  onDelete,
  onRemoveDemoData,
  onRestoreDemoData,
}: TransactionsViewProps) {
  const [localSearch, setLocalSearch] = useState(externalSearch ?? "");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | Category>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("date-desc");

  const [pendingDeleteTx, setPendingDeleteTx] = useState<Transaction | null>(null);
  const [confirmRemoveDemoOpen, setConfirmRemoveDemoOpen] = useState(false);
  const [previewReceiptTx, setPreviewReceiptTx] = useState<Transaction | null>(null);

  useEffect(() => {
    if (externalSearch !== undefined && externalSearch !== localSearch) {
      setLocalSearch(externalSearch);
    }
  }, [externalSearch]);

  const search = externalSearch !== undefined ? externalSearch : localSearch;
  const setSearch = (val: string) => {
    setLocalSearch(val);
    onExternalSearchChange?.(val);
  };

  const allCategoryOptions = useMemo(() => {
    const map = new Map<Category, string>();
    for (const c of EXPENSE_CATEGORIES) map.set(c.value, c.label);
    for (const c of INCOME_CATEGORIES) map.set(c.value, c.label);
    return Array.from(map.entries());
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (typeFilter !== "all" && t.type !== typeFilter) return false;
        if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
        if (dateFrom && t.date < dateFrom) return false;
        if (dateTo && t.date > dateTo) return false;
        if (q) {
          const pm = t.paymentMethod ? PAYMENT_METHOD_LABELS[t.paymentMethod] : "";
          const hay =
            `${t.description} ${CATEGORY_LABELS[t.category]} ${t.type} ${t.date} ${pm}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "date-desc") return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
        if (sortBy === "date-asc") return a.date > b.date ? 1 : a.date < b.date ? -1 : 0;
        if (sortBy === "amount-desc") return b.amount - a.amount;
        return a.amount - b.amount;
      });
  }, [transactions, search, typeFilter, categoryFilter, dateFrom, dateTo, sortBy]);

  const filteredTotals = useMemo(() => {
    const income = filtered.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const expense = filtered.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [filtered]);

  const hasActiveFilters =
    search.trim() !== "" ||
    typeFilter !== "all" ||
    categoryFilter !== "all" ||
    dateFrom !== "" ||
    dateTo !== "";

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setCategoryFilter("all");
    setDateFrom("");
    setDateTo("");
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) return;
    const header = [
      "Date",
      "Type",
      "Category",
      "Payment Method",
      "Description",
      "Amount (INR)",
      "Sample Data",
    ];
    const rows = filtered.map((t) => [
      t.date,
      t.type,
      CATEGORY_LABELS[t.category],
      t.paymentMethod ? PAYMENT_METHOD_LABELS[t.paymentMethod] : "",
      `"${t.description.replace(/"/g, '""')}"`,
      t.type === "expense" ? (-t.amount).toFixed(2) : t.amount.toFixed(2),
      t.isDemo ? "Yes" : "No",
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `smartspend-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Unified Frosted Glass Totals Strip */}
      <section className="glass-panel grid grid-cols-1 divide-y divide-slate-200/70 overflow-hidden rounded-[24px] dark:divide-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5 sm:p-6">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Filtered Income ({filtered.filter((t) => t.type === "income").length})
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            +{formatCurrency(filteredTotals.income)}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Filtered Expenses ({filtered.filter((t) => t.type === "expense").length})
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
            -{formatCurrency(filteredTotals.expense)}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Net Cashflow ({filtered.length} {filtered.length === 1 ? "entry" : "entries"})
          </p>
          <p
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              filteredTotals.net >= 0
                ? "text-indigo-700 dark:text-indigo-300"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {formatCurrency(filteredTotals.net, filteredTotals.net > 0)}
          </p>
        </div>
      </section>

      {/* Frosted Filter & Search Command Bar */}
      <div className="glass-panel rounded-[24px] p-5">
        <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search description, category, or UPI..."
                aria-label="Search transactions"
                className="glass-input w-full rounded-full py-2 pl-10 pr-8 text-sm text-slate-950 outline-none transition-all dark:text-white"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filter by transaction type"
              className="glass-row inline-flex shrink-0 items-center gap-1 rounded-full p-1"
            >
              {(["all", "expense", "income"] as const).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTypeFilter(val)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                    typeFilter === val
                      ? "bg-[#4F46E5] text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  {val === "all" ? "All" : val === "expense" ? "Expenses" : "Income"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as "all" | Category)}
              className="glass-input rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 outline-none dark:text-slate-200"
            >
              <option value="all">All categories</option>
              {allCategoryOptions.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>

            <div className="glass-input flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Filter start date"
                className="bg-transparent font-mono text-xs text-slate-700 outline-none dark:text-slate-200"
              />
              <span className="text-slate-400">–</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="Filter end date"
                className="bg-transparent font-mono text-xs text-slate-700 outline-none dark:text-slate-200"
              />
            </div>

            <select
              aria-label="Sort transactions"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="glass-input rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 outline-none dark:text-slate-200"
            >
              <option value="date-desc">Newest first</option>
              <option value="date-asc">Oldest first</option>
              <option value="amount-desc">Highest amount</option>
              <option value="amount-asc">Lowest amount</option>
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="glass-row inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-slate-800 transition-all hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-45 dark:text-slate-100 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Status & Sample Data Strip */}
        <div className="mt-4 flex flex-col justify-between gap-2 border-t border-slate-200/70 pt-3.5 text-xs dark:border-white/10 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-400">
            <span>
              Showing{" "}
              <strong className="font-mono text-slate-950 dark:text-white">{filtered.length}</strong>{" "}
              of{" "}
              <strong className="font-mono text-slate-950 dark:text-white">
                {transactions.length}
              </strong>{" "}
              transactions
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-800 dark:text-indigo-300"
              >
                Reset filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {demoCount > 0 ? (
              <button
                type="button"
                onClick={() => setConfirmRemoveDemoOpen(true)}
                className="inline-flex items-center gap-1 font-semibold text-slate-600 transition-colors hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove {demoCount} sample entries
              </button>
            ) : (
              <button
                type="button"
                onClick={onRestoreDemoData}
                className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-800 dark:text-indigo-300 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Load sample data
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Frosted Transactions Ledger Table & Mobile Cards */}
      <div className="glass-panel overflow-hidden rounded-[24px]">
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="font-display text-base font-bold text-slate-950 dark:text-white">
              Your ledger is empty
            </p>
            <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Log your Indian Rupee (₹) income and daily expenses to start tracking trends.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onAdd}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25"
              >
                <Plus className="h-4 w-4" />
                Add First Transaction
              </button>
              <button
                type="button"
                onClick={onRestoreDemoData}
                className="glass-row rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Restore sample data
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-950 dark:text-white">
              No transactions match your current filters
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try adjusting your date range, category, or search term.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="glass-row mt-4 rounded-full px-4 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Data Grid */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 bg-white/50 text-xs font-semibold text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400">
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5">Description</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Payment</th>
                    <th className="px-5 py-3.5 text-right">Amount</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/8">
                  {filtered.map((tx) => {
                    const accent =
                      tx.type === "income"
                        ? "#10b981"
                        : CATEGORY_COLOR_MAP[tx.category] ?? "#6366f1";
                    return (
                      <tr
                        key={tx.id}
                        className="transition-colors hover:bg-white/65 dark:hover:bg-white/5"
                      >
                        <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatShortDate(tx.date)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                              style={{ backgroundColor: `${accent}20`, color: accent }}
                            >
                              <CategoryIcon category={tx.category} className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 font-semibold text-slate-950 dark:text-white">
                                <span className="truncate">{tx.description}</span>
                                {tx.receiptDataUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewReceiptTx(tx)}
                                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-500/12 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                                  >
                                    <Paperclip className="h-3 w-3" />
                                    Receipt
                                  </button>
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <span>{tx.type === "income" ? "Income" : "Expense"}</span>
                                {tx.isDemo && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Sample data</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <span className="inline-flex rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                            {CATEGORY_LABELS[tx.category]}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                          {tx.paymentMethod ? PAYMENT_METHOD_LABELS[tx.paymentMethod] : "—"}
                        </td>
                        <td
                          className={`whitespace-nowrap px-5 py-3.5 text-right font-mono text-sm font-bold tabular-nums ${
                            tx.type === "income"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-slate-950 dark:text-white"
                          }`}
                        >
                          {tx.type === "income"
                            ? `+${formatCurrency(tx.amount)}`
                            : `-${formatCurrency(tx.amount)}`}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              aria-label={`Edit ${tx.description}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteTx(tx)}
                              aria-label={`Delete ${tx.description}`}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="divide-y divide-slate-200/60 dark:divide-white/10 md:hidden">
              {filtered.map((tx) => {
                const accent =
                  tx.type === "income" ? "#10b981" : CATEGORY_COLOR_MAP[tx.category] ?? "#6366f1";
                return (
                  <div key={tx.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                          style={{ backgroundColor: `${accent}20`, color: accent }}
                        >
                          <CategoryIcon category={tx.category} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-950 dark:text-white">
                            {tx.description}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span>{CATEGORY_LABELS[tx.category]}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatShortDate(tx.date)}
                            </span>
                            {tx.paymentMethod && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{PAYMENT_METHOD_LABELS[tx.paymentMethod]}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
                          tx.type === "income"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-slate-950 dark:text-white"
                        }`}
                      >
                        {tx.type === "income"
                          ? `+${formatCurrency(tx.amount)}`
                          : `-${formatCurrency(tx.amount)}`}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-2">
                      {tx.receiptDataUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewReceiptTx(tx)}
                          className="glass-row inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                        >
                          <Paperclip className="h-3 w-3" />
                          Receipt
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEdit(tx)}
                        className="glass-row inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteTx(tx)}
                        className="glass-row inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Confirmation Dialog for Deleting a Transaction */}
      <ConfirmDialog
        open={Boolean(pendingDeleteTx)}
        title="Delete transaction?"
        description={
          pendingDeleteTx
            ? `Remove "${pendingDeleteTx.description}" (${formatCurrency(pendingDeleteTx.amount)}) from your ledger? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Transaction"
        tone="danger"
        onConfirm={() => {
          if (pendingDeleteTx) {
            onDelete(pendingDeleteTx.id);
            setPendingDeleteTx(null);
          }
        }}
        onCancel={() => setPendingDeleteTx(null)}
      />

      {/* Confirmation Dialog for Removing Sample Data */}
      <ConfirmDialog
        open={confirmRemoveDemoOpen}
        title="Remove all sample data?"
        description={`This will permanently delete all ${demoCount} sample INR entries while keeping every transaction you added manually.`}
        confirmLabel="Remove Sample Data"
        tone="danger"
        onConfirm={() => {
          onRemoveDemoData();
          setConfirmRemoveDemoOpen(false);
        }}
        onCancel={() => setConfirmRemoveDemoOpen(false)}
      />

      {/* Frosted Receipt Image Preview Modal */}
      {previewReceiptTx?.receiptDataUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Receipt preview"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPreviewReceiptTx(null);
          }}
        >
          <div className="glass-panel w-full max-w-lg overflow-hidden rounded-[26px] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-4 dark:border-white/10">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-slate-950 dark:text-white">
                  {previewReceiptTx.description}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {previewReceiptTx.receiptName || "Attached receipt"} ·{" "}
                  {formatCurrency(previewReceiptTx.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewReceiptTx(null)}
                aria-label="Close receipt preview"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-white/70 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4">
              <img
                src={previewReceiptTx.receiptDataUrl}
                alt={`Receipt for ${previewReceiptTx.description}`}
                className="mx-auto max-h-[65vh] rounded-2xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
