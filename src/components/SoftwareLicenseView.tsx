import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  LICENSE_TYPES,
  SOFTWARE_LICENSE_STATUSES,
} from '../data/dashboardSampleData';
import {
  AssetRecord,
  EmployeeRecord,
  SoftwareLicenseRecord,
  SoftwareLicenseStatus,
  UserProfile,
} from '../types/inventory';
import { SoftwareLicenseFormModal } from './SoftwareLicenseFormModal';

interface SoftwareLicenseViewProps {
  licenses: SoftwareLicenseRecord[];
  assets: AssetRecord[];
  employees: EmployeeRecord[];
  currentUser: UserProfile;
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  onAddLicense: (license: SoftwareLicenseRecord) => void;
  onUpdateLicense: (license: SoftwareLicenseRecord) => void;
  onDeleteLicense: (license: SoftwareLicenseRecord) => void;
}

type SortKey =
  | 'softwareName'
  | 'licenseType'
  | 'numberOfLicenses'
  | 'installationDate'
  | 'expirationDate'
  | 'status';

function maskLicenseKey(key: string): string {
  if (key.length <= 6) return '••••-••••';
  return `••••-••••-••••-${key.slice(-4)}`;
}

export function SoftwareLicenseView({
  licenses,
  assets,
  employees,
  currentUser,
  globalSearchQuery,
  onGlobalSearchChange,
  onAddLicense,
  onUpdateLicense,
  onDeleteLicense,
}: SoftwareLicenseViewProps) {
  const [statusTab, setStatusTab] = useState<'All' | SoftwareLicenseStatus>(
    'All'
  );
  const [licenseTypeFilter, setLicenseTypeFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey>('softwareName');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const pageSize = 8;

  const canViewLicenseKeys =
    currentUser.role === 'Super Admin' ||
    currentUser.role === 'IT Administrator';

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    license: SoftwareLicenseRecord | null;
  }>({ open: false, mode: 'create', license: null });

  const [deletingLicense, setDeletingLicense] =
    useState<SoftwareLicenseRecord | null>(null);

  const summaryStats = useMemo(() => {
    const totalTitles = licenses.length;
    const totalSeats = licenses.reduce(
      (sum, l) => sum + l.numberOfLicenses,
      0
    );
    const expiringSoonCount = licenses.filter(
      (l) => l.status === 'Expiring Soon'
    ).length;
    const expiredCount = licenses.filter((l) => l.status === 'Expired').length;
    return { totalTitles, totalSeats, expiringSoonCount, expiredCount };
  }, [licenses]);

  const filteredLicenses = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return licenses
      .filter((lic) => {
        if (statusTab !== 'All' && lic.status !== statusTab) {
          return false;
        }
        if (
          licenseTypeFilter !== 'All' &&
          lic.licenseType !== licenseTypeFilter
        ) {
          return false;
        }
        if (q) {
          const haystack = [
            lic.softwareName,
            lic.softwareVersion,
            lic.licenseType,
            lic.assignedComputer ?? '',
            lic.assignedEmployee ?? '',
            lic.status,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const valA = a[sortKey] ?? '';
        const valB = b[sortKey] ?? '';
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortDirection === 'asc' ? valA - valB : valB - valA;
        }
        const cmp = String(valA).localeCompare(String(valB));
        return sortDirection === 'asc' ? cmp : -cmp;
      });
  }, [
    licenses,
    statusTab,
    licenseTypeFilter,
    globalSearchQuery,
    sortKey,
    sortDirection,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredLicenses.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLicenses = filteredLicenses.slice(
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
    setStatusTab('All');
    setLicenseTypeFilter('All');
    onGlobalSearchChange('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    statusTab !== 'All' ||
    licenseTypeFilter !== 'All' ||
    globalSearchQuery.trim() !== '';

  const toggleRevealKey = (id: number) => {
    if (!canViewLicenseKeys) return;
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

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

  const statusTextClass = (status: SoftwareLicenseStatus) => {
    switch (status) {
      case 'Active':
        return 'text-emerald-700 dark:text-emerald-400 font-medium';
      case 'Expiring Soon':
        return 'text-amber-700 dark:text-amber-400 font-semibold';
      case 'Expired':
        return 'text-rose-700 dark:text-rose-400 font-semibold';
      case 'Unassigned':
        return 'text-slate-600 dark:text-slate-400 font-medium';
      case 'Revoked':
        return 'text-rose-800 dark:text-rose-300 font-medium';
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Software & License Inventory
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Track software versions, seat allocations, restricted license keys, and renewal expiration dates.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setFormModalState({ open: true, mode: 'create', license: null })
          }
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Add Software License</span>
        </button>
      </div>

      {/* 4 Summary Metrics */}
      <section
        aria-label="Software License Summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Software Titles
          </div>
          <div className="font-mono text-2xl font-semibold text-[#0B192C] dark:text-slate-100 tabular-nums mt-1.5">
            {summaryStats.totalTitles}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Registered commercial &amp; enterprise suites
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Total Licensed Seats
          </div>
          <div className="font-mono text-2xl font-semibold text-[#16325B] dark:text-sky-400 tabular-nums mt-1.5">
            {summaryStats.totalSeats}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Combined seat capacity
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Expiring Soon
          </div>
          <div className="font-mono text-2xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums mt-1.5">
            {summaryStats.expiringSoonCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Upcoming renewal attention
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Expired Licenses
          </div>
          <div className="font-mono text-2xl font-semibold text-rose-700 dark:text-rose-400 tabular-nums mt-1.5">
            {summaryStats.expiredCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Requires immediate renewal
          </div>
        </div>
      </section>

      {/* Main Software License Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F6F9] dark:bg-slate-800 rounded-md w-fit max-w-full overflow-x-auto">
            {(['All', ...SOFTWARE_LICENSE_STATUSES] as const).map((tab) => {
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
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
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
                placeholder="Search software, version, computer, employee..."
                aria-label="Search software licenses"
                className="w-full h-8 pl-8 pr-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
            </div>

            <select
              value={licenseTypeFilter}
              onChange={(e) => {
                setLicenseTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by License Type"
              className="h-8 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            >
              <option value="All">All License Types</option>
              {LICENSE_TYPES.map((lt) => (
                <option key={lt} value={lt}>
                  {lt}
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
                    onClick={() => handleSort('softwareName')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <span>Software & Version</span>
                    {renderSortIcon('softwareName')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('licenseType')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <span>License Type</span>
                    {renderSortIcon('licenseType')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  License Key (Restricted)
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('numberOfLicenses')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <span>Seats</span>
                    {renderSortIcon('numberOfLicenses')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  Assigned Computer · Employee
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('installationDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <span>Installed</span>
                    {renderSortIcon('installationDate')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('expirationDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <span>Expiration</span>
                    {renderSortIcon('expirationDate')}
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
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
              {paginatedLicenses.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 px-4 text-center text-slate-500 dark:text-slate-400"
                  >
                    No software licenses match your active filters.{' '}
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
                paginatedLicenses.map((lic) => {
                  const isRevealed = Boolean(revealedIds[lic.id]);
                  return (
                    <tr
                      key={lic.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {lic.softwareName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {lic.softwareVersion}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {lic.licenseType}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
                            {isRevealed && canViewLicenseKeys
                              ? lic.licenseKey
                              : maskLicenseKey(lic.licenseKey)}
                          </span>
                          {canViewLicenseKeys ? (
                            <button
                              type="button"
                              onClick={() => toggleRevealKey(lic.id)}
                              aria-label={
                                isRevealed
                                  ? `Hide license key for ${lic.softwareName}`
                                  : `Reveal license key for ${lic.softwareName}`
                              }
                              title={
                                isRevealed ? 'Hide key' : 'Reveal key'
                              }
                              className="p-1 rounded text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {isRevealed ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          ) : (
                            <Lock
                              className="h-3 w-3 text-slate-400 dark:text-slate-500"
                              aria-label="Restricted access"
                            />
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-slate-100 text-right whitespace-nowrap tabular-nums">
                        {lic.numberOfLicenses}
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <div className="text-slate-900 dark:text-slate-100 font-medium">
                          {lic.assignedEmployee ?? (
                            <span className="text-slate-400 dark:text-slate-500 font-normal">
                              Unassigned
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {lic.assignedComputer ?? 'Pool / No host bound'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {lic.installationDate}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {lic.expirationDate ?? (
                          <span className="font-sans text-slate-400 dark:text-slate-500">
                            Perpetual
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 whitespace-nowrap ${statusTextClass(
                          lic.status
                        )}`}
                      >
                        {lic.status}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setFormModalState({
                                open: true,
                                mode: 'edit',
                                license: lic,
                              })
                            }
                            aria-label={`Edit ${lic.softwareName}`}
                            title="Edit License"
                            className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingLicense(lic)}
                            aria-label={`Delete ${lic.softwareName}`}
                            title="Delete License"
                            className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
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
              {filteredLicenses.length === 0
                ? 0
                : (safePage - 1) * pageSize + 1}
            </span>
            –
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {Math.min(safePage * pageSize, filteredLicenses.length)}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {filteredLicenses.length}
            </span>{' '}
            software records
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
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
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Add / Edit Software License Modal */}
      {formModalState.open && (
        <SoftwareLicenseFormModal
          mode={formModalState.mode}
          initialLicense={formModalState.license}
          existingLicenses={licenses}
          assets={assets}
          employees={employees}
          onClose={() =>
            setFormModalState({ open: false, mode: 'create', license: null })
          }
          onSave={(savedLicense) => {
            if (formModalState.mode === 'create') {
              onAddLicense(savedLicense);
            } else {
              onUpdateLicense(savedLicense);
            }
            setFormModalState({ open: false, mode: 'create', license: null });
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingLicense && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-license-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3
                id="delete-license-title"
                className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Confirm License Removal
              </h3>
            </div>
            <div className="p-5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to remove{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {deletingLicense.softwareName} ({deletingLicense.softwareVersion})
              </span>{' '}
              from the software inventory?
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingLicense(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteLicense(deletingLicense);
                  setDeletingLicense(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
              >
                Delete License
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
