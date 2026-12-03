import { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
} from 'lucide-react';
import {
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
} from '../data/dashboardSampleData';
import {
  AssetRecord,
  EmployeeRecord,
  MaintenanceRecord,
  SoftwareLicenseRecord,
  UserProfile,
} from '../types/inventory';

type ReportTypeId =
  | 'complete_inventory'
  | 'by_department'
  | 'by_branch'
  | 'assigned_assets'
  | 'available_assets'
  | 'defective_assets'
  | 'retired_assets'
  | 'maintenance_history'
  | 'employee_assignments'
  | 'warranty_expiration'
  | 'software_licenses';

interface ReportDefinition {
  id: ReportTypeId;
  label: string;
  description: string;
  dateFieldLabel: string;
}

const REPORT_CATALOG: ReportDefinition[] = [
  {
    id: 'complete_inventory',
    label: 'Complete IT Asset Inventory',
    description: 'Full register of hardware assets with purchase cost and status.',
    dateFieldLabel: 'Purchase Date',
  },
  {
    id: 'by_department',
    label: 'Assets by Department',
    description: 'Department-level hardware allocation, valuation, and status breakdown.',
    dateFieldLabel: 'Purchase Date',
  },
  {
    id: 'by_branch',
    label: 'Assets by Branch',
    description: 'Branch and regional office asset count and total hardware value.',
    dateFieldLabel: 'Purchase Date',
  },
  {
    id: 'assigned_assets',
    label: 'Assigned Assets',
    description: 'Active IT equipment currently issued to company personnel.',
    dateFieldLabel: 'Purchase Date',
  },
  {
    id: 'available_assets',
    label: 'Available Assets',
    description: 'Unassigned hardware units ready for immediate deployment.',
    dateFieldLabel: 'Purchase Date',
  },
  {
    id: 'defective_assets',
    label: 'Defective Assets',
    description: 'Hardware flagged as faulty or pending replacement.',
    dateFieldLabel: 'Purchase Date',
  },
  {
    id: 'retired_assets',
    label: 'Retired Assets',
    description: 'Decommissioned IT hardware removed from active fleet service.',
    dateFieldLabel: 'Purchase Date',
  },
  {
    id: 'maintenance_history',
    label: 'Maintenance History',
    description: 'Repair tickets, assigned technicians, troubleshooting notes, and repair costs.',
    dateFieldLabel: 'Maintenance Date',
  },
  {
    id: 'employee_assignments',
    label: 'Employee Asset Assignments',
    description: 'Employee custody ledger showing assigned equipment per staff member.',
    dateFieldLabel: 'Purchase Date',
  },
  {
    id: 'warranty_expiration',
    label: 'Warranty Expiration Report',
    description: 'Hardware warranty expiration schedule sorted chronologically.',
    dateFieldLabel: 'Warranty Expiration',
  },
  {
    id: 'software_licenses',
    label: 'Software License Expiration Report',
    description: 'Commercial software seats, versions, assigned hosts, and license expiration dates.',
    dateFieldLabel: 'Expiration Date',
  },
];

interface ReportsViewProps {
  assets: AssetRecord[];
  employees: EmployeeRecord[];
  maintenanceRecords: MaintenanceRecord[];
  softwareLicenses: SoftwareLicenseRecord[];
  currentUser: UserProfile;
  onExportLogged: (format: 'CSV' | 'Excel' | 'PDF/Print', reportLabel: string) => void;
}

interface ReportTableData {
  columns: string[];
  rows: (string | number)[][];
  summaryMetrics: { label: string; value: string }[];
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(value: string | number): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inDateRange(
  dateStr: string | null | undefined,
  from: string,
  to: string
): boolean {
  if (!from && !to) return true;
  if (!dateStr) return false;
  if (from && dateStr < from) return false;
  if (to && dateStr > to) return false;
  return true;
}

export function ReportsView({
  assets,
  employees,
  maintenanceRecords,
  softwareLicenses,
  currentUser,
  onExportLogged,
}: ReportsViewProps) {
  const [selectedReport, setSelectedReport] =
    useState<ReportTypeId>('complete_inventory');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const activeDef = useMemo(
    () =>
      REPORT_CATALOG.find((r) => r.id === selectedReport) ?? REPORT_CATALOG[0],
    [selectedReport]
  );

  const employeeLookupByName = useMemo(() => {
    const map = new Map<string, EmployeeRecord>();
    for (const emp of employees) {
      map.set(emp.fullName.toLowerCase(), emp);
    }
    return map;
  }, [employees]);

  const assetLookupById = useMemo(() => {
    const map = new Map<number, AssetRecord>();
    for (const asset of assets) {
      map.set(asset.id, asset);
    }
    return map;
  }, [assets]);

  const reportData: ReportTableData = useMemo(() => {
    const filterAssetCommon = (asset: AssetRecord, dateField: string) => {
      if (
        departmentFilter !== 'All' &&
        asset.department !== departmentFilter
      ) {
        return false;
      }
      if (branchFilter !== 'All' && asset.branch !== branchFilter) {
        return false;
      }
      if (!inDateRange(dateField, dateFrom, dateTo)) {
        return false;
      }
      return true;
    };

    if (selectedReport === 'by_department') {
      const filtered = assets.filter((a) =>
        filterAssetCommon(a, a.purchaseDate)
      );
      const depts =
        departmentFilter === 'All'
          ? COMPANY_DEPARTMENTS
          : [departmentFilter];
      const rows = depts.map((dept) => {
        const items = filtered.filter((a) => a.department === dept);
        const assigned = items.filter((a) => a.status === 'Assigned').length;
        const available = items.filter((a) => a.status === 'Available').length;
        const maint = items.filter(
          (a) => a.status === 'Under Maintenance' || a.status === 'Defective'
        ).length;
        const totalCost = items.reduce((s, a) => s + a.purchaseCost, 0);
        return [
          dept,
          items.length,
          assigned,
          available,
          maint,
          `₱${totalCost.toLocaleString('en-PH')}`,
        ];
      });
      const grandTotalValue = filtered.reduce((s, a) => s + a.purchaseCost, 0);
      return {
        columns: [
          'Department',
          'Total Assets',
          'Assigned',
          'Available',
          'Maint. / Defective',
          'Total Valuation',
        ],
        rows,
        summaryMetrics: [
          { label: 'Departments Covered', value: String(rows.length) },
          { label: 'Matching Assets', value: String(filtered.length) },
          {
            label: 'Total Valuation',
            value: `₱${grandTotalValue.toLocaleString('en-PH')}`,
          },
        ],
      };
    }

    if (selectedReport === 'by_branch') {
      const filtered = assets.filter((a) =>
        filterAssetCommon(a, a.purchaseDate)
      );
      const branches =
        branchFilter === 'All' ? COMPANY_BRANCHES : [branchFilter];
      const rows = branches.map((br) => {
        const items = filtered.filter((a) => a.branch === br);
        const assigned = items.filter((a) => a.status === 'Assigned').length;
        const available = items.filter((a) => a.status === 'Available').length;
        const maint = items.filter(
          (a) => a.status === 'Under Maintenance' || a.status === 'Defective'
        ).length;
        const totalCost = items.reduce((s, a) => s + a.purchaseCost, 0);
        return [
          br,
          items.length,
          assigned,
          available,
          maint,
          `₱${totalCost.toLocaleString('en-PH')}`,
        ];
      });
      const grandTotalValue = filtered.reduce((s, a) => s + a.purchaseCost, 0);
      return {
        columns: [
          'Branch / Office',
          'Total Assets',
          'Assigned',
          'Available',
          'Maint. / Defective',
          'Total Valuation',
        ],
        rows,
        summaryMetrics: [
          { label: 'Branches Covered', value: String(rows.length) },
          { label: 'Matching Assets', value: String(filtered.length) },
          {
            label: 'Total Valuation',
            value: `₱${grandTotalValue.toLocaleString('en-PH')}`,
          },
        ],
      };
    }

    if (selectedReport === 'maintenance_history') {
      const filtered = maintenanceRecords.filter((rec) => {
        const linkedAsset = assetLookupById.get(rec.assetId);
        if (
          departmentFilter !== 'All' &&
          linkedAsset?.department !== departmentFilter
        ) {
          return false;
        }
        if (branchFilter !== 'All' && rec.branch !== branchFilter) {
          return false;
        }
        if (!inDateRange(rec.maintenanceDate, dateFrom, dateTo)) {
          return false;
        }
        return true;
      });
      const totalCost = filtered.reduce((s, r) => s + r.repairCost, 0);
      const activeTickets = filtered.filter(
        (r) => r.repairStatus === 'Pending' || r.repairStatus === 'In Progress'
      ).length;
      return {
        columns: [
          'Ticket Code',
          'Date',
          'Asset Tag',
          'Asset Name',
          'Branch',
          'Technician',
          'Repair Status',
          'Repair Cost',
          'Reported Issue',
        ],
        rows: filtered.map((r) => [
          r.ticketCode,
          r.maintenanceDate,
          r.assetTag,
          r.assetName,
          r.branch,
          r.technicianAssigned,
          r.repairStatus,
          `₱${r.repairCost.toLocaleString('en-PH')}`,
          r.reportedIssue,
        ]),
        summaryMetrics: [
          { label: 'Maintenance Tickets', value: String(filtered.length) },
          { label: 'Active Queue', value: String(activeTickets) },
          {
            label: 'Total Repair Spend',
            value: `₱${totalCost.toLocaleString('en-PH')}`,
          },
        ],
      };
    }

    if (selectedReport === 'employee_assignments') {
      const filtered = assets.filter(
        (a) =>
          Boolean(a.assignedEmployee) && filterAssetCommon(a, a.purchaseDate)
      );
      return {
        columns: [
          'Employee',
          'Employee ID',
          'Asset Tag',
          'Asset Name',
          'Category',
          'Department',
          'Branch',
          'Condition',
          'Purchase Date',
        ],
        rows: filtered.map((a) => {
          const emp = a.assignedEmployee
            ? employeeLookupByName.get(a.assignedEmployee.toLowerCase())
            : undefined;
          return [
            a.assignedEmployee ?? 'Unassigned',
            emp?.employeeCode ?? '—',
            a.assetTag,
            a.assetName,
            a.category,
            a.department,
            a.branch,
            a.condition,
            a.purchaseDate,
          ];
        }),
        summaryMetrics: [
          { label: 'Assigned Units', value: String(filtered.length) },
          {
            label: 'Unique Custodians',
            value: String(
              new Set(filtered.map((a) => a.assignedEmployee)).size
            ),
          },
        ],
      };
    }

    if (selectedReport === 'warranty_expiration') {
      const filtered = assets
        .filter((a) => filterAssetCommon(a, a.warrantyExpiration))
        .sort((a, b) =>
          a.warrantyExpiration.localeCompare(b.warrantyExpiration)
        );
      const today = new Date().toISOString().slice(0, 10);
      const expiredCount = filtered.filter(
        (a) => a.warrantyExpiration < today
      ).length;
      return {
        columns: [
          'Asset Tag',
          'Asset Name',
          'Category',
          'Supplier',
          'Department',
          'Branch',
          'Purchase Date',
          'Warranty Expiration',
          'Status',
        ],
        rows: filtered.map((a) => [
          a.assetTag,
          a.assetName,
          a.category,
          a.supplier,
          a.department,
          a.branch,
          a.purchaseDate,
          a.warrantyExpiration,
          a.warrantyExpiration < today ? 'Warranty Expired' : a.status,
        ]),
        summaryMetrics: [
          { label: 'Assets Listed', value: String(filtered.length) },
          { label: 'Past Warranty', value: String(expiredCount) },
        ],
      };
    }

    if (selectedReport === 'software_licenses') {
      const filtered = softwareLicenses
        .filter((lic) => {
          const emp = lic.assignedEmployee
            ? employeeLookupByName.get(lic.assignedEmployee.toLowerCase())
            : undefined;
          if (
            departmentFilter !== 'All' &&
            emp?.department !== departmentFilter
          ) {
            return false;
          }
          if (branchFilter !== 'All' && emp?.branch !== branchFilter) {
            return false;
          }
          const dateTarget = lic.expirationDate ?? lic.installationDate;
          if (!inDateRange(dateTarget, dateFrom, dateTo)) {
            return false;
          }
          return true;
        })
        .sort((a, b) =>
          (a.expirationDate ?? '9999-12-31').localeCompare(
            b.expirationDate ?? '9999-12-31'
          )
        );
      const totalSeats = filtered.reduce((s, l) => s + l.numberOfLicenses, 0);
      const expiringOrExpired = filtered.filter(
        (l) => l.status === 'Expired' || l.status === 'Expiring Soon'
      ).length;
      return {
        columns: [
          'Software Name',
          'Version',
          'License Type',
          'Seats',
          'Assigned Computer',
          'Assigned Employee',
          'Installed',
          'Expiration Date',
          'Status',
        ],
        rows: filtered.map((l) => [
          l.softwareName,
          l.softwareVersion,
          l.licenseType,
          l.numberOfLicenses,
          l.assignedComputer ?? 'Pool License',
          l.assignedEmployee ?? 'Unassigned',
          l.installationDate,
          l.expirationDate ?? 'Perpetual',
          l.status,
        ]),
        summaryMetrics: [
          { label: 'Software Titles', value: String(filtered.length) },
          { label: 'Total Seats', value: String(totalSeats) },
          {
            label: 'Expiring / Expired',
            value: String(expiringOrExpired),
          },
        ],
      };
    }

    // Standard Asset Inventory Variants (Complete, Assigned, Available, Defective, Retired)
    const statusTargetMap: Partial<Record<ReportTypeId, AssetRecord['status']>> =
      {
        assigned_assets: 'Assigned',
        available_assets: 'Available',
        defective_assets: 'Defective',
        retired_assets: 'Retired',
      };
    const requiredStatus = statusTargetMap[selectedReport];

    const filtered = assets.filter((a) => {
      if (requiredStatus && a.status !== requiredStatus) return false;
      return filterAssetCommon(a, a.purchaseDate);
    });
    const totalValuation = filtered.reduce((s, a) => s + a.purchaseCost, 0);

    return {
      columns: [
        'Asset Tag',
        'Asset Name',
        'Category',
        'Brand / Model',
        'Serial Number',
        'Department',
        'Branch',
        'Assigned Employee',
        'Purchase Date',
        'Cost',
        'Status',
      ],
      rows: filtered.map((a) => [
        a.assetTag,
        a.assetName,
        a.category,
        `${a.brand} ${a.model}`,
        a.serialNumber,
        a.department,
        a.branch,
        a.assignedEmployee ?? 'Unassigned',
        a.purchaseDate,
        `₱${a.purchaseCost.toLocaleString('en-PH')}`,
        a.status,
      ]),
      summaryMetrics: [
        { label: 'Total Records', value: String(filtered.length) },
        {
          label: 'Total Valuation',
          value: `₱${totalValuation.toLocaleString('en-PH')}`,
        },
      ],
    };
  }, [
    selectedReport,
    assets,
    maintenanceRecords,
    softwareLicenses,
    departmentFilter,
    branchFilter,
    dateFrom,
    dateTo,
    employeeLookupByName,
    assetLookupById,
  ]);

  const handleExportCsv = () => {
    const csvLines = [
      reportData.columns.map(escapeCsvCell).join(','),
      ...reportData.rows.map((row) => row.map(escapeCsvCell).join(',')),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csvLines], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `it_inventory_${selectedReport}_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onExportLogged('CSV', activeDef.label);
  };

  const handleExportExcel = () => {
    const headerRow = reportData.columns
      .map(
        (col) =>
          `<th style="background:#0B192C;color:#FFFFFF;font-weight:bold;padding:6px 10px;border:1px solid #CBD5E1;text-align:left;">${escapeHtml(
            col
          )}</th>`
      )
      .join('');
    const bodyRows = reportData.rows
      .map(
        (row) =>
          `<tr>${row
            .map(
              (cell) =>
                `<td style="padding:5px 10px;border:1px solid #CBD5E1;">${escapeHtml(
                  cell
                )}</td>`
            )
            .join('')}</tr>`
      )
      .join('');

    const htmlDocument = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8" /></head>
<body>
  <h3>IT INVENTORY MANAGEMENT SYSTEM — ${escapeHtml(activeDef.label)}</h3>
  <p>Generated: ${escapeHtml(new Date().toLocaleString())} | Department: ${escapeHtml(
      departmentFilter
    )} | Branch: ${escapeHtml(branchFilter)}</p>
  <table border="1" cellspacing="0" cellpadding="0">
    <thead><tr>${headerRow}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
</body>
</html>`;

    const blob = new Blob(['\uFEFF' + htmlDocument], {
      type: 'application/vnd.ms-excel;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `it_inventory_${selectedReport}_${dateStamp}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onExportLogged('Excel', activeDef.label);
  };

  const handlePrintPdf = () => {
    onExportLogged('PDF/Print', activeDef.label);
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  const resetFilters = () => {
    setDepartmentFilter('All');
    setBranchFilter('All');
    setDateFrom('');
    setDateTo('');
  };

  const hasActiveFilters =
    departmentFilter !== 'All' ||
    branchFilter !== 'All' ||
    dateFrom !== '' ||
    dateTo !== '';

  const quickTabs: { id: ReportTypeId; label: string }[] = [
    { id: 'complete_inventory', label: 'Asset Inventory' },
    { id: 'maintenance_history', label: 'Maintenance History' },
    { id: 'software_licenses', label: 'License Expirations' },
    { id: 'warranty_expiration', label: 'Warranty Expirations' },
    { id: 'employee_assignments', label: 'Employee Assignments' },
  ];

  return (
    <div className="space-y-5">
      {/* Print-Only Corporate Header */}
      <div className="hidden print:block border-b-2 border-[#0B192C] pb-4 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-bold tracking-wider text-[#16325B]">
              IT INVENTORY MANAGEMENT SYSTEM
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-1">
              {activeDef.label}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {activeDef.description}
            </p>
          </div>
          <div className="text-right text-[11px] text-slate-600 font-mono">
            <div>Generated: {new Date().toISOString().slice(0, 16).replace('T', ' ')}</div>
            <div>Prepared by: {currentUser.fullName}</div>
            <div>
              Scope: {departmentFilter} · {branchFilter}
            </div>
            {(dateFrom || dateTo) && (
              <div>
                Range: {dateFrom || 'Start'} to {dateTo || 'Present'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Screen Header & Export Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3 print:hidden">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Reports & Audit Exports
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Generate filtered summaries across asset inventories, maintenance history, and license expirations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={reportData.rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={reportData.rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            disabled={reportData.rows.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Report Selector & Filter Panel */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F6F9] dark:bg-slate-800 rounded-md w-fit max-w-full overflow-x-auto">
          {quickTabs.map((tab) => {
            const active = selectedReport === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedReport(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label
              htmlFor="report-type-select"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Full Report Catalog
            </label>
            <select
              id="report-type-select"
              value={selectedReport}
              onChange={(e) =>
                setSelectedReport(e.target.value as ReportTypeId)
              }
              className="w-full h-9 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            >
              {REPORT_CATALOG.map((rep) => (
                <option key={rep.id} value={rep.id}>
                  {rep.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-dept-filter"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Department
            </label>
            <select
              id="report-dept-filter"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            >
              <option value="All">All Departments</option>
              {COMPANY_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-branch-filter"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Branch / Office
            </label>
            <select
              id="report-branch-filter"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="w-full h-9 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            >
              <option value="All">All Branches</option>
              {COMPANY_BRANCHES.map((br) => (
                <option key={br} value={br}>
                  {br}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-date-from"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {activeDef.dateFieldLabel} From
            </label>
            <input
              id="report-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-9 px-2.5 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            />
          </div>

          <div>
            <label
              htmlFor="report-date-to"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {activeDef.dateFieldLabel} To
            </label>
            <div className="flex items-center gap-2">
              <input
                id="report-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  title="Reset Filters"
                  aria-label="Reset report filters"
                  className="h-9 px-2.5 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md text-slate-700 dark:text-slate-200 shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Summary Metrics Row */}
      <section
        aria-label="Report Summary Metrics"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
      >
        {reportData.summaryMetrics.map((metric) => (
          <div
            key={metric.label}
            className="bg-white dark:bg-slate-900 print:bg-white border border-slate-200 dark:border-slate-800 print:border-slate-300 rounded-lg p-4"
          >
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400 print:text-slate-600">
              {metric.label}
            </div>
            <div className="font-mono text-2xl font-semibold text-[#0B192C] dark:text-slate-100 print:text-[#0B192C] tabular-nums mt-1.5">
              {metric.value}
            </div>
          </div>
        ))}
      </section>

      {/* Printable Report Table */}
      <section className="bg-white dark:bg-slate-900 print:bg-white border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden print:border-slate-300 print:rounded-none">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 print:hidden">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {activeDef.label}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {activeDef.description}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
            {reportData.rows.length} rows
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 print:border-slate-300 bg-[#F8FAFC] dark:bg-slate-800/70 print:bg-[#F8FAFC] text-[11px] font-semibold text-slate-700 dark:text-slate-300 print:text-slate-700">
                {reportData.columns.map((col) => (
                  <th key={col} className="py-2.5 px-4 whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 print:divide-slate-200 text-xs">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={reportData.columns.length}
                    className="py-12 px-4 text-center text-slate-500 dark:text-slate-400 print:text-slate-500"
                  >
                    No records match the selected date range and department/branch filters.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, rowIndex) => (
                  <tr key={rowIndex} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 print:hover:bg-transparent">
                    {row.map((cell, cellIndex) => (
                      <td
                        key={cellIndex}
                        className="py-2.5 px-4 text-slate-800 dark:text-slate-200 print:text-slate-800 whitespace-nowrap tabular-nums"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
