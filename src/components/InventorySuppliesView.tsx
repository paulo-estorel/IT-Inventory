import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
  SUPPLY_CATEGORIES,
} from '../data/dashboardSampleData';
import { StockTransactionRecord, SupplyItemRecord } from '../types/inventory';
import { StockMovementModal } from './StockMovementModal';
import { SupplyFormModal } from './SupplyFormModal';

interface InventorySuppliesViewProps {
  supplies: SupplyItemRecord[];
  transactions: StockTransactionRecord[];
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  onAddSupply: (item: SupplyItemRecord) => void;
  onUpdateSupply: (item: SupplyItemRecord) => void;
  onDeleteSupply: (item: SupplyItemRecord) => void;
  onRecordStockMovement: (payload: {
    supplyId: number;
    transactionType: 'IN' | 'OUT';
    quantity: number;
    department: string;
    branch: string;
    remarks: string;
  }) => void;
}

type SortKey =
  | 'itemCode'
  | 'itemName'
  | 'category'
  | 'branch'
  | 'currentStock'
  | 'minStockLevel'
  | 'lastRestockedDate';

type StockAlertStatus = 'Out of Stock' | 'Low Stock Alert' | 'Optimal';

function getStockAlertStatus(item: SupplyItemRecord): StockAlertStatus {
  if (item.currentStock <= 0) return 'Out of Stock';
  if (item.currentStock <= item.minStockLevel) return 'Low Stock Alert';
  return 'Optimal';
}

export function InventorySuppliesView({
  supplies,
  transactions,
  globalSearchQuery,
  onGlobalSearchChange,
  onAddSupply,
  onUpdateSupply,
  onDeleteSupply,
  onRecordStockMovement,
}: InventorySuppliesViewProps) {
  const [activeTab, setActiveTab] = useState<'stock' | 'history'>('stock');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [lowStockOnly, setLowStockOnly] = useState<boolean>(false);
  const [movementTypeFilter, setMovementTypeFilter] = useState<
    'All' | 'IN' | 'OUT'
  >('All');

  const [sortKey, setSortKey] = useState<SortKey>('itemCode');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 8;

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    item: SupplyItemRecord | null;
  }>({ open: false, mode: 'create', item: null });

  const [movementModalState, setMovementModalState] = useState<{
    open: boolean;
    item: SupplyItemRecord | null;
    type: 'IN' | 'OUT';
  }>({ open: false, item: null, type: 'IN' });

  const [deletingItem, setDeletingItem] = useState<SupplyItemRecord | null>(
    null
  );

  const summaryStats = useMemo(() => {
    const totalItems = supplies.length;
    const totalUnits = supplies.reduce((sum, s) => sum + s.currentStock, 0);
    const lowStockItems = supplies.filter(
      (s) => s.currentStock > 0 && s.currentStock <= s.minStockLevel
    );
    const outOfStockItems = supplies.filter((s) => s.currentStock <= 0);
    const alertItemsCount = lowStockItems.length + outOfStockItems.length;

    return {
      totalItems,
      totalUnits,
      lowStockCount: lowStockItems.length,
      outOfStockCount: outOfStockItems.length,
      alertItemsCount,
    };
  }, [supplies]);

  const filteredSupplies = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return supplies
      .filter((item) => {
        if (categoryFilter !== 'All' && item.category !== categoryFilter) {
          return false;
        }
        if (branchFilter !== 'All' && item.branch !== branchFilter) {
          return false;
        }
        if (lowStockOnly && item.currentStock > item.minStockLevel) {
          return false;
        }
        if (q) {
          const haystack = [
            item.itemCode,
            item.itemName,
            item.category,
            item.branch,
            item.unit,
            getStockAlertStatus(item),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const valA = a[sortKey];
        const valB = b[sortKey];
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortDirection === 'asc' ? valA - valB : valB - valA;
        }
        const cmp = String(valA).localeCompare(String(valB));
        return sortDirection === 'asc' ? cmp : -cmp;
      });
  }, [
    supplies,
    categoryFilter,
    branchFilter,
    lowStockOnly,
    globalSearchQuery,
    sortKey,
    sortDirection,
  ]);

  const filteredTransactions = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (
        movementTypeFilter !== 'All' &&
        tx.transactionType !== movementTypeFilter
      ) {
        return false;
      }
      if (
        departmentFilter !== 'All' &&
        tx.department !== departmentFilter
      ) {
        return false;
      }
      if (branchFilter !== 'All' && tx.branch !== branchFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          tx.itemCode,
          tx.itemName,
          tx.department,
          tx.branch,
          tx.performedBy,
          tx.remarks,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    transactions,
    movementTypeFilter,
    departmentFilter,
    branchFilter,
    globalSearchQuery,
  ]);

  const activeListLength =
    activeTab === 'stock'
      ? filteredSupplies.length
      : filteredTransactions.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedSupplies = filteredSupplies.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );
  const paginatedTransactions = filteredTransactions.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const resetFilters = () => {
    setCategoryFilter('All');
    setBranchFilter('All');
    setDepartmentFilter('All');
    setLowStockOnly(false);
    setMovementTypeFilter('All');
    onGlobalSearchChange('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    categoryFilter !== 'All' ||
    branchFilter !== 'All' ||
    departmentFilter !== 'All' ||
    lowStockOnly ||
    movementTypeFilter !== 'All' ||
    globalSearchQuery.trim() !== '';

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#16325B] dark:text-sky-400" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#16325B] dark:text-sky-400" />
    );
  };

  const alertStatusClass = (status: StockAlertStatus) => {
    switch (status) {
      case 'Out of Stock':
        return 'text-rose-700 dark:text-rose-400 font-semibold';
      case 'Low Stock Alert':
        return 'text-amber-700 dark:text-amber-400 font-semibold';
      case 'Optimal':
        return 'text-emerald-700 dark:text-emerald-400 font-medium';
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            IT Supplies &amp; Accessories
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Monitor consumable stockroom levels, Minimum Stock Alert thresholds, Stock In replenishments, and Stock Out issuances.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setFormModalState({ open: true, mode: 'create', item: null })
          }
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Add Supply Item</span>
        </button>
      </div>

      {/* 4 Summary Metrics */}
      <section
        aria-label="IT Supplies Summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Consumable Line Items
          </div>
          <div className="font-mono text-2xl font-semibold text-[#0B192C] dark:text-slate-100 tabular-nums mt-1.5">
            {summaryStats.totalItems}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Tracked SKUs across branches
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Total Units on Hand
          </div>
          <div className="font-mono text-2xl font-semibold text-[#0B192C] dark:text-slate-100 tabular-nums mt-1.5">
            {summaryStats.totalUnits}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Combined stockroom inventory
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Minimum Stock Alerts
          </div>
          <div className="font-mono text-2xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums mt-1.5">
            {summaryStats.lowStockCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            At or below reorder threshold
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Out of Stock
          </div>
          <div className="font-mono text-2xl font-semibold text-rose-700 dark:text-rose-400 tabular-nums mt-1.5">
            {summaryStats.outOfStockCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Immediate restock required
          </div>
        </div>
      </section>

      {/* Actionable Minimum Stock Alert Notice */}
      {summaryStats.alertItemsCount > 0 && (
        <div
          role="status"
          className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-xs text-slate-800 dark:text-slate-200">
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                Minimum Stock Alert:
              </span>{' '}
              {summaryStats.alertItemsCount}{' '}
              {summaryStats.alertItemsCount === 1 ? 'consumable item is' : 'consumable items are'}{' '}
              at or below minimum threshold ({summaryStats.outOfStockCount} out of stock,{' '}
              {summaryStats.lowStockCount} low stock).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('stock');
              setLowStockOnly((prev) => !prev);
              setCurrentPage(1);
            }}
            className="px-3 py-1.5 text-xs font-semibold text-[#16325B] dark:text-amber-200 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-amber-900/40 rounded-md whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            {lowStockOnly ? 'Show All Stock Items' : 'Filter Alert Items'}
          </button>
        </div>
      )}

      {/* Main Card Container */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {/* Segmented Tabs + Filter Toolbar */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 self-start">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('stock');
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'stock'
                    ? 'bg-[#16325B] dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Current Stock Levels ({filteredSupplies.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('history');
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'history'
                    ? 'bg-[#16325B] dark:bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Transaction History ({filteredTransactions.length})
              </button>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          {/* Search & Dropdown Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearchQuery}
                onChange={(e) => {
                  onGlobalSearchChange(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={
                  activeTab === 'stock'
                    ? 'Search code, item, category...'
                    : 'Search item, department, remarks...'
                }
                aria-label="Search supplies"
                className="w-full h-9 pl-8 pr-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
            </div>

            {activeTab === 'stock' ? (
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by supply category"
                className="h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              >
                <option value="All">All Categories</option>
                {SUPPLY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={movementTypeFilter}
                onChange={(e) => {
                  setMovementTypeFilter(
                    e.target.value as 'All' | 'IN' | 'OUT'
                  );
                  setCurrentPage(1);
                }}
                aria-label="Filter by movement type"
                className="h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              >
                <option value="All">All Movements (In &amp; Out)</option>
                <option value="IN">Stock In Only</option>
                <option value="OUT">Stock Out Only</option>
              </select>
            )}

            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by branch"
              className="h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            >
              <option value="All">All Branches</option>
              {COMPANY_BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            {activeTab === 'stock' ? (
              <button
                type="button"
                onClick={() => {
                  setLowStockOnly((prev) => !prev);
                  setCurrentPage(1);
                }}
                className={`h-9 px-3 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  lowStockOnly
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 font-semibold'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {lowStockOnly ? 'Showing Low / Out of Stock' : 'Low Stock Alerts Only'}
              </button>
            ) : (
              <select
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by department"
                className="h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              >
                <option value="All">All Departments</option>
                <option value="IT Stockroom">IT Stockroom</option>
                {COMPANY_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Summary Table of Current Stock Levels */}
        {activeTab === 'stock' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('itemCode')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      <span>Item Code</span>
                      {renderSortIcon('itemCode')}
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('itemName')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      <span>Consumable Item</span>
                      {renderSortIcon('itemName')}
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('category')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      <span>Category</span>
                      {renderSortIcon('category')}
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('branch')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      <span>Branch</span>
                      {renderSortIcon('branch')}
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('currentStock')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      <span>Current Stock</span>
                      {renderSortIcon('currentStock')}
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('minStockLevel')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      <span>Min. Stock Alert</span>
                      {renderSortIcon('minStockLevel')}
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">Alert Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('lastRestockedDate')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      <span>Last Restocked</span>
                      {renderSortIcon('lastRestockedDate')}
                    </button>
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {paginatedSupplies.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-10 px-4 text-center text-slate-500 dark:text-slate-400"
                    >
                      No consumable supplies match the current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedSupplies.map((item) => {
                    const alertStatus = getStockAlertStatus(item);
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono font-medium text-[#16325B] dark:text-sky-400 whitespace-nowrap">
                          {item.itemCode}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {item.itemName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Unit: {item.unit}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.category}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.branch}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                          {item.currentStock} {item.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {item.minStockLevel} {item.unit}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={alertStatusClass(alertStatus)}>
                            {alertStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {item.lastRestockedDate}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setMovementModalState({
                                  open: true,
                                  item,
                                  type: 'IN',
                                })
                              }
                              title="Stock In"
                              aria-label={`Stock In for ${item.itemCode}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded transition-colors whitespace-nowrap shrink-0"
                            >
                              <Plus className="h-3 w-3" />
                              <span>In</span>
                            </button>
                            <button
                              type="button"
                              disabled={item.currentStock <= 0}
                              onClick={() =>
                                setMovementModalState({
                                  open: true,
                                  item,
                                  type: 'OUT',
                                })
                              }
                              title="Stock Out"
                              aria-label={`Stock Out for ${item.itemCode}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#16325B] dark:text-sky-300 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                            >
                              <Minus className="h-3 w-3" />
                              <span>Out</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setFormModalState({
                                  open: true,
                                  mode: 'edit',
                                  item,
                                })
                              }
                              title="Edit supply item"
                              aria-label={`Edit ${item.itemCode}`}
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingItem(item)}
                              title="Delete supply item"
                              aria-label={`Delete ${item.itemCode}`}
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Transaction History Ledger */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 whitespace-nowrap">Date &amp; Time</th>
                  <th className="py-3 px-4 whitespace-nowrap">Movement</th>
                  <th className="py-3 px-4 whitespace-nowrap">Item Code &amp; Name</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Qty</th>
                  <th className="py-3 px-4 whitespace-nowrap">Department &amp; Branch</th>
                  <th className="py-3 px-4 whitespace-nowrap">Performed By</th>
                  <th className="py-3 px-4 whitespace-nowrap">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {paginatedTransactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 px-4 text-center text-slate-500 dark:text-slate-400"
                    >
                      No stock transactions match the current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {tx.transactionDate}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={
                            tx.transactionType === 'IN'
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : 'text-[#16325B] dark:text-sky-400 font-semibold'
                          }
                        >
                          {tx.transactionType === 'IN' ? 'Stock In' : 'Stock Out'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-[11px] font-semibold text-[#16325B] dark:text-sky-400">
                          {tx.itemCode}
                        </div>
                        <div className="text-slate-900 dark:text-slate-100 font-medium">
                          {tx.itemName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            tx.transactionType === 'IN'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }
                        >
                          {tx.transactionType === 'IN' ? '+' : '-'}
                          {tx.quantity} {tx.unit}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-slate-900 dark:text-slate-100">{tx.department}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {tx.branch}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {tx.performedBy}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                        {tx.remarks}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <div>
            Showing{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {activeListLength === 0 ? 0 : (safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, activeListLength)}
            </span>{' '}
            of{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {activeListLength}
            </span>{' '}
            {activeTab === 'stock' ? 'supply items' : 'stock transactions'}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              aria-label="Previous page"
              className="p-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono px-2 tabular-nums text-slate-700 dark:text-slate-300">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              aria-label="Next page"
              className="p-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Add / Edit Supply Modal */}
      {formModalState.open && (
        <SupplyFormModal
          mode={formModalState.mode}
          initialItem={formModalState.item}
          existingItems={supplies}
          onClose={() =>
            setFormModalState({ open: false, mode: 'create', item: null })
          }
          onSave={(savedItem) => {
            if (formModalState.mode === 'create') {
              onAddSupply(savedItem);
            } else {
              onUpdateSupply(savedItem);
            }
            setFormModalState({ open: false, mode: 'create', item: null });
          }}
        />
      )}

      {/* Stock In / Stock Out Modal */}
      {movementModalState.open && movementModalState.item && (
        <StockMovementModal
          item={movementModalState.item}
          initialType={movementModalState.type}
          onClose={() =>
            setMovementModalState({ open: false, item: null, type: 'IN' })
          }
          onConfirm={(payload) => {
            onRecordStockMovement(payload);
            setMovementModalState({ open: false, item: null, type: 'IN' });
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-supply-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl p-6 space-y-4">
            <h3
              id="delete-supply-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Remove Supply Item
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to remove{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {deletingItem.itemName}
              </span>{' '}
              (<span className="font-mono">{deletingItem.itemCode}</span>)? Existing historical ledger entries will remain in transaction history.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSupply(deletingItem);
                  setDeletingItem(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
              >
                Delete Item
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
