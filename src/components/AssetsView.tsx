import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
} from '../data/dashboardSampleData';
import { AssetRecord, AssetStatus, EmployeeRecord } from '../types/inventory';
import { AssetDetailsModal } from './AssetDetailsModal';
import { AssetFormModal } from './AssetFormModal';
import { QrScannerModal } from './QrScannerModal';

interface AssetsViewProps {
  assets: AssetRecord[];
  employees: EmployeeRecord[];
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  onAddAsset: (asset: AssetRecord) => void;
  onUpdateAsset: (asset: AssetRecord) => void;
  onDeleteAsset: (asset: AssetRecord) => void;
}

type SortKey =
  | 'id'
  | 'assetTag'
  | 'assetName'
  | 'category'
  | 'branch'
  | 'purchaseCost'
  | 'warrantyExpiration'
  | 'status';

export function AssetsView({
  assets,
  employees,
  globalSearchQuery,
  onGlobalSearchChange,
  onAddAsset,
  onUpdateAsset,
  onDeleteAsset,
}: AssetsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey>('id');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 8;

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    asset: AssetRecord | null;
  }>({ open: false, mode: 'create', asset: null });

  const [viewingAsset, setViewingAsset] = useState<AssetRecord | null>(null);
  const [deletingAsset, setDeletingAsset] = useState<AssetRecord | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const filteredAssets = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return assets
      .filter((asset) => {
        if (categoryFilter !== 'All' && asset.category !== categoryFilter) {
          return false;
        }
        if (
          departmentFilter !== 'All' &&
          asset.department !== departmentFilter
        ) {
          return false;
        }
        if (branchFilter !== 'All' && asset.branch !== branchFilter) {
          return false;
        }
        if (statusFilter !== 'All' && asset.status !== statusFilter) {
          return false;
        }
        if (q) {
          const haystack = [
            String(asset.id),
            asset.assetTag,
            asset.assetName,
            asset.category,
            asset.brand,
            asset.model,
            asset.serialNumber,
            asset.hostname,
            asset.ipAddress,
            asset.macAddress,
            asset.department,
            asset.branch,
            asset.assignedEmployee ?? '',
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
    assets,
    categoryFilter,
    departmentFilter,
    branchFilter,
    statusFilter,
    globalSearchQuery,
    sortKey,
    sortDirection,
  ]);

  const totalFilteredValue = useMemo(
    () => filteredAssets.reduce((sum, item) => sum + item.purchaseCost, 0),
    [filteredAssets]
  );

  const totalPages = Math.max(1, Math.ceil(filteredAssets.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAssets = filteredAssets.slice(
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
    setDepartmentFilter('All');
    setBranchFilter('All');
    setStatusFilter('All');
    onGlobalSearchChange('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    categoryFilter !== 'All' ||
    departmentFilter !== 'All' ||
    branchFilter !== 'All' ||
    statusFilter !== 'All' ||
    globalSearchQuery.trim() !== '';

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return (
        <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#16325B] dark:text-sky-400" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#16325B] dark:text-sky-400" />
    );
  };

  const statusTextClass = (status: AssetStatus) => {
    switch (status) {
      case 'Available':
        return 'text-emerald-700 dark:text-emerald-400 font-medium';
      case 'Assigned':
        return 'text-[#16325B] dark:text-sky-400 font-medium';
      case 'Under Maintenance':
        return 'text-amber-700 dark:text-amber-400 font-medium';
      case 'Defective':
        return 'text-rose-700 dark:text-rose-400 font-medium';
      case 'Retired':
        return 'text-slate-500 dark:text-slate-400 font-medium';
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            IT Asset Registry
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {filteredAssets.length}
            </span>{' '}
            assets matching criteria · Total valuation{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              ₱
              {totalFilteredValue.toLocaleString('en-PH', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#16325B] dark:text-sky-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <QrCode className="h-4 w-4" />
            <span>Scan QR Tag</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setFormModalState({ open: true, mode: 'create', asset: null })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add Asset</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar & Tabular Data Grid */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearchQuery}
              onChange={(e) => {
                onGlobalSearchChange(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search tag, name, serial, IP, employee..."
              aria-label="Search assets"
              className="w-full h-8 pl-8 pr-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by Category"
            className="h-8 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
          >
            <option value="All">All Categories</option>
            {ASSET_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by Department"
            className="h-8 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
          >
            <option value="All">All Departments</option>
            {COMPANY_DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by Branch"
            className="h-8 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
          >
            <option value="All">All Branches</option>
            {COMPANY_BRANCHES.map((br) => (
              <option key={br} value={br}>
                {br}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by Status"
            className="h-8 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
          >
            <option value="All">All Statuses</option>
            {ASSET_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('id')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>ID</span>
                    {renderSortIcon('id')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('assetTag')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Asset Tag</span>
                    {renderSortIcon('assetTag')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('assetName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Asset Name &amp; Specs</span>
                    {renderSortIcon('assetName')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('category')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Category</span>
                    {renderSortIcon('category')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('branch')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Department · Branch</span>
                    {renderSortIcon('branch')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  Assigned Employee
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('purchaseCost')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Cost</span>
                    {renderSortIcon('purchaseCost')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('warrantyExpiration')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Warranty</span>
                    {renderSortIcon('warrantyExpiration')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Status</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {paginatedAssets.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="py-12 px-4 text-center text-slate-500 dark:text-slate-400"
                  >
                    {assets.length === 0 ? (
                      <div className="space-y-2">
                        <div>No IT assets are registered yet.</div>
                        <button
                          type="button"
                          onClick={() =>
                            setFormModalState({
                              open: true,
                              mode: 'create',
                              asset: null,
                            })
                          }
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 rounded-md"
                        >
                          Add First Asset
                        </button>
                      </div>
                    ) : (
                      <div>
                        No assets match your active filters.{' '}
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="text-[#16325B] dark:text-sky-400 font-semibold hover:underline ml-1"
                        >
                          Clear filters
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedAssets.map((asset) => (
                  <tr
                    key={asset.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      #{asset.id}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-[#16325B] dark:text-sky-400 whitespace-nowrap tabular-nums">
                      {asset.assetTag}
                    </td>
                    <td className="py-3 px-4 min-w-[200px]">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {asset.assetName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {asset.brand} {asset.model} · SN:{' '}
                        <span className="font-mono">{asset.serialNumber}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {asset.category}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <span>{asset.department}</span>
                      <span
                        className="text-slate-400 dark:text-slate-600 mx-1.5"
                        aria-hidden="true"
                      >
                        ·
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {asset.branch}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {asset.assignedEmployee ?? (
                        <span className="text-slate-400 dark:text-slate-500">
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap text-right tabular-nums">
                      ₱{asset.purchaseCost.toLocaleString('en-PH')}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {asset.warrantyExpiration}
                    </td>
                    <td
                      className={`py-3 px-4 whitespace-nowrap ${statusTextClass(
                        asset.status
                      )}`}
                    >
                      {asset.status}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingAsset(asset)}
                          aria-label={`View details for ${asset.assetTag}`}
                          title="View Details"
                          className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFormModalState({
                              open: true,
                              mode: 'edit',
                              asset,
                            })
                          }
                          aria-label={`Edit ${asset.assetTag}`}
                          title="Edit Asset"
                          className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingAsset(asset)}
                          aria-label={`Delete ${asset.assetTag}`}
                          title="Delete Asset"
                          className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="tabular-nums">
            Showing{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {filteredAssets.length === 0 ? 0 : (safePage - 1) * pageSize + 1}
            </span>
            –
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {Math.min(safePage * pageSize, filteredAssets.length)}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {filteredAssets.length}
            </span>{' '}
            assets
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <span className="font-mono px-2 tabular-nums text-slate-700 dark:text-slate-300">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Add / Edit Asset Modal */}
      {formModalState.open && (
        <AssetFormModal
          mode={formModalState.mode}
          initialAsset={formModalState.asset}
          existingAssets={assets}
          employees={employees}
          onClose={() =>
            setFormModalState({ open: false, mode: 'create', asset: null })
          }
          onSave={(savedAsset) => {
            if (formModalState.mode === 'create') {
              onAddAsset(savedAsset);
            } else {
              onUpdateAsset(savedAsset);
            }
            setFormModalState({ open: false, mode: 'create', asset: null });
          }}
        />
      )}

      {/* Inspect Full 27-Field Asset Details Modal */}
      {viewingAsset && (
        <AssetDetailsModal
          asset={viewingAsset}
          onClose={() => setViewingAsset(null)}
          onEdit={(assetToEdit) => {
            setViewingAsset(null);
            setFormModalState({
              open: true,
              mode: 'edit',
              asset: assetToEdit,
            });
          }}
        />
      )}

      {/* QR Code Scanner Modal */}
      {scannerOpen && (
        <QrScannerModal
          assets={assets}
          onClose={() => setScannerOpen(false)}
          onViewAsset={(asset) => setViewingAsset(asset)}
          onEditAsset={(asset) =>
            setFormModalState({ open: true, mode: 'edit', asset })
          }
          onSearchTag={(tag) => {
            onGlobalSearchChange(tag);
            setCurrentPage(1);
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingAsset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-asset-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3
                id="delete-asset-title"
                className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Confirm Asset Deletion
              </h3>
            </div>
            <div className="p-5 text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
              <p>
                Are you sure you want to permanently remove{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {deletingAsset.assetName}
                </span>{' '}
                (
                <span className="font-mono font-medium text-[#16325B] dark:text-sky-400">
                  {deletingAsset.assetTag}
                </span>
                )?
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                This action will remove the record from the inventory dataset and
                log the deletion in the audit trail.
              </p>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingAsset(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteAsset(deletingAsset);
                  setDeletingAsset(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
              >
                Delete Asset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
