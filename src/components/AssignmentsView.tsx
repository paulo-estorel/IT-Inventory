import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  Plus,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
} from '../data/dashboardSampleData';
import {
  AssetRecord,
  AssetReturnRecord,
  AssignmentRecord,
  EmployeeRecord,
  RestoredAssetStatus,
  UserProfile,
} from '../types/inventory';
import {
  AssetAcknowledgmentModal,
  AssetAcknowledgmentSheet,
} from './AssetAcknowledgmentModal';
import { AssetIssuanceModal } from './AssetIssuanceModal';
import { AssetReturnModal } from './AssetReturnModal';

interface AssignmentsViewProps {
  assignments: AssignmentRecord[];
  returns: AssetReturnRecord[];
  assets: AssetRecord[];
  employees: EmployeeRecord[];
  currentUser: UserProfile;
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  onIssueAsset: (payload: {
    assignment: AssignmentRecord;
    asset: AssetRecord;
    employee: EmployeeRecord;
  }) => void;
  onProcessReturn: (returnRecord: AssetReturnRecord) => void;
  onLogAcknowledgmentPrint: (assignment: AssignmentRecord) => void;
  onBackToDashboard: () => void;
}

type AssignmentTab = 'active' | 'returns' | 'all';
type SortKey =
  | 'assignmentCode'
  | 'assetTag'
  | 'employeeName'
  | 'branch'
  | 'dateIssued'
  | 'status';

export function AssignmentsView({
  assignments,
  returns,
  assets,
  employees,
  currentUser,
  globalSearchQuery,
  onGlobalSearchChange,
  onIssueAsset,
  onProcessReturn,
  onLogAcknowledgmentPrint,
  onBackToDashboard,
}: AssignmentsViewProps) {
  const [activeTab, setActiveTab] = useState<AssignmentTab>('active');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey>('dateIssued');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 8;

  const [issuanceModalOpen, setIssuanceModalOpen] = useState(false);
  const [returningAssignment, setReturningAssignment] =
    useState<AssignmentRecord | null>(null);
  const [acknowledgmentAssignment, setAcknowledgmentAssignment] =
    useState<AssignmentRecord | null>(null);

  const assetByTagOrId = useMemo(() => {
    const map = new Map<string, AssetRecord>();
    for (const a of assets) {
      map.set(a.assetTag, a);
      map.set(String(a.id), a);
    }
    return map;
  }, [assets]);

  const returnByAssignmentId = useMemo(() => {
    const map = new Map<number, AssetReturnRecord>();
    for (const r of returns) {
      map.set(r.assignmentId, r);
    }
    return map;
  }, [returns]);

  const stats = useMemo(() => {
    const activeAssignments = assignments.filter(
      (a) => (a.status ?? 'Active') === 'Active'
    ).length;
    const availableAssetsCount = assets.filter(
      (a) => a.status === 'Available' && !a.assignedEmployee
    ).length;
    const completedReturns = returns.length;
    const flaggedReturns = returns.filter(
      (r) => r.restoredStatus !== 'Available'
    ).length;
    return {
      activeAssignments,
      availableAssetsCount,
      completedReturns,
      flaggedReturns,
    };
  }, [assignments, assets, returns]);

  const filteredAssignments = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return assignments
      .filter((row) => {
        const rowStatus = row.status ?? 'Active';
        if (activeTab === 'active' && rowStatus !== 'Active') return false;
        if (branchFilter !== 'All' && row.branch !== branchFilter) return false;
        if (departmentFilter !== 'All' && row.department !== departmentFilter) {
          return false;
        }
        if (q) {
          const haystack = [
            row.assignmentCode,
            row.assetTag,
            row.assetName,
            row.serialNumber ?? '',
            row.employeeName,
            row.employeeId,
            row.department,
            row.branch,
            row.issuedBy,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const valA = String(
          sortKey === 'status' ? a.status ?? 'Active' : a[sortKey] ?? ''
        );
        const valB = String(
          sortKey === 'status' ? b.status ?? 'Active' : b[sortKey] ?? ''
        );
        const cmp = valA.localeCompare(valB);
        return sortDirection === 'asc' ? cmp : -cmp;
      });
  }, [
    assignments,
    activeTab,
    branchFilter,
    departmentFilter,
    globalSearchQuery,
    sortKey,
    sortDirection,
  ]);

  const filteredReturns = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return returns
      .filter((row) => {
        if (branchFilter !== 'All' && row.branch !== branchFilter) return false;
        if (departmentFilter !== 'All' && row.department !== departmentFilter) {
          return false;
        }
        if (q) {
          const haystack = [
            row.returnCode,
            row.assignmentCode,
            row.assetTag,
            row.assetName,
            row.serialNumber,
            row.employeeName,
            row.employeeId,
            row.department,
            row.branch,
            row.receivedBy,
            row.restoredStatus,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.returnDate.localeCompare(a.returnDate));
  }, [returns, branchFilter, departmentFilter, globalSearchQuery]);

  const activeTotalCount =
    activeTab === 'returns'
      ? filteredReturns.length
      : filteredAssignments.length;
  const totalPages = Math.max(1, Math.ceil(activeTotalCount / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedAssignments = filteredAssignments.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );
  const paginatedReturns = filteredReturns.slice(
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
    setBranchFilter('All');
    setDepartmentFilter('All');
    onGlobalSearchChange('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    branchFilter !== 'All' ||
    departmentFilter !== 'All' ||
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

  const restoredStatusClass = (status: RestoredAssetStatus) => {
    switch (status) {
      case 'Available':
        return 'text-emerald-700 dark:text-emerald-400 font-semibold';
      case 'Under Maintenance':
        return 'text-amber-700 dark:text-amber-400 font-semibold';
      case 'Defective':
        return 'text-rose-700 dark:text-rose-400 font-semibold';
    }
  };

  const ackAsset = acknowledgmentAssignment
    ? assetByTagOrId.get(String(acknowledgmentAssignment.assetId ?? '')) ??
      assetByTagOrId.get(acknowledgmentAssignment.assetTag)
    : undefined;
  const ackReturn = acknowledgmentAssignment
    ? returnByAssignmentId.get(acknowledgmentAssignment.id)
    : undefined;

  return (
    <>
      <div className="space-y-6 print:hidden">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#16325B] dark:text-sky-400">
              Phase 5 · Planned Module Specification
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5 tracking-tight">
              Asset Assignment &amp; Returns
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setIssuanceModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Issue Equipment</span>
            </button>

            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Dashboard</span>
            </button>
          </div>
        </div>

        {/* 4 Custody & Return KPI Cards */}
        <section
          aria-label="Assignment and Return Metrics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Active Assignments
            </div>
            <div className="font-mono text-2xl font-semibold text-[#16325B] dark:text-sky-400 tabular-nums mt-1.5">
              {stats.activeAssignments}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-sky-200/70 mt-1">
              Equipment currently in employee custody
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Available for Issuance
            </div>
            <div className="font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1.5">
              {stats.availableAssetsCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-sky-200/70 mt-1">
              Ready stock units in inventory
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Processed Returns
            </div>
            <div className="font-mono text-2xl font-semibold text-[#0B192C] dark:text-white tabular-nums mt-1.5">
              {stats.completedReturns}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-sky-200/70 mt-1">
              Completed condition inspections
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Maint. / Defective Returns
            </div>
            <div className="font-mono text-2xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums mt-1.5">
              {stats.flaggedReturns}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-sky-200/70 mt-1">
              Routed to repair or quarantine
            </div>
          </div>
        </section>

        {/* Main Operations Workspace */}
        <section className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F6F9] dark:bg-slate-800 rounded-md w-fit max-w-full overflow-x-auto">
                {[
                  {
                    id: 'active' as const,
                    label: `Active Custody (${stats.activeAssignments})`,
                  },
                  {
                    id: 'returns' as const,
                    label: `Return Inspections (${returns.length})`,
                  },
                  {
                    id: 'all' as const,
                    label: `All Issuance Ledger (${assignments.length})`,
                  },
                ].map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setCurrentPage(1);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="text-[11px] font-mono text-slate-500 dark:text-sky-300/80">
                Issuing Officer: {currentUser.fullName} ({currentUser.role})
              </div>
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
                  placeholder="Search code, asset tag, employee, serial..."
                  aria-label="Search assignments and returns"
                  className="w-full h-8 pl-8 pr-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
                />
              </div>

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

          {/* Active Custody or All Assignments Table */}
          {activeTab !== 'returns' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('assignmentCode')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Assignment</span>
                        {renderSortIcon('assignmentCode')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('assetTag')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Equipment</span>
                        {renderSortIcon('assetTag')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('employeeName')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Custodian</span>
                        {renderSortIcon('employeeName')}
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
                      <button
                        type="button"
                        onClick={() => handleSort('dateIssued')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Issued · Condition</span>
                        {renderSortIcon('dateIssued')}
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
                  {paginatedAssignments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 px-4 text-center text-slate-500 dark:text-slate-400"
                      >
                        No assignment records match your active filters.{' '}
                        {hasActiveFilters ? (
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="text-[#16325B] dark:text-sky-400 font-semibold hover:underline ml-1"
                          >
                            Clear filters
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setIssuanceModalOpen(true)}
                            className="text-[#16325B] dark:text-sky-400 font-semibold hover:underline ml-1"
                          >
                            Issue first equipment
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    paginatedAssignments.map((row) => {
                      const rowStatus = row.status ?? 'Active';
                      return (
                        <tr
                          key={row.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-mono font-semibold text-[#16325B] dark:text-sky-400 tabular-nums">
                              {row.assignmentCode}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              By {row.issuedBy}
                            </div>
                          </td>
                          <td className="py-3 px-4 min-w-[210px]">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {row.assetName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              {row.assetTag}
                              {row.serialNumber ? ` · SN: ${row.serialNumber}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {row.employeeName}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              {row.employeeId}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            <span>{row.department}</span>
                            <span
                              className="text-slate-400 dark:text-slate-600 mx-1.5"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {row.branch}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                              {row.dateIssued}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Condition: {row.conditionAtIssue}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {rowStatus === 'Active' ? (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                Assigned
                              </span>
                            ) : (
                              <div>
                                <span className="text-slate-600 dark:text-slate-400 font-medium">
                                  Returned
                                </span>
                                {row.returnedAt && (
                                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-500 tabular-nums">
                                    {row.returnedAt}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setAcknowledgmentAssignment(row)}
                                title="Printable Asset Acknowledgment Form"
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 rounded transition-colors"
                              >
                                <Printer className="h-3 w-3" />
                                <span>Print Form</span>
                              </button>
                              {rowStatus === 'Active' && (
                                <button
                                  type="button"
                                  onClick={() => setReturningAssignment(row)}
                                  title="Process Equipment Return"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded transition-colors"
                                >
                                  <CornerDownLeft className="h-3 w-3" />
                                  <span>Return</span>
                                </button>
                              )}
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
            /* Return Inspections Table */
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-4 whitespace-nowrap">Return Ref</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Equipment</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Custodian</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      Return Date
                    </th>
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      Condition Inspection
                    </th>
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      Restored Status
                    </th>
                    <th className="py-2.5 px-4 whitespace-nowrap text-right">
                      Form
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {paginatedReturns.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 px-4 text-center text-slate-500 dark:text-slate-400"
                      >
                        No return inspection records match your active filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedReturns.map((ret) => {
                      const linkedAssignment = assignments.find(
                        (a) => a.id === ret.assignmentId
                      );
                      return (
                        <tr
                          key={ret.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-mono font-semibold text-[#16325B] dark:text-sky-400 tabular-nums">
                              {ret.returnCode}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              {ret.assignmentCode}
                            </div>
                          </td>
                          <td className="py-3 px-4 min-w-[200px]">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {ret.assetName}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                              {ret.assetTag} · SN: {ret.serialNumber}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {ret.employeeName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {ret.department} · {ret.branch}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                              {ret.returnDate}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              By {ret.receivedBy}
                            </div>
                          </td>
                          <td className="py-3 px-4 min-w-[220px]">
                            <div className="text-slate-800 dark:text-slate-200 font-medium">
                              {ret.conditionAtIssue} → {ret.returnCondition}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                              {ret.inspectionNotes}
                            </div>
                          </td>
                          <td
                            className={`py-3 px-4 whitespace-nowrap ${restoredStatusClass(
                              ret.restoredStatus
                            )}`}
                          >
                            {ret.restoredStatus}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            {linkedAssignment && (
                              <button
                                type="button"
                                onClick={() =>
                                  setAcknowledgmentAssignment(linkedAssignment)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 rounded transition-colors"
                              >
                                <Printer className="h-3 w-3" />
                                <span>Print Form</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
            <div className="tabular-nums">
              Showing{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {activeTotalCount === 0 ? 0 : (safePage - 1) * pageSize + 1}
              </span>
              –
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {Math.min(safePage * pageSize, activeTotalCount)}
              </span>{' '}
              of{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {activeTotalCount}
              </span>{' '}
              {activeTab === 'returns' ? 'returns' : 'assignments'}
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
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Modals */}
        {issuanceModalOpen && (
          <AssetIssuanceModal
            assets={assets}
            employees={employees}
            existingAssignments={assignments}
            currentUser={currentUser}
            onClose={() => setIssuanceModalOpen(false)}
            onIssueAsset={(payload) => {
              onIssueAsset(payload);
              setIssuanceModalOpen(false);
            }}
          />
        )}

        {returningAssignment && (
          <AssetReturnModal
            assignment={returningAssignment}
            existingReturns={returns}
            currentUser={currentUser}
            onClose={() => setReturningAssignment(null)}
            onProcessReturn={(ret) => {
              onProcessReturn(ret);
              setReturningAssignment(null);
            }}
          />
        )}
      </div>

      {/* Screen Preview Modal + Print-Only Document Sheet */}
      {acknowledgmentAssignment && (
        <>
          <AssetAcknowledgmentModal
            assignment={acknowledgmentAssignment}
            asset={ackAsset}
            returnRecord={ackReturn}
            onPrintLogged={() =>
              onLogAcknowledgmentPrint(acknowledgmentAssignment)
            }
            onClose={() => setAcknowledgmentAssignment(null)}
          />
          <div className="hidden print:block">
            <AssetAcknowledgmentSheet
              assignment={acknowledgmentAssignment}
              asset={ackAsset}
              returnRecord={ackReturn}
            />
          </div>
        </>
      )}
    </>
  );
}
