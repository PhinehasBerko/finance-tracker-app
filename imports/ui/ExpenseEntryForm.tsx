import React, { useState } from 'react';
import ExpenseCard, { ExpenseItem } from './ExpenseCard';
import { money, roundCurrency, totalAmount } from '../lib/money';
import Button from './Button';
import { InsertExpenses } from '../api/expenses/methods';

interface FormEntry extends ExpenseItem {
  id: string;
}

function getTodayDateInput(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateInput(dateString: string): Date {
  const [yearStr, monthStr, dayStr] = dateString.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!year || !month || !day) {
    return new Date();
  }

  // Noon local time avoids midnight timezone boundary shifts
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

const createEmptyEntry = (): FormEntry => ({
  id: crypto.randomUUID(),
  name: '',
  category: '',
  quantity: 1,
  unitPrice: 0,
  occurredAt: getTodayDateInput(),
});

const ExpenseEntryForm = () => {
  const [entries, setEntries] = useState<FormEntry[]>(() => [createEmptyEntry()]);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addEntry = () => {
    setEntries((prev) => [...prev, createEmptyEntry()]);
  };

  const updateEntry = (id: string, next: ExpenseItem) => {
    setEntries((prev) => prev.map((entry) => (entry.id === id ? { ...next, id } : entry)));
  };

  const deleteEntry = (id: string) => {
    setEntries((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((entry) => entry.id !== id);
    });
  };

  const batchTotal = roundCurrency(
    entries.reduce((sum, entry) => sum + totalAmount(entry.quantity, entry.unitPrice), 0)
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const preparedItems = entries.map((entry) => ({
      itemName: entry.name.trim(),
      category: entry.category.trim() || 'General',
      quantity: Math.max(1, Math.trunc(entry.quantity)),
      unitPrice: roundCurrency(entry.unitPrice),
      occurredAt: parseDateInput(entry.occurredAt),
    }));

    const hasInvalidName = preparedItems.some((item) => item.itemName.length === 0);
    if (hasInvalidName) {
      setError('Enter a name for every expense item.');
      return;
    }

    const hasInvalidPrice = preparedItems.some(
      (item) => !Number.isFinite(item.unitPrice) || item.unitPrice <= 0
    );
    if (hasInvalidPrice) {
      setError('Unit price must be greater than GH₵0.00 for every item.');
      return;
    }

    setIsSubmitting(true);

    try {
      await InsertExpenses.callAsync({
        idempotencyKey,
        items: preparedItems,
      });

      setEntries([createEmptyEntry()]);
      setIdempotencyKey(crypto.randomUUID());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your expenses.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby="expense-entry-heading"
      className="mx-auto max-w-xl rounded-xl border border-gray-200 bg-gray-50/70 p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 id="expense-entry-heading" className="text-lg font-bold text-gray-900">
          Log Expenses
        </h2>
        <span className="text-sm font-semibold text-gray-700 tabular-nums">
          Total: {money.format(batchTotal)}
        </span>
      </div>

      <div>
        {entries.map((entry) => (
          <ExpenseCard
            key={entry.id}
            item={entry}
            canDelete={entries.length > 1}
            onChange={(next) => updateEntry(entry.id, next)}
            onDelete={() => deleteEntry(entry.id)}
          />
        ))}
      </div>

      <div className="mt-3 flex justify-center">
        <Button type="button" kind="addExpense" onClick={addEntry} />
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-gray-200 pt-3">
        <span className="text-base font-bold text-gray-900 tabular-nums">
          Batch Total: {money.format(batchTotal)}
        </span>
        <Button
          type="submit"
          kind="saveExpense"
          isLoading={isSubmitting}
          disabled={entries.length === 0}
        />
      </div>
    </form>
  );
};

export default ExpenseEntryForm;