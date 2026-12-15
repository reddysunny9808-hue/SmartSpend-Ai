import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CreditCard,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type Category,
  type PaymentMethod,
  type Transaction,
  type TransactionType,
} from "../types/finance";
import { toLocalIsoDate } from "../lib/demoData";
import { CategoryIcon } from "./CategoryIcon";

export interface TransactionFormPayload {
  id?: string;
  amount: number;
  date: string;
  description: string;
  type: TransactionType;
  category: Category;
  paymentMethod?: PaymentMethod;
  receiptName?: string;
  receiptDataUrl?: string;
}

interface TransactionModalProps {
  open: boolean;
  editingTransaction: Transaction | null;
  onClose: () => void;
  onSave: (data: TransactionFormPayload) => void;
}

function compressReceiptImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read receipt file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Selected file is not a valid image."));
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function TransactionModal({
  open,
  editingTransaction,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(toLocalIsoDate(new Date()));
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category>("food");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "">("upi");
  const [receiptName, setReceiptName] = useState<string | undefined>(undefined);
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | undefined>(undefined);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(String(editingTransaction.amount));
      setDate(editingTransaction.date);
      setDescription(editingTransaction.description);
      setCategory(editingTransaction.category);
      setPaymentMethod(editingTransaction.paymentMethod ?? "");
      setReceiptName(editingTransaction.receiptName);
      setReceiptDataUrl(editingTransaction.receiptDataUrl);
    } else {
      setType("expense");
      setAmount("");
      setDate(toLocalIsoDate(new Date()));
      setDescription("");
      setCategory("food");
      setPaymentMethod("upi");
      setReceiptName(undefined);
      setReceiptDataUrl(undefined);
    }
    setReceiptError(null);
    setErrors({});
  }, [open, editingTransaction]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const availableCategories = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const valid =
      nextType === "expense"
        ? EXPENSE_CATEGORIES.some((c) => c.value === category)
        : INCOME_CATEGORIES.some((c) => c.value === category);
    if (!valid) {
      setCategory(nextType === "expense" ? "food" : "salary");
    }
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setReceiptError("Please upload a PNG, JPG, or WebP receipt image.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setReceiptError("Image is too large (max 6 MB).");
      return;
    }
    try {
      setReceiptError(null);
      const compressed = await compressReceiptImage(file);
      setReceiptName(file.name);
      setReceiptDataUrl(compressed);
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : "Could not process receipt image.");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    const parsedAmount = Number(amount);

    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = "Enter a valid amount greater than ₹0.00.";
    } else if (parsedAmount > 100_000_000) {
      nextErrors.amount = "Amount must be under ₹10,00,00,000.";
    }

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      nextErrors.date = "Select a valid transaction date.";
    }

    const cleanDesc = description.trim();
    if (!cleanDesc) {
      nextErrors.description = "Add a short description (e.g., Weekly groceries or Monthly salary).";
    } else if (cleanDesc.length > 120) {
      nextErrors.description = "Description must be 120 characters or fewer.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      id: editingTransaction?.id,
      amount: Math.round(parsedAmount * 100) / 100,
      date,
      description: cleanDesc,
      type,
      category,
      paymentMethod: paymentMethod || undefined,
      receiptName,
      receiptDataUrl,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-[28px] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200/70 px-6 py-4 dark:border-white/10">
          <div>
            <h2
              id="tx-modal-title"
              className="font-display text-lg font-bold text-slate-950 dark:text-white"
            >
              {editingTransaction ? "Edit Transaction" : "Add Transaction"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Recorded in Indian Rupees (₹) · Saved to your workspace ledger
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="glass-row flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition-colors hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-6" noValidate>
          {/* Expense / Income Toggle Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleTypeChange("expense")}
              aria-pressed={type === "expense"}
              className={`flex items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold transition-all whitespace-nowrap ${
                type === "expense"
                  ? "bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-md shadow-indigo-500/25"
                  : "glass-row text-slate-600 dark:text-slate-300"
              }`}
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("income")}
              aria-pressed={type === "income"}
              className={`flex items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold transition-all whitespace-nowrap ${
                type === "income"
                  ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25"
                  : "glass-row text-slate-600 dark:text-slate-300"
              }`}
            >
              <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              Income
            </button>
          </div>

          {/* Amount (INR) + Date Picker */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-amount"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Amount (INR)
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base font-bold text-indigo-600 dark:text-indigo-400">
                  ₹
                </span>
                <input
                  id="tx-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (errors.amount) setErrors((prev) => ({ ...prev, amount: "" }));
                  }}
                  aria-invalid={Boolean(errors.amount)}
                  className={`glass-input w-full rounded-2xl py-2.5 pl-9 pr-3 font-mono text-base font-bold tabular-nums text-slate-950 outline-none dark:text-white ${
                    errors.amount ? "border-rose-500" : ""
                  }`}
                />
              </div>
              {errors.amount && (
                <p
                  className="mt-1 flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400"
                  role="alert"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.amount}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Date
              </label>
              <div className="relative mt-1.5">
                <Calendar
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="tx-date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    if (errors.date) setErrors((prev) => ({ ...prev, date: "" }));
                  }}
                  aria-invalid={Boolean(errors.date)}
                  className={`glass-input w-full rounded-2xl py-2.5 pl-9 pr-3 font-mono text-sm tabular-nums text-slate-950 outline-none dark:text-white ${
                    errors.date ? "border-rose-500" : ""
                  }`}
                />
              </div>
              {errors.date && (
                <p
                  className="mt-1 flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400"
                  role="alert"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.date}</span>
                </p>
              )}
            </div>
          </div>

          {/* Visual Category Grid with Icons */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Category
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {availableCategories.map((c) => {
                const selected = category === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setCategory(c.value)}
                    aria-pressed={selected}
                    className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                      selected
                        ? "bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white shadow-md shadow-indigo-500/20"
                        : "glass-row text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    <CategoryIcon
                      category={c.value}
                      className={`h-4 w-4 shrink-0 ${
                        selected ? "text-white" : "text-indigo-600 dark:text-indigo-400"
                      }`}
                    />
                    <span className="truncate">{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="tx-description"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <input
              id="tx-description"
              type="text"
              maxLength={120}
              placeholder={
                type === "expense"
                  ? "e.g., Weekly groceries, Metro pass, Hostel mess"
                  : "e.g., Monthly salary, Freelance project, Stipend"
              }
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) setErrors((prev) => ({ ...prev, description: "" }));
              }}
              aria-invalid={Boolean(errors.description)}
              className={`glass-input mt-1.5 w-full rounded-2xl px-3.5 py-2.5 text-sm text-slate-950 outline-none dark:text-white ${
                errors.description ? "border-rose-500" : ""
              }`}
            />
            {errors.description && (
              <p
                className="mt-1 flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400"
                role="alert"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{errors.description}</span>
              </p>
            )}
          </div>

          {/* Optional Payment Method & Receipt Upload */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-payment"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Payment method <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <div className="relative mt-1.5">
                <CreditCard
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <select
                  id="tx-payment"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod | "")}
                  className="glass-input w-full rounded-2xl py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none dark:text-white"
                >
                  <option value="">Not specified</option>
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm.value} value={pm.value}>
                      {pm.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Receipt photo <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleReceiptChange(e)}
                className="sr-only"
                id="tx-receipt-input"
              />
              {receiptDataUrl ? (
                <div className="glass-row mt-1.5 flex items-center justify-between gap-2 rounded-2xl px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <img
                      src={receiptDataUrl}
                      alt="Uploaded receipt preview"
                      className="h-7 w-7 shrink-0 rounded-lg object-cover"
                    />
                    <span className="truncate text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                      {receiptName || "Receipt attached"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptName(undefined);
                      setReceiptDataUrl(undefined);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    aria-label="Remove receipt"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-white hover:text-rose-600 dark:hover:bg-white/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="tx-receipt-input"
                  className="glass-row mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-dashed px-3 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:text-indigo-700 dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Attach receipt</span>
                </label>
              )}
              {receiptError && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400" role="alert">
                  {receiptError}
                </p>
              )}
            </div>
          </div>

          {/* Actions Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200/70 pt-4 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="glass-row rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1] px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 whitespace-nowrap"
            >
              {editingTransaction ? "Update Transaction" : "Save Transaction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
