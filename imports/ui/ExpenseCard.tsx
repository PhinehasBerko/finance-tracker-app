import React, { useId } from 'react';
import { money, totalAmount } from '../lib/money';

export interface ExpenseItem {
  name: string;
  category: string;
  unitPrice: number;
  quantity: number;
  occurredAt: string; // YYYY-MM-DD input value
}

export interface ExpenseCardProps {
  item: ExpenseItem;
  canDelete?: boolean;
  onChange: (item: ExpenseItem) => void;
  onDelete?: () => void;
}

const labelCls = 'text-sm font-medium text-gray-700';
const inputCls =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/20';

function parseSafeNumber(rawValue: string, fallback = 0): number {
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const ExpenseCard = ({ item, canDelete = true, onChange, onDelete }: ExpenseCardProps) => {
  const id = useId();
  const subTotal = totalAmount(item.unitPrice, item.quantity);

  const update = <K extends keyof ExpenseItem>(key: K, value: ExpenseItem[K]) => {
    onChange({ ...item, [key]: value });
  };

  return (
    <article className="my-2 flex flex-col gap-3 rounded-xl border border-gray-300 bg-white p-3.5 shadow-2xs">
      <div className="flex items-end gap-2">
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor={`${id}-name`} className={labelCls}>
            Item Name
          </label>
          <input
            id={`${id}-name`}
            type="text"
            required
            placeholder="e.g. Rice (5kg)"
            value={item.name}
            onChange={(e) => update('name', e.target.value)}
            className={inputCls}
          />
        </div>

        {canDelete && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label="Delete expense item"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gray-300 text-gray-500 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
              <path d="M3 6h18" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-category`} className={labelCls}>
            Category
          </label>
          <input
            id={`${id}-category`}
            type="text"
            placeholder="e.g. Groceries"
            value={item.category}
            onChange={(e) => update('category', e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-date`} className={labelCls}>
            Date Occurred
          </label>
          <input
            id={`${id}-date`}
            type="date"
            required
            value={item.occurredAt}
            onChange={(e) => update('occurredAt', e.target.value)}
            className={inputCls}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-qty`} className={labelCls}>
            Qty
          </label>
          <input
            id={`${id}-qty`}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            required
            value={item.quantity}
            onChange={(e) => {
              const nextQty = Math.max(1, Math.trunc(parseSafeNumber(e.target.value, 1)));
              update('quantity', nextQty);
            }}
            className={`${inputCls} tabular-nums`}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-price`} className={labelCls}>
            Unit Price (GHS)
          </label>
          <input
            id={`${id}-price`}
            type="number"
            inputMode="decimal"
            min={0.01}
            step="0.01"
            required
            value={item.unitPrice === 0 ? '' : item.unitPrice}
            placeholder="0.00"
            onChange={(e) => {
              const nextPrice = Math.max(0, parseSafeNumber(e.target.value, 0));
              update('unitPrice', nextPrice);
            }}
            className={`${inputCls} tabular-nums`}
          />
        </div>

        <div className="flex flex-col gap-1">
          <span className={labelCls}>Subtotal</span>
          <output
            htmlFor={`${id}-qty ${id}-price`}
            className="flex h-10 items-center rounded-lg border border-gray-200 bg-gray-50 px-3 text-sm font-bold text-gray-900 tabular-nums"
          >
            {money.format(subTotal)}
          </output>
        </div>
      </div>
    </article>
  );
};

export default ExpenseCard;