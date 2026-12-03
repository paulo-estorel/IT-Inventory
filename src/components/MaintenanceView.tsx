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
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
  IT_TECHNICIANS,
  REPAIR_STATUSES,
} from '../data/dashboardSampleData';
import {
  AssetRecord,
  MaintenanceRecord,
  RepairStatus,
} from '../types/inventory';
import { MaintenanceFormModal } from './MaintenanceFormModal';

interface MaintenanceViewProps {
  maintenanceRecords: MaintenanceRecord[];
  assets: AssetRecord[];
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  onAddMaintenance: (record: MaintenanceRecord) => void;
  onUpdateMaintenance: (record: MaintenanceRecord) => void;
  onDeleteMaintenance: (record: MaintenanceRecord) => void;
}

type SortKey =
  | 'ticketCode'
  | 'maintenanceDate'
  | 'assetTag'
  | 'technicianAssigned'
  | 'repairCost'
  | 'repairStatus';

export function MaintenanceView({
  maintenanceRecords,
  assets,
  globalSearchQuery,
  onGlobalSearchChange,
  onAddMaintenance,
  onUpdateMaintenance,
  onDeleteMaintenance,
}: MaintenanceViewProps) {
  const [statusTab, setStatusTab] = useState<'All' | RepairStatus>('All');
  const [technicianFilter, setTechnicianFilter] = useState<string>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey>('maintenanceDate');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 8;

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    record: MaintenanceRecord | null;
  }>({ open: false, mode: 'create', record: null });

  const [viewingRecord, setViewingRecord] =
    useState<MaintenanceRecord | null>(null);
  const [deletingRecord, setDeletingRecord] =
    useState<MaintenanceRecord | null>(null);

  const summaryStats = useMemo(() => {
    const pendingCount = maintenanceRecords.filter(
      (r) => r.repairStatus === 'Pending'
    ).length;
    const inProgressCount = maintenanceRecords.filter(
      (r) => r.repairStatus === 'In Progress'
    ).length;
    const completedCount = maintenanceRecords.filter(
      (r) => r.repairStatus === 'Completed'
    ).length;
    const replacementOrUnrepairable = maintenanceRecords.filter(
      (r) =>
        r.repairStatus === 'For Replacement' ||
        r.repairStatus === 'Not Repairable'
    ).length;
    const totalCost = maintenanceRecords.reduce(
      (sum, r) => sum + r.repairCost,
      0
    );
    return {
      pendingCount,
      inProgressCount,
      completedCount,
      replacementOrUnrepairable,
      totalCost,
    };
  }, [maintenanceRecords]);

  const assetDepartmentById = useMemo(() => {
    const map = new Map<number, string>();
    for (const asset of assets) {
      map.set(asset.id, asset.department);
    }
    return map;
  }, [assets]);

  const filteredRecords = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return maintenanceRecords
      .filter((rec) => {
        if (statusTab !== 'All' && rec.repairStatus !== statusTab) {
          return false;
        }
        if (
          technicianFilter !== 'All' &&
          rec.technicianAssigned !== technicianFilter
        ) {
          return false;
        }
        const linkedDept = assetDepartmentById.get(rec.assetId);
        if (departmentFilter !== 'All' && linkedDept !== departmentFilter) {
          return false;
        }
        if (branchFilter !== 'All' && rec.branch !== branchFilter) {
          return false;
        }
        if (q) {
          const haystack = [
            rec.ticketCode,
            rec.assetTag,
            rec.assetName,
            rec.assetCategory,
            linkedDept ?? '',
            rec.branch,
            rec.reportedIssue,
            rec.troubleshootingPerformed,
            rec.technicianAssigned,
            rec.repairStatus,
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
    maintenanceRecords,
    assetDepartmentById,
    statusTab,
    technicianFilter,
    departmentFilter,
    branchFilter,
    globalSearchQuery,
    sortKey,
    sortDirection,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRecords = filteredRecords.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const assetHistoryForViewing = useMemo(() => {
    if (!viewingRecord) return [];
    return maintenanceRecords
      .filter((r) => r.assetId === viewingRecord.assetId)
      .sort((a, b) => b.maintenanceDate.localeCompare(a.maintenanceDate));
  }, [maintenanceRecords, viewingRecord]);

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
    setStatusTab('All');
    setTechnicianFilter('All');
    setDepartmentFilter('All');
    setBranchFilter('All');
    onGlobalSearchChange('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    statusTab !== 'All' ||
    technicianFilter !== 'All' ||
    departmentFilter !== 'All' ||
    branchFilter !== 'All' ||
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

  const repairStatusClass = (status: RepairStatus) => {
    switch (status) {
      case 'Pending':
        return 'text-amber-700 dark:text-amber-400 font-medium';
      case 'In Progress':
        return 'text-[#16325B] dark:text-sky-400 font-semibold';
      case 'Completed':
        return 'text-emerald-700 dark:text-emerald-400 font-medium';
      case 'For Replacement':
        return 'text-rose-700 dark:text-rose-400 font-medium';
      case 'Not Repairable':
        return 'text-rose-800 dark:text-rose-300 font-semibold';
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header & Log Button */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Asset Maintenance &amp; Repair History
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Track hardware faults, technician assignments, troubleshooting steps, and repair costs.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setFormModalState({ open: true, mode: 'create', record: null })
          }
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Log Maintenance</span>
        </button>
      </div>

      {/* 4 Summary Metrics */}
      <section aria-label="Maintenance Summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Active Queue (Pending / In Progress)
          </div>
          <div className="font-mono text-2xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums mt-1.5">
            {summaryStats.pendingCount + summaryStats.inProgressCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {summaryStats.pendingCount} Pending · {summaryStats.inProgressCount} In Progress
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Completed Repairs
          </div>
          <div className="font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1.5">
            {summaryStats.completedCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Restored to service
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Replacement / Unrepairable
          </div>
          <div className="font-mono text-2xl font-semibold text-rose-700 dark:text-rose-400 tabular-nums mt-1.5">
            {summaryStats.replacementOrUnrepairable}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Requires procurement or retirement
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Total Recorded Repair Cost
          </div>
          <div className="font-mono text-2xl font-semibold text-[#16325B] dark:text-sky-400 tabular-nums mt-1.5">
            ₱{summaryStats.totalCost.toLocaleString('en-PH')}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Across {maintenanceRecords.length} logged tickets
          </div>
        </div>
      </section>

      {/* Main Maintenance Table Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {/* Segmented Status Tabs + Filters */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F6F9] dark:bg-slate-800 rounded-md w-fit max-w-full overflow-x-auto">
            {(['All', ...REPAIR_STATUSES] as const).map((tab) => {
              const active = statusTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setStatusTab(tab);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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
                placeholder="Search ticket, asset tag, issue, technician..."
                aria-label="Search maintenance records"
                className="w-full h-8 pl-8 pr-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
            </div>

            <select
              value={technicianFilter}
              onChange={(e) => {
                setTechnicianFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by Technician"
              className="h-8 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            >
              <option value="All">All Technicians</option>
              {IT_TECHNICIANS.map((tech) => (
                <option key={tech} value={tech}>
                  {tech}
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('ticketCode')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Ticket</span>
                    {renderSortIcon('ticketCode')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('maintenanceDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Date</span>
                    {renderSortIcon('maintenanceDate')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('assetTag')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Asset Information</span>
                    {renderSortIcon('assetTag')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  Reported Issue &amp; Troubleshooting
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('technicianAssigned')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Technician</span>
                    {renderSortIcon('technicianAssigned')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('repairCost')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Cost</span>
                    {renderSortIcon('repairCost')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('repairStatus')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Repair Status</span>
                    {renderSortIcon('repairStatus')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 px-4 text-center text-slate-500 dark:text-slate-400"
                  >
                    No maintenance records match your active filters.{' '}
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-[#16325B] dark:text-sky-400 font-semibold hover:underline ml-1"
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((rec) => (
                  <tr
                    key={rec.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-medium text-[#16325B] dark:text-sky-400 whitespace-nowrap tabular-nums">
                      {rec.ticketCode}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {rec.maintenanceDate}
                    </td>
                    <td className="py-3 px-4 min-w-[190px]">
                      <div className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                        {rec.assetTag}
                      </div>
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {rec.assetName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.assetCategory} ·{' '}
                        {assetDepartmentById.get(rec.assetId)
                          ? `${assetDepartmentById.get(rec.assetId)} · `
                          : ''}
                        {rec.branch}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-medium text-slate-900 dark:text-slate-100 line-clamp-1">
                        {rec.reportedIssue}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {rec.troubleshootingPerformed ||
                          'No troubleshooting notes yet.'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {rec.technicianAssigned}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 text-right whitespace-nowrap tabular-nums">
                      ₱{rec.repairCost.toLocaleString('en-PH')}
                    </td>
                    <td
                      className={`py-3 px-4 whitespace-nowrap ${repairStatusClass(
                        rec.repairStatus
                      )}`}
                    >
                      {rec.repairStatus}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingRecord(rec)}
                          aria-label={`View details and history for ${rec.ticketCode}`}
                          title="View Details & History"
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
                              record: rec,
                            })
                          }
                          aria-label={`Update ${rec.ticketCode}`}
                          title="Update Ticket / Assign Technician"
                          className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingRecord(rec)}
                          aria-label={`Delete ${rec.ticketCode}`}
                          title="Delete Maintenance Record"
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
              {filteredRecords.length === 0
                ? 0
                : (safePage - 1) * pageSize + 1}
            </span>
            –
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {Math.min(safePage * pageSize, filteredRecords.length)}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {filteredRecords.length}
            </span>{' '}
            tickets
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

      {/* Log / Edit Maintenance Modal */}
      {formModalState.open && (
        <MaintenanceFormModal
          mode={formModalState.mode}
          initialRecord={formModalState.record}
          existingRecords={maintenanceRecords}
          assets={assets}
          onClose={() =>
            setFormModalState({ open: false, mode: 'create', record: null })
          }
          onSave={(savedRecord) => {
            if (formModalState.mode === 'create') {
              onAddMaintenance(savedRecord);
            } else {
              onUpdateMaintenance(savedRecord);
            }
            setFormModalState({ open: false, mode: 'create', record: null });
          }}
        />
      )}

      {/* Maintenance Ticket Details & Asset History Modal */}
      {viewingRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="maintenance-details-title"
        >
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
              <div>
                <h3
                  id="maintenance-details-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  {viewingRecord.ticketCode} · {viewingRecord.assetName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                  {viewingRecord.assetTag} · {viewingRecord.branch} ·{' '}
                  {viewingRecord.repairStatus}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingRecord;
                    setViewingRecord(null);
                    setFormModalState({
                      open: true,
                      mode: 'edit',
                      record: target,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Update Ticket</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingRecord(null)}
                  className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                    Technician Assigned
                  </dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100 mt-1">
                    {viewingRecord.technicianAssigned}
                  </dd>
                </div>
                <div className="border-b border-slate-100 dark:border-slate-800 pb-2">
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                    Maintenance Date · Cost
                  </dt>
                  <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                    {viewingRecord.maintenanceDate} · ₱
                    {viewingRecord.repairCost.toLocaleString('en-PH')}
                  </dd>
                </div>
              </dl>

              <div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Reported Issue
                </div>
                <p className="text-slate-900 dark:text-slate-100 mt-1 leading-relaxed">
                  {viewingRecord.reportedIssue}
                </p>
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Troubleshooting Performed
                </div>
                <p className="text-slate-800 dark:text-slate-200 mt-1 leading-relaxed">
                  {viewingRecord.troubleshootingPerformed ||
                    'No troubleshooting steps recorded yet.'}
                </p>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                  Maintenance History for {viewingRecord.assetTag} (
                  {assetHistoryForViewing.length})
                </h4>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                  {assetHistoryForViewing.map((hist) => (
                    <li
                      key={hist.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          <span className="font-mono text-[#16325B] dark:text-sky-400 mr-1.5">
                            {hist.ticketCode}
                          </span>
                          {hist.reportedIssue}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {hist.maintenanceDate} · {hist.technicianAssigned}
                        </div>
                      </div>
                      <span
                        className={`whitespace-nowrap shrink-0 ${repairStatusClass(
                          hist.repairStatus
                        )}`}
                      >
                        {hist.repairStatus}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-maintenance-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3
                id="delete-maintenance-title"
                className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Confirm Maintenance Deletion
              </h3>
            </div>
            <div className="p-5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to remove maintenance ticket{' '}
              <span className="font-mono font-semibold text-[#16325B] dark:text-sky-400">
                {deletingRecord.ticketCode}
              </span>{' '}
              for{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {deletingRecord.assetName}
              </span>
              ?
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMaintenance(deletingRecord);
                  setDeletingRecord(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
              >
                Delete Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
