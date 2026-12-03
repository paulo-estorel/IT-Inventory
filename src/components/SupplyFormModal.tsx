import { useState } from 'react';
import { X } from 'lucide-react';
import {
  COMPANY_BRANCHES,
  SUPPLY_CATEGORIES,
  SUPPLY_UNITS,
} from '../data/dashboardSampleData';
import { SupplyCategory, SupplyItemRecord } from '../types/inventory';

interface SupplyFormModalProps {
  mode: 'create' | 'edit';
  initialItem?: SupplyItemRecord | null;
  existingItems: SupplyItemRecord[];
  onClose: () => void;
  onSave: (item: SupplyItemRecord) => void;
}

const CATEGORY_CODE_MAP: Record<SupplyCategory, string> = {
  'Printer Ink': 'INK',
  Toner: 'TNR',
  'LAN Cables': 'LAN',
  'HDMI Cables': 'HDM',
  Keyboard: 'KBD',
  Mouse: 'MSE',
  'Flash Drives': 'USB',
  'Other IT Supplies': 'OTH',
};

function generateSuggestedCode(
  category: SupplyCategory,
  existingItems: SupplyItemRecord[]
): string {
  const prefix = `SUP-${CATEGORY_CODE_MAP[category]}`;
  const matchingCount = existingItems.filter((item) =>
    item.itemCode.startsWith(prefix)
  ).length;
  let seq = matchingCount + 1;
  let candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
  while (
    existingItems.some(
      (item) => item.itemCode.toLowerCase() === candidate.toLowerCase()
    )
  ) {
    seq += 1;
    candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
  }
  return candidate;
}

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function SupplyFormModal({
  mode,
  initialItem,
  existingItems,
  onClose,
  onSave,
}: SupplyFormModalProps) {
  const nextId =
    existingItems.length > 0
      ? Math.max(...existingItems.map((i) => i.id)) + 1
      : 801;

  const initialCategory: SupplyCategory = initialItem?.category ?? 'Toner';
  const [category, setCategory] = useState<SupplyCategory>(initialCategory);
  const [itemCode, setItemCode] = useState(
    initialItem?.itemCode ??
      generateSuggestedCode(initialCategory, existingItems)
  );
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(
    mode === 'edit'
  );
  const [itemName, setItemName] = useState(initialItem?.itemName ?? '');
  const [branch, setBranch] = useState(
    initialItem?.branch ?? COMPANY_BRANCHES[0]
  );
  const [unit, setUnit] = useState(initialItem?.unit ?? 'pcs');
  const [currentStock, setCurrentStock] = useState(
    initialItem ? String(initialItem.currentStock) : '10'
  );
  const [minStockLevel, setMinStockLevel] = useState(
    initialItem ? String(initialItem.minStockLevel) : '5'
  );
  const [lastRestockedDate, setLastRestockedDate] = useState(
    initialItem?.lastRestockedDate ?? todayDate()
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCategoryChange = (nextCategory: SupplyCategory) => {
    setCategory(nextCategory);
    if (mode === 'create' && !codeManuallyEdited) {
      setItemCode(generateSuggestedCode(nextCategory, existingItems));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedCode = itemCode.trim().toUpperCase();
    const trimmedName = itemName.trim();

    if (!trimmedCode || !trimmedName) {
      setErrorMsg('Item Code and Consumable Item Name are required.');
      return;
    }

    const duplicate = existingItems.some(
      (i) =>
        i.itemCode.toLowerCase() === trimmedCode.toLowerCase() &&
        (mode === 'create' || i.id !== initialItem?.id)
    );
    if (duplicate) {
      setErrorMsg(
        `Item Code "${trimmedCode}" already exists. Please use a unique code.`
      );
      return;
    }

    const stockQty = Number(currentStock);
    const minAlertQty = Number(minStockLevel);

    if (!Number.isInteger(stockQty) || stockQty < 0) {
      setErrorMsg('Current Stock must be a whole number of 0 or greater.');
      return;
    }

    if (!Number.isInteger(minAlertQty) || minAlertQty < 0) {
      setErrorMsg(
        'Minimum Stock Alert threshold must be a whole number of 0 or greater.'
      );
      return;
    }

    const now = nowTimestamp();
    const record: SupplyItemRecord = {
      id: mode === 'edit' && initialItem ? initialItem.id : nextId,
      itemCode: trimmedCode,
      itemName: trimmedName,
      category,
      branch,
      unit: unit.trim() || 'pcs',
      currentStock: stockQty,
      minStockLevel: minAlertQty,
      lastRestockedDate: lastRestockedDate || todayDate(),
      dateCreated:
        mode === 'edit' && initialItem ? initialItem.dateCreated : now,
      lastUpdated: now,
    };

    onSave(record);
  };

  const inputClass =
    'w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supply-form-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div>
            <h2
              id="supply-form-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {mode === 'create'
                ? 'Add IT Consumable / Supply Item'
                : `Edit Supply Item · ${initialItem?.itemCode}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Configure stockroom quantity and Minimum Stock Alert threshold for replenishment tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
            aria-label="Close supply form"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
        >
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
              <label htmlFor="supply-category" className={labelClass}>
                Supply Category <span className="text-rose-600">*</span>
              </label>
              <select
                id="supply-category"
                value={category}
                onChange={(e) =>
                  handleCategoryChange(e.target.value as SupplyCategory)
                }
                className={inputClass}
              >
                {SUPPLY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="supply-code" className={labelClass}>
                Item Code <span className="text-rose-600">*</span>
              </label>
              <input
                id="supply-code"
                type="text"
                value={itemCode}
                onChange={(e) => {
                  setCodeManuallyEdited(true);
                  setItemCode(e.target.value);
                }}
                placeholder="e.g. SUP-TNR-002"
                className={`${inputClass} font-mono uppercase`}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="supply-name" className={labelClass}>
              Consumable / Accessory Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="supply-name"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g. HP 58A Black LaserJet Toner Cartridge"
              className={inputClass}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="supply-branch" className={labelClass}>
                Stockroom Branch / Office
              </label>
              <select
                id="supply-branch"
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

            <div>
              <label htmlFor="supply-unit" className={labelClass}>
                Unit of Measure
              </label>
              <select
                id="supply-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className={inputClass}
              >
                {SUPPLY_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="supply-current-stock" className={labelClass}>
                Current Stock <span className="text-rose-600">*</span>
              </label>
              <input
                id="supply-current-stock"
                type="number"
                min={0}
                step={1}
                value={currentStock}
                onChange={(e) => setCurrentStock(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
                required
              />
            </div>

            <div>
              <label htmlFor="supply-min-alert" className={labelClass}>
                Minimum Stock Alert <span className="text-rose-600">*</span>
              </label>
              <input
                id="supply-min-alert"
                type="number"
                min={0}
                step={1}
                value={minStockLevel}
                onChange={(e) => setMinStockLevel(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
                required
              />
            </div>

            <div>
              <label htmlFor="supply-restocked" className={labelClass}>
                Last Restocked Date
              </label>
              <input
                id="supply-restocked"
                type="date"
                value={lastRestockedDate}
                onChange={(e) => setLastRestockedDate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div className="rounded-md bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-slate-400">
            Items whose <span className="font-semibold text-slate-800 dark:text-slate-200">Current Stock</span> falls at or below the{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">Minimum Stock Alert</span> threshold are automatically flagged for procurement replenishment.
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
              className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md"
            >
              {mode === 'create' ? 'Save Supply Item' : 'Update Supply Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
