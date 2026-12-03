import { useState } from 'react';
import { X } from 'lucide-react';
import { COMPANY_BRANCHES, COMPANY_DEPARTMENTS } from '../data/dashboardSampleData';
import { SupplyItemRecord } from '../types/inventory';

interface StockMovementModalProps {
  item: SupplyItemRecord;
  initialType: 'IN' | 'OUT';
  onClose: () => void;
  onConfirm: (payload: {
    supplyId: number;
    transactionType: 'IN' | 'OUT';
    quantity: number;
    department: string;
    branch: string;
    remarks: string;
  }) => void;
}

export function StockMovementModal({
  item,
  initialType,
  onClose,
  onConfirm,
}: StockMovementModalProps) {
  const [transactionType, setTransactionType] = useState<'IN' | 'OUT'>(
    initialType
  );
  const [quantity, setQuantity] = useState('1');
  const [department, setDepartment] = useState(
    initialType === 'IN' ? 'IT Stockroom' : COMPANY_DEPARTMENTS[0]
  );
  const [branch, setBranch] = useState(item.branch);
  const [remarks, setRemarks] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parsedQty = Number(quantity);
  const validQty = Number.isInteger(parsedQty) && parsedQty >= 1;
  const projectedStock = validQty
    ? transactionType === 'IN'
      ? item.currentStock + parsedQty
      : item.currentStock - parsedQty
    : item.currentStock;

  const handleTypeSwitch = (nextType: 'IN' | 'OUT') => {
    setTransactionType(nextType);
    setErrorMsg(null);
    if (nextType === 'IN') {
      setDepartment('IT Stockroom');
    } else if (department === 'IT Stockroom') {
      setDepartment(COMPANY_DEPARTMENTS[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      setErrorMsg('Quantity must be a whole number of at least 1.');
      return;
    }

    if (transactionType === 'OUT' && parsedQty > item.currentStock) {
      setErrorMsg(
        `Insufficient stock. Available stock for ${item.itemCode} is ${item.currentStock} ${item.unit}.`
      );
      return;
    }

    onConfirm({
      supplyId: item.id,
      transactionType,
      quantity: parsedQty,
      department,
      branch,
      remarks:
        remarks.trim() ||
        (transactionType === 'IN'
          ? 'Stockroom replenishment received'
          : `Issued to ${department} (${branch})`),
    });
  };

  const inputClass =
    'w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-movement-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div>
            <h2
              id="stock-movement-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {transactionType === 'IN'
                ? 'Record Stock In (Replenishment)'
                : 'Record Stock Out (Issuance)'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
              {item.itemCode} · {item.itemName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
            aria-label="Close stock movement modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
        >
          {/* Movement Type Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => handleTypeSwitch('IN')}
              className={`h-8 text-xs font-semibold rounded transition-colors ${
                transactionType === 'IN'
                  ? 'bg-[#16325B] dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Stock In (+)
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('OUT')}
              className={`h-8 text-xs font-semibold rounded transition-colors ${
                transactionType === 'OUT'
                  ? 'bg-[#16325B] dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Stock Out (-)
            </button>
          </div>

          {/* Current Stock Snapshot */}
          <div className="grid grid-cols-3 gap-3 p-3.5 bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-md">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Current Stock</div>
              <div className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                {item.currentStock} {item.unit}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Min. Alert</div>
              <div className="font-mono text-sm font-semibold text-slate-700 dark:text-slate-300 tabular-nums mt-0.5">
                {item.minStockLevel} {item.unit}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Projected Stock</div>
              <div
                className={`font-mono text-sm font-semibold tabular-nums mt-0.5 ${
                  projectedStock < 0
                    ? 'text-rose-700 dark:text-rose-400'
                    : projectedStock === 0
                    ? 'text-rose-700 dark:text-rose-400'
                    : projectedStock <= item.minStockLevel
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {projectedStock} {item.unit}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="movement-qty" className={labelClass}>
                Quantity ({item.unit}) <span className="text-rose-600">*</span>
              </label>
              <input
                id="movement-qty"
                type="number"
                min={1}
                max={transactionType === 'OUT' ? item.currentStock : undefined}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
                required
              />
            </div>

            <div>
              <label htmlFor="movement-branch" className={labelClass}>
                Branch / Office
              </label>
              <select
                id="movement-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className={inputClass}
              >
                {COMPANY_BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="movement-department" className={labelClass}>
              {transactionType === 'IN'
                ? 'Receiving Location / Department'
                : 'Requesting Department'}
            </label>
            <select
              id="movement-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className={inputClass}
            >
              <option value="IT Stockroom">IT Stockroom</option>
              {COMPANY_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="movement-remarks" className={labelClass}>
              Remarks / Reference PO or Ticket
            </label>
            <textarea
              id="movement-remarks"
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={
                transactionType === 'IN'
                  ? 'e.g. PO-2026-502 supplier replenishment delivery'
                  : 'e.g. Issued for Accounting laser printer replacement'
              }
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={transactionType === 'OUT' && item.currentStock === 0}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {transactionType === 'IN'
                ? 'Confirm Stock In'
                : 'Confirm Stock Out'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
