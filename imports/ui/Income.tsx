import React, { useState } from 'react';
import { insertIncome } from '/imports/api/income/methods';
import Button from './Button';

type Source = 'salary' | 'parent' | 'freelance' | 'gift' | 'other';
type AccountType = 'bank-account' | 'mtn-momo' | 'telecel-cash';
interface FormState {
  idempotencyKey: string,
  amount: string;       // string so the input stays controlled without NaN on empty
  source: Source | '';
  description: string;
  occurredAt: string;  
  accountType: AccountType | '';
  isRecurring: boolean;
}

interface FormErrors {
  amount?: string;
  source?: string;
  occurredAt?: string;
  accountType?: string;
}
 
const SOURCES: { value: Source; label: string; icon: string }[] = [
  { value: 'salary', label: 'Salary', icon: '💼' },
  { value: 'parent', label: 'Parent', icon: '👨‍👩‍👧' },
  { value: 'freelance', label: 'Freelance', icon: '🛠️' },
  { value: 'gift', label: 'Gift', icon: '🎁' },
  { value: 'other', label: 'Other', icon: '•••' },
];

const today = (): string => new Date().toISOString().split('T')[0];

// Helpers 
const validate = (form: FormState): FormErrors => {
  const errors: FormErrors = {};
  const parsed = parseFloat(form.amount);

  if (!form.amount || isNaN(parsed) || parsed < 0.01) {
    errors.amount = 'Enter a valid amount (minimum GHS 0.01).';
  }
  if (parsed > 1_000_000) {
    errors.amount = 'Amount cannot exceed GHS 1,000,000.';
  }
  if (!form.source) {
    errors.source = 'Select an income source.';
  }
  if (!form.occurredAt) {
    errors.occurredAt = 'Select a date.';
  }
  if(!form.accountType) {
    errors.accountType = 'Select account type'
  }

  return errors;
};

// Component 
interface IncomeProps {
  onSuccess?: (newId: string) => void;  // e.g. navigate back to dashboard
  onCancel?: () => void;
}


const Income = ({ onSuccess, onCancel }: IncomeProps) => {

  const [form, setForm] = useState<FormState>({
    idempotencyKey: '',
    amount: '',
    source: '',
    description: '',
    occurredAt: today(),
    accountType: '',
    isRecurring: false,
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Field helpers 
  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    // Clear the specific error as soon as the user corrects the field
    if (errors[key as keyof FormErrors]) {
      setErrors(prev => ({ ...prev, [key]: undefined }));
    }
  };

  // Submit
  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(null);

    const idempotencyKey = crypto.randomUUID();
    
    const validationErrors = validate(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    
    try {
      const newId = await insertIncome.callAsync({
        idempotencyKey,
        amount: parseFloat(form.amount),
        source: form.source as Source,
        description: form.description.trim() || undefined,
        occurredAt: new Date(form.occurredAt), 
        accountType: form.accountType as AccountType,
        isRecurring: form.isRecurring,
      });
      
      console.log("newId: ",newId)
      onSuccess?.(newId as any);
    } catch (err: any) {
        console.log('Full error:', err);          // add this line
        setServerError(err?.reason ?? err?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate     // disable browser built-in popups; we handle our own
      aria-label="Add income"
      className="mx-auto w-full max-w-fit border border-gray-300 rounded-xl p-6 
        flex flex-col gap-2 text-gray-100"
    >
      <h1 className="font-bold text-xl text-black">Add income</h1>

      {/* ── Amount ── */}
      <fieldset className="flex flex-col gap-1">
        <legend className="text-xs uppercase tracking-widest text-gray-400 mb-2">
          Amount
        </legend>
        <div className={`
          flex items-baseline gap-2 border rounded-xl px-4 py-3
          focus-within:border-blue-500 transition-colors
          ${errors.amount ? 'border-red-500' : 'border-gray-300'}
        `}>
          <span className="text-gray-600 text-base font-medium">GHS</span>
          <input
            type="text"
            inputMode="numeric"
            id="amount"
            required
            placeholder="0.00"
            value={form.amount}
            onChange={e => setField('amount', e.target.value)}
            aria-describedby={errors.amount ? 'amount-error' : undefined}
            aria-invalid={!!errors.amount}
            className="
              flex-1 bg-transparent border-none outline-none
              font-bold text-xl sm:text-2xl text-gray-600 placeholder-gray-300
            "
          />
        </div>
        {errors.amount && (
          <p id="amount-error" role="alert" className="text-red-400 text-xs mt-1">
            {errors.amount}
          </p>
        )}
      </fieldset>

      {/* ── Source ── */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-xs uppercase tracking-widest text-gray-400 mb-1">
          Source
        </legend>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {SOURCES.map(({ value, label, icon }) => (
            <label
              key={value}
              className={`
                flex items-center gap-2 p-3 rounded-xl border cursor-pointer
                text-sm font-medium transition-colors select-none
                ${form.source === value
                  ? 'border-gray-500 bg-gray-400 text-gray-50'
                  : 'border-gray-300 hover:bg-gray-300 text-gray-600'
                }
              `}
            >
            
              <input
                type="radio"
                name="source"
                value={value}
                checked={form.source === value}
                onChange={() => setField('source', value)}
                className="sr-only"
              />
              <span aria-hidden="true">{icon}</span>
              {label}
            </label>
          ))}
        </div>
        {errors.source && (
          <p role="alert" className="text-red-400 text-xs mt-1">
            {errors.source}
          </p>
        )}
      </fieldset>

      {/* ── Details ── */}
      <fieldset className="flex flex-col gap-3">
        <legend className="text-xs uppercase tracking-widest text-gray-400 mb-1">
          Details
        </legend>

        {/* description */}
        <div className="flex flex-col gap-1">
          <label htmlFor="description" className="text-xs text-gray-400">
            Description <span className="text-gray-600">(optional)</span>
          </label>
          <input
            type="text"
            id="description"
            placeholder="e.g. June salary — ABC Ltd"
            value={form.description}
            onChange={e => setField('description', e.target.value)}
            className="
              bg-transparent border border-gray-300 rounded-xl px-3 py-2
              text-sm text-gray-600 placeholder-gray-400
              focus:outline-none focus:border-gray-500 transition-colors
            "
          />
        </div>

        {/* Date */}
        <div className="flex flex-col gap-1">
          <label htmlFor="date" className="text-xs text-gray-400">Date</label>
          <input
            type="date"
            id="date"
            value={form.occurredAt}
            onChange={e => setField('occurredAt', e.target.value)}
            aria-describedby={errors.occurredAt ? 'date-error' : undefined}
            aria-invalid={!!errors.occurredAt}
            className="
              bg-transparent border border-gray-300 rounded-xl px-3 py-2
              text-sm text-gray-600
              focus:outline-none focus:border-gray-500 transition-colors
              [color-scheme:schema-dark]
            "
          />
          {errors.occurredAt && (
            <p id="date-error" role="alert" className="text-red-400 text-xs">
              {errors.occurredAt}
            </p>
          )}
        </div>

        {/* To account */}
        <div className="flex flex-col gap-1">
          <label htmlFor="account" className="text-xs text-gray-400">
            To account
          </label>
          <select
            id="account"
            value={form.accountType}
            onChange={(e)=> setField('accountType',e.target.value as AccountType)}
            className="
              bg-gray-400 border border-gray-300 rounded-xl px-3 py-2
              text-sm text-white font-bold
              focus:outline-none focus:border-gray-500 transition-colors
            "
          >
            <option value="bank-account">Bank Account</option>
            <option value="mtn-momo">Mtn Momo</option>
            <option value="telecel-cash">Telecel Cash</option>
            
            {/* Future: map over user's real accounts from a subscription */}
          </select>
        </div>

        {/* Recurring */}
        <label className="flex items-center gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            id="recurring_monthly"
            checked={form.isRecurring}
            onChange={e => setField('isRecurring', e.target.checked)}
            className="h-6 w-6 accent-gray-400"
          />
          <span className="text-sm text-gray-600">Recurring monthly</span>
        </label>
      </fieldset>

      {/* ── Server error ── */}
      {serverError && (
        <p role="alert" className="text-red-400 text-sm text-center">
          {serverError}
        </p>
      )}

      {/* ── Actions ── */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="
              flex-1 py-3 rounded-xl border border-gray-600
              text-sm font-medium text-gray-300
              hover:border-gray-400 transition-colors
              disabled:opacity-40
            "
          >
            Cancel
          </button>
        )}
        <Button
          kind='saveIncome'
          type='submit'
          disabled = {loading}
        />
      </div>
    </form>
  );
};

export default Income;