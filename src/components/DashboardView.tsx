import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
} from 'lucide-react';
import { ChartConfiguration } from 'chart.js';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
  RECENT_ASSIGNMENTS,
} from '../data/dashboardSampleData';
import {
  ActivityLogRecord,
  AssetRecord,
  AssetStatus,
  AssignmentRecord,
} from '../types/inventory';
import { useTheme } from '../context/ThemeContext';
import { ChartCard } from './ChartCard';

interface DashboardViewProps {
  assets: AssetRecord[];
  assignments?: AssignmentRecord[];
  activityLogs: ActivityLogRecord[];
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  onNavigateModule: (id: 'assets' | 'assignments' | 'users') => void;
}

type SortKey =
  | 'assetTag'
  | 'assetName'
  | 'category'
  | 'branch'
  | 'purchaseDate'
  | 'status';

interface KpiCardItem {
  id: string;
  label: string;
  value: number;
  subtext: string;
  filterStatus?: AssetStatus;
  filterCategoryGroup?: 'Computers' | 'Laptops' | 'Printers' | 'Network';
  toneClass: string;
}

interface DepartmentAssetDatum {
  department: string;
  total: number;
  assigned: number;
  available: number;
  maintenanceOrDefective: number;
}

interface DepartmentTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DepartmentAssetDatum }>;
}

function DepartmentAssetTooltip({ active, payload }: DepartmentTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-md bg-[#0B192C] text-white px-3 py-2 shadow-lg border border-slate-700 text-xs">
      <div className="font-semibold text-white mb-1">{item.department}</div>
      <div className="font-mono text-sky-300 font-semibold tabular-nums">
        Total IT Assets: {item.total}
      </div>
      <div className="text-[11px] text-slate-300 mt-1 space-y-0.5 font-mono tabular-nums">
        <div>Assigned: {item.assigned}</div>
        <div>Available: {item.available}</div>
        {item.maintenanceOrDefective > 0 && (
          <div>Maint. / Defective: {item.maintenanceOrDefective}</div>
        )}
      </div>
    </div>
  );
}

export function DashboardView({
  assets,
  assignments = RECENT_ASSIGNMENTS,
  activityLogs,
  globalSearchQuery,
  onGlobalSearchChange,
  onNavigateModule,
}: DashboardViewProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [categoryGroupFilter, setCategoryGroupFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey>('purchaseDate');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 6;

  // Compute all 10 KPI figures dynamically from the live assets dataset
  const kpiTotals = useMemo(() => {
    const totalAssets = assets.length;
    const totalComputers = assets.filter(
      (a) => a.category === 'System Unit'
    ).length;
    const totalLaptops = assets.filter((a) => a.category === 'Laptops').length;
    const totalPrinters = assets.filter(
      (a) => a.category === 'Printers'
    ).length;
    const totalNetworkDevices = assets.filter(
      (a) => a.category === 'Routers' || a.category === 'Switches'
    ).length;
    const availableAssets = assets.filter(
      (a) => a.status === 'Available'
    ).length;
    const assignedAssets = assets.filter((a) => a.status === 'Assigned').length;
    const underMaintenance = assets.filter(
      (a) => a.status === 'Under Maintenance'
    ).length;
    const defectiveAssets = assets.filter(
      (a) => a.status === 'Defective'
    ).length;
    const retiredAssets = assets.filter((a) => a.status === 'Retired').length;

    return {
      totalAssets,
      totalComputers,
      totalLaptops,
      totalPrinters,
      totalNetworkDevices,
      availableAssets,
      assignedAssets,
      underMaintenance,
      defectiveAssets,
      retiredAssets,
    };
  }, [assets]);

  const kpiCards: KpiCardItem[] = [
    {
      id: 'total',
      label: 'Total IT Assets',
      value: kpiTotals.totalAssets,
      subtext: 'All registered equipment',
      toneClass: 'text-[#0B192C] dark:text-slate-100',
    },
    {
      id: 'computers',
      label: 'Total Computers',
      value: kpiTotals.totalComputers,
      subtext: 'Desktop workstations',
      filterCategoryGroup: 'Computers',
      toneClass: 'text-slate-900 dark:text-slate-100',
    },
    {
      id: 'laptops',
      label: 'Total Laptops',
      value: kpiTotals.totalLaptops,
      subtext: 'Mobile corporate units',
      filterCategoryGroup: 'Laptops',
      toneClass: 'text-slate-900 dark:text-slate-100',
    },
    {
      id: 'printers',
      label: 'Total Printers',
      value: kpiTotals.totalPrinters,
      subtext: 'Multifunction & laser',
      filterCategoryGroup: 'Printers',
      toneClass: 'text-slate-900 dark:text-slate-100',
    },
    {
      id: 'network',
      label: 'Total Network Devices',
      value: kpiTotals.totalNetworkDevices,
      subtext: 'Routers & switches',
      filterCategoryGroup: 'Network',
      toneClass: 'text-slate-900 dark:text-slate-100',
    },
    {
      id: 'available',
      label: 'Available Assets',
      value: kpiTotals.availableAssets,
      subtext: 'Ready for deployment',
      filterStatus: 'Available',
      toneClass: 'text-emerald-700 dark:text-emerald-400',
    },
    {
      id: 'assigned',
      label: 'Assigned Assets',
      value: kpiTotals.assignedAssets,
      subtext: 'Issued to personnel',
      filterStatus: 'Assigned',
      toneClass: 'text-[#16325B] dark:text-sky-400',
    },
    {
      id: 'maintenance',
      label: 'Under Maintenance',
      value: kpiTotals.underMaintenance,
      subtext: 'Active repair tickets',
      filterStatus: 'Under Maintenance',
      toneClass: 'text-amber-700 dark:text-amber-400',
    },
    {
      id: 'defective',
      label: 'Defective Assets',
      value: kpiTotals.defectiveAssets,
      subtext: 'Flagged hardware faults',
      filterStatus: 'Defective',
      toneClass: 'text-rose-700 dark:text-rose-400',
    },
    {
      id: 'retired',
      label: 'Retired Assets',
      value: kpiTotals.retiredAssets,
      subtext: 'Decommissioned inventory',
      filterStatus: 'Retired',
      toneClass: 'text-slate-600 dark:text-slate-400',
    },
  ];

  // Dynamic Chart.js Configurations computed from live assets
  const distributionConfig: ChartConfiguration<'doughnut'> = useMemo(() => {
    const series = [
      {
        label: 'Assigned',
        count: kpiTotals.assignedAssets,
        color: isDark ? '#3B82F6' : '#16325B',
      },
      { label: 'Available', count: kpiTotals.availableAssets, color: '#15803D' },
      {
        label: 'Under Maintenance',
        count: kpiTotals.underMaintenance,
        color: '#D97706',
      },
      { label: 'Defective', count: kpiTotals.defectiveAssets, color: '#DC2626' },
      { label: 'Retired', count: kpiTotals.retiredAssets, color: '#64748B' },
    ];
    return {
      type: 'doughnut',
      data: {
        labels: series.map((s) => s.label),
        datasets: [
          {
            data: series.map((s) => s.count),
            backgroundColor: series.map((s) => s.color),
            borderColor: isDark ? '#0F172A' : '#FFFFFF',
            borderWidth: 2,
            hoverOffset: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 10,
              boxHeight: 10,
              padding: 12,
              color: isDark ? '#CBD5E1' : '#334155',
              font: {
                family: 'Public Sans, sans-serif',
                size: 11,
              },
            },
          },
          tooltip: {
            backgroundColor: '#0B192C',
            padding: 10,
            titleFont: { family: 'Plus Jakarta Sans, sans-serif', size: 12 },
            bodyFont: { family: 'JetBrains Mono, monospace', size: 11 },
          },
        },
      },
    };
  }, [kpiTotals, isDark]);

  const departmentChartData: DepartmentAssetDatum[] = useMemo(() => {
    return COMPANY_DEPARTMENTS.map((dept) => {
      const deptAssets = assets.filter((a) => a.department === dept);
      return {
        department: dept,
        total: deptAssets.length,
        assigned: deptAssets.filter((a) => a.status === 'Assigned').length,
        available: deptAssets.filter((a) => a.status === 'Available').length,
        maintenanceOrDefective: deptAssets.filter(
          (a) => a.status === 'Under Maintenance' || a.status === 'Defective'
        ).length,
      };
    }).sort((a, b) => b.total - a.total);
  }, [assets]);

  const branchConfig: ChartConfiguration<'bar'> = useMemo(() => {
    const counts = COMPANY_BRANCHES.map((branch) => ({
      branch,
      count: assets.filter((a) => a.branch === branch).length,
    })).sort((a, b) => b.count - a.count);

    return {
      type: 'bar',
      data: {
        labels: counts.map((b) => b.branch),
        datasets: [
          {
            label: 'Total Assets',
            data: counts.map((b) => b.count),
            backgroundColor: isDark ? '#3B82F6' : '#2563EB',
            borderRadius: 4,
            maxBarThickness: 36,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0B192C',
            padding: 10,
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: isDark ? '#1E293B' : '#F1F5F9' },
            ticks: {
              precision: 0,
              color: isDark ? '#94A3B8' : '#64748B',
              font: { family: 'JetBrains Mono, monospace', size: 11 },
            },
          },
          x: {
            grid: { display: false },
            ticks: {
              autoSkip: false,
              maxRotation: 35,
              minRotation: 0,
              color: isDark ? '#CBD5E1' : '#334155',
              font: { family: 'Public Sans, sans-serif', size: 10 },
            },
          },
        },
      },
    };
  }, [assets, isDark]);

  const centerLabel = useMemo(
    () => ({ value: String(kpiTotals.totalAssets), caption: 'Total Assets' }),
    [kpiTotals.totalAssets]
  );

  // Filter + Sort + Paginate Recently Added Assets
  const filteredAssets = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return assets
      .filter((asset) => {
        if (branchFilter !== 'All' && asset.branch !== branchFilter) {
          return false;
        }
        if (statusFilter !== 'All' && asset.status !== statusFilter) {
          return false;
        }
        if (categoryGroupFilter !== 'All') {
          if (
            categoryGroupFilter === 'Computers' &&
            asset.category !== 'System Unit'
          ) {
            return false;
          }
          if (
            categoryGroupFilter === 'Laptops' &&
            asset.category !== 'Laptops'
          ) {
            return false;
          }
          if (
            categoryGroupFilter === 'Printers' &&
            asset.category !== 'Printers'
          ) {
            return false;
          }
          if (
            categoryGroupFilter === 'Network' &&
            asset.category !== 'Routers' &&
            asset.category !== 'Switches'
          ) {
            return false;
          }
        }
        if (q) {
          const haystack = [
            asset.assetTag,
            asset.assetName,
            asset.category,
            asset.brand,
            asset.serialNumber,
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
        const cmp = String(valA).localeCompare(String(valB));
        return sortDirection === 'asc' ? cmp : -cmp;
      });
  }, [
    assets,
    branchFilter,
    statusFilter,
    categoryGroupFilter,
    globalSearchQuery,
    sortKey,
    sortDirection,
  ]);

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

  const handleKpiClick = (card: KpiCardItem) => {
    if (card.id === 'total') {
      setStatusFilter('All');
      setCategoryGroupFilter('All');
      setBranchFilter('All');
      onGlobalSearchChange('');
    } else if (card.filterStatus) {
      setCategoryGroupFilter('All');
      setStatusFilter((prev) =>
        prev === card.filterStatus ? 'All' : card.filterStatus!
      );
    } else if (card.filterCategoryGroup) {
      setStatusFilter('All');
      setCategoryGroupFilter((prev) =>
        prev === card.filterCategoryGroup ? 'All' : card.filterCategoryGroup!
      );
    }
    setCurrentPage(1);
  };

  const resetFilters = () => {
    setBranchFilter('All');
    setStatusFilter('All');
    setCategoryGroupFilter('All');
    onGlobalSearchChange('');
    setCurrentPage(1);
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

  const hasActiveFilters =
    branchFilter !== 'All' ||
    statusFilter !== 'All' ||
    categoryGroupFilter !== 'All' ||
    globalSearchQuery.trim() !== '';

  return (
    <div className="space-y-6">
      {/* Page Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Enterprise IT Fleet Overview
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Live asset distribution, branch allocation, and operational health across{' '}
            {COMPANY_BRANCHES.length} branches.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateModule('assets')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Manage IT Assets
          </button>
        </div>
      </div>

      {/* 10 KPI Summary Cards */}
      <section aria-label="Asset Inventory Metrics">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
          {kpiCards.map((card) => {
            const isSelected =
              (card.filterStatus && statusFilter === card.filterStatus) ||
              (card.filterCategoryGroup &&
                categoryGroupFilter === card.filterCategoryGroup);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleKpiClick(card)}
                className={`text-left bg-white dark:bg-slate-900 rounded-lg p-4 transition-colors border ${
                  isSelected
                    ? 'border-[#16325B] dark:border-sky-400 ring-1 ring-[#16325B] dark:ring-sky-400'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
                  {card.label}
                </div>
                <div
                  className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${card.toneClass}`}
                >
                  {card.value}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                  {card.subtext}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Charts Row */}
      <section
        aria-label="Fleet Distribution Charts"
        className="grid grid-cols-1 lg:grid-cols-3 gap-5"
      >
        <ChartCard
          title="Asset Distribution"
          subtitle={`Operational status across ${kpiTotals.totalAssets} registered units`}
          config={distributionConfig}
          heightClass="h-72"
          centerLabel={centerLabel}
        />
        <section className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              Assets by Department
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Total IT hardware distribution across all {COMPANY_DEPARTMENTS.length} departments
            </p>
          </div>
          <div className="relative w-full h-72 min-w-0">
            <ResponsiveContainer
              width="100%"
              height={288}
              minWidth={0}
              initialDimension={{ width: 320, height: 288 }}
            >
              <BarChart
                data={departmentChartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke={isDark ? '#1E293B' : '#F1F5F9'}
                  strokeDasharray="3 3"
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fill: isDark ? '#94A3B8' : '#64748B',
                    fontSize: 11,
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                <YAxis
                  type="category"
                  dataKey="department"
                  width={84}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fill: isDark ? '#CBD5E1' : '#334155',
                    fontSize: 11,
                    fontFamily: 'Public Sans, sans-serif',
                  }}
                />
                <Tooltip
                  cursor={{
                    fill: isDark
                      ? 'rgba(51, 65, 85, 0.35)'
                      : 'rgba(241, 245, 249, 0.85)',
                  }}
                  content={<DepartmentAssetTooltip />}
                />
                <Bar
                  dataKey="total"
                  name="Total IT Assets"
                  fill={isDark ? '#38BDF8' : '#16325B'}
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <ChartCard
          title="Assets by Branch"
          subtitle="Allocation across company offices"
          config={branchConfig}
          heightClass="h-72"
        />
      </section>

      {/* Recently Added Assets */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recently Added Assets
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any column header to sort, or select a KPI card above to filter.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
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
                placeholder="Filter table..."
                aria-label="Filter recently added assets"
                className="h-8 w-44 sm:w-52 pl-8 pr-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
            </div>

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
              <option value="Available">Available</option>
              <option value="Assigned">Assigned</option>
              <option value="Under Maintenance">Under Maintenance</option>
              <option value="Defective">Defective</option>
              <option value="Retired">Retired</option>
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
                    <span>Asset Name &amp; Model</span>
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
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('purchaseDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    <span>Purchase Date</span>
                    {renderSortIcon('purchaseDate')}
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
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {paginatedAssets.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 px-4 text-center text-slate-500 dark:text-slate-400"
                  >
                    No assets match your active filters.{' '}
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
                paginatedAssets.map((asset) => (
                  <tr
                    key={asset.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-medium text-[#16325B] dark:text-sky-400 whitespace-nowrap tabular-nums">
                      {asset.assetTag}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {asset.assetName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {asset.brand} · SN:{' '}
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
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {asset.purchaseDate}
                    </td>
                    <td
                      className={`py-3 px-4 whitespace-nowrap ${statusTextClass(
                        asset.status
                      )}`}
                    >
                      {asset.status}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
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
            records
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

      {/* Bottom 2-Column Row: Recently Assigned Assets & Recent Activity Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="min-w-0 xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recently Assigned Assets
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Latest equipment handoffs with employee accountability
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('assignments')}
              className="text-xs font-semibold text-[#16325B] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              View Module
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 whitespace-nowrap">Assignment</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Equipment</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Employee</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Date Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {assignments.slice(0, 5).map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-medium text-[#16325B] dark:text-sky-400 tabular-nums">
                        {row.assignmentCode}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {row.assetTag}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {row.assetName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.category} · {row.conditionAtIssue}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {row.employeeName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.department} · {row.branch}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      {row.dateIssued}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="min-w-0 xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent Activity Logs
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Security audit trail across inventory operations
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('users')}
              className="text-xs font-semibold text-[#16325B] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              Security Spec
            </button>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {activityLogs.slice(0, 6).map((log) => (
              <li
                key={log.id}
                className="px-5 py-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {log.action}
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                    {log.timestamp}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {log.target}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {log.actorName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{log.actorRole}</span>
                  <span aria-hidden="true">·</span>
                  <span>{log.module}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{log.ipAddress}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
