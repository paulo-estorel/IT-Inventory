import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  MonitorCheck,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
  EMPLOYMENT_STATUSES,
} from '../data/dashboardSampleData';
import {
  AssetRecord,
  EmployeeRecord,
  EmploymentStatus,
} from '../types/inventory';
import { EmployeeAssetsModal } from './EmployeeAssetsModal';
import { EmployeeFormModal } from './EmployeeFormModal';

interface EmployeeManagementViewProps {
  employees: EmployeeRecord[];
  assets: AssetRecord[];
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  onAddEmployee: (employee: EmployeeRecord) => void;
  onUpdateEmployee: (employee: EmployeeRecord, previousFullName: string) => void;
  onDeleteEmployee: (employee: EmployeeRecord) => void;
  onAssignAssetToEmployee: (assetId: number, employee: EmployeeRecord) => void;
  onUnassignAssetFromEmployee: (assetId: number) => void;
}

type SortKey =
  | 'employeeCode'
  | 'fullName'
  | 'department'
  | 'position'
  | 'branch'
  | 'employmentStatus';

export function EmployeeManagementView({
  employees,
  assets,
  globalSearchQuery,
  onGlobalSearchChange,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onAssignAssetToEmployee,
  onUnassignAssetFromEmployee,
}: EmployeeManagementViewProps) {
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey>('employeeCode');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 8;

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    employee: EmployeeRecord | null;
  }>({ open: false, mode: 'create', employee: null });

  const [assetsModalEmployeeId, setAssetsModalEmployeeId] = useState<
    number | null
  >(null);
  const [deletingEmployee, setDeletingEmployee] =
    useState<EmployeeRecord | null>(null);

  const assignedCountByName = useMemo(() => {
    const map = new Map<string, number>();
    for (const asset of assets) {
      if (asset.assignedEmployee) {
        const key = asset.assignedEmployee.toLowerCase();
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return map;
  }, [assets]);

  const summaryStats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter(
      (e) => e.employmentStatus === 'Active'
    ).length;
    const totalAssignedEquipment = assets.filter(
      (a) => Boolean(a.assignedEmployee)
    ).length;
    return { total, active, totalAssignedEquipment };
  }, [employees, assets]);

  const filteredEmployees = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return employees
      .filter((emp) => {
        if (
          departmentFilter !== 'All' &&
          emp.department !== departmentFilter
        ) {
          return false;
        }
        if (branchFilter !== 'All' && emp.branch !== branchFilter) {
          return false;
        }
        if (
          statusFilter !== 'All' &&
          emp.employmentStatus !== statusFilter
        ) {
          return false;
        }
        if (q) {
          const haystack = [
            emp.employeeCode,
            emp.fullName,
            emp.department,
            emp.position,
            emp.branch,
            emp.contactNumber,
            emp.companyEmail,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));
        return sortDirection === 'asc' ? cmp : -cmp;
      });
  }, [
    employees,
    departmentFilter,
    branchFilter,
    statusFilter,
    globalSearchQuery,
    sortKey,
    sortDirection,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEmployees.length / pageSize)
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEmployees = filteredEmployees.slice(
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
    setDepartmentFilter('All');
    setBranchFilter('All');
    setStatusFilter('All');
    onGlobalSearchChange('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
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

  const statusTextClass = (status: EmploymentStatus) => {
    switch (status) {
      case 'Active':
        return 'text-emerald-700 dark:text-emerald-400 font-medium';
      case 'On Leave':
        return 'text-amber-700 dark:text-amber-400 font-medium';
      case 'Resigned':
        return 'text-slate-600 dark:text-slate-400 font-medium';
      case 'Terminated':
        return 'text-rose-700 dark:text-rose-400 font-medium';
    }
  };

  const activeAssetsModalEmployee = useMemo(
    () =>
      assetsModalEmployeeId !== null
        ? employees.find((e) => e.id === assetsModalEmployeeId) ?? null
        : null,
    [assetsModalEmployeeId, employees]
  );

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Employee Directory &amp; Asset Custody
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {summaryStats.total}
            </span>{' '}
            registered personnel ·{' '}
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {summaryStats.active}
            </span>{' '}
            active ·{' '}
            <span className="font-mono font-semibold text-[#16325B] dark:text-sky-400 tabular-nums">
              {summaryStats.totalAssignedEquipment}
            </span>{' '}
            IT assets currently issued
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setFormModalState({ open: true, mode: 'create', employee: null })
          }
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Add Employee</span>
        </button>
      </div>

      {/* Filter Toolbar & Table */}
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
              placeholder="Search ID, name, position, email..."
              aria-label="Search employees"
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

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by Employment Status"
            className="h-8 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
          >
            <option value="All">All Statuses</option>
            {EMPLOYMENT_STATUSES.map((st) => (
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
                    onClick={() => handleSort('employeeCode')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Employee ID</span>
                    {renderSortIcon('employeeCode')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('fullName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Full Name &amp; Email</span>
                    {renderSortIcon('fullName')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('department')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Department · Branch</span>
                    {renderSortIcon('department')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('position')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Position</span>
                    {renderSortIcon('position')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  Contact Number
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  Assigned Assets
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('employmentStatus')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Status</span>
                    {renderSortIcon('employmentStatus')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {paginatedEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 px-4 text-center text-slate-500 dark:text-slate-400"
                  >
                    {employees.length === 0 ? (
                      <div className="space-y-2">
                        <div>No employee records found.</div>
                        <button
                          type="button"
                          onClick={() =>
                            setFormModalState({
                              open: true,
                              mode: 'create',
                              employee: null,
                            })
                          }
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 rounded-md"
                        >
                          Add First Employee
                        </button>
                      </div>
                    ) : (
                      <div>
                        No employees match your active filters.{' '}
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
                paginatedEmployees.map((emp) => {
                  const assetCount =
                    assignedCountByName.get(emp.fullName.toLowerCase()) ?? 0;
                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-medium text-[#16325B] dark:text-sky-400 whitespace-nowrap tabular-nums">
                        {emp.employeeCode}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {emp.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {emp.companyEmail}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span>{emp.department}</span>
                        <span
                          className="text-slate-400 dark:text-slate-600 mx-1.5"
                          aria-hidden="true"
                        >
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {emp.branch}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {emp.position}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {emp.contactNumber}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setAssetsModalEmployeeId(emp.id)}
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#16325B] dark:text-sky-400 hover:underline tabular-nums"
                        >
                          <span>{assetCount}</span>
                          <span className="font-sans font-normal text-slate-500 dark:text-slate-400">
                            {assetCount === 1 ? 'unit' : 'units'}
                          </span>
                        </button>
                      </td>
                      <td
                        className={`py-3 px-4 whitespace-nowrap ${statusTextClass(
                          emp.employmentStatus
                        )}`}
                      >
                        {emp.employmentStatus}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setAssetsModalEmployeeId(emp.id)}
                            aria-label={`Manage assigned assets for ${emp.fullName}`}
                            title="Manage Assigned Assets"
                            className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <MonitorCheck className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFormModalState({
                                open: true,
                                mode: 'edit',
                                employee: emp,
                              })
                            }
                            aria-label={`Edit ${emp.fullName}`}
                            title="Edit Employee"
                            className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingEmployee(emp)}
                            aria-label={`Delete ${emp.fullName}`}
                            title="Delete Employee"
                            className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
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

        {/* Pagination */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="tabular-nums">
            Showing{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {filteredEmployees.length === 0
                ? 0
                : (safePage - 1) * pageSize + 1}
            </span>
            –
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {Math.min(safePage * pageSize, filteredEmployees.length)}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {filteredEmployees.length}
            </span>{' '}
            employees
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

      {/* Add / Edit Employee Modal */}
      {formModalState.open && (
        <EmployeeFormModal
          mode={formModalState.mode}
          initialEmployee={formModalState.employee}
          existingEmployees={employees}
          onClose={() =>
            setFormModalState({ open: false, mode: 'create', employee: null })
          }
          onSave={(savedEmployee) => {
            if (formModalState.mode === 'create') {
              onAddEmployee(savedEmployee);
            } else {
              onUpdateEmployee(
                savedEmployee,
                formModalState.employee?.fullName ?? savedEmployee.fullName
              );
            }
            setFormModalState({ open: false, mode: 'create', employee: null });
          }}
        />
      )}

      {/* Multi-Asset Assignment & Custody Modal */}
      {activeAssetsModalEmployee && (
        <EmployeeAssetsModal
          employee={activeAssetsModalEmployee}
          assets={assets}
          onClose={() => setAssetsModalEmployeeId(null)}
          onAssignAssetToEmployee={onAssignAssetToEmployee}
          onUnassignAssetFromEmployee={onUnassignAssetFromEmployee}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingEmployee && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-employee-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3
                id="delete-employee-title"
                className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Confirm Employee Removal
              </h3>
            </div>
            <div className="p-5 text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
              <p>
                Are you sure you want to remove{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {deletingEmployee.fullName}
                </span>{' '}
                (
                <span className="font-mono font-medium text-[#16325B] dark:text-sky-400">
                  {deletingEmployee.employeeCode}
                </span>
                )?
              </p>
              {(assignedCountByName.get(
                deletingEmployee.fullName.toLowerCase()
              ) ?? 0) > 0 && (
                <p className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded text-amber-800 dark:text-amber-300 font-medium">
                  This employee currently holds{' '}
                  {assignedCountByName.get(
                    deletingEmployee.fullName.toLowerCase()
                  )}{' '}
                  assigned IT asset(s). Removing the employee will return those
                  assets to Available status.
                </p>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingEmployee(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteEmployee(deletingEmployee);
                  setDeletingEmployee(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
              >
                Remove Employee
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
