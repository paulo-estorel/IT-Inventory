/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AccountSettingsModal } from './components/AccountSettingsModal';
import { AssetsView } from './components/AssetsView';
import { AssignmentsView } from './components/AssignmentsView';
import { DashboardView } from './components/DashboardView';
import { EmployeeManagementView } from './components/EmployeeManagementView';
import { InventorySuppliesView } from './components/InventorySuppliesView';
import { MaintenanceView } from './components/MaintenanceView';
import { ModuleBlueprintView } from './components/ModuleBlueprintView';
import { ReportsView } from './components/ReportsView';
import { Sidebar } from './components/Sidebar';
import { SoftwareLicenseView } from './components/SoftwareLicenseView';
import { TopBar } from './components/TopBar';
import { UsersSecurityView } from './components/UsersSecurityView';
import {
  THEME_STORAGE_KEY,
  ThemeContext,
  ThemeMode,
} from './context/ThemeContext';
import {
  DEFAULT_ROLE_PERMISSIONS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_ASSETS,
  INITIAL_ASSET_RETURNS,
  INITIAL_EMPLOYEES,
  INITIAL_MAINTENANCE_RECORDS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SOFTWARE_LICENSES,
  INITIAL_STOCK_TRANSACTIONS,
  INITIAL_SUPPLIES,
  INITIAL_SYSTEM_USERS,
  INITIAL_USER_PROFILE,
  RECENT_ASSIGNMENTS,
  normalizeAssetCategory,
  normalizeBranchName,
  normalizeDepartmentName,
} from './data/dashboardSampleData';
import {
  ActivityLogRecord,
  AssetRecord,
  AssetReturnRecord,
  AssetStatus,
  AssignmentRecord,
  EmployeeRecord,
  MaintenanceRecord,
  NavModuleId,
  PermissionAction,
  PermissionModule,
  RepairStatus,
  RolePermissionMatrix,
  SoftwareLicenseRecord,
  StockTransactionRecord,
  SupplyItemRecord,
  SystemNotification,
  SystemUserRecord,
  UserProfile,
  UserRole,
} from './types/inventory';

const ASSETS_STORAGE_KEY = 'it_inventory_assets_v1';
const EMPLOYEES_STORAGE_KEY = 'it_inventory_employees_v1';
const ASSIGNMENTS_STORAGE_KEY = 'it_inventory_assignments_v1';
const ASSET_RETURNS_STORAGE_KEY = 'it_inventory_asset_returns_v1';
const MAINTENANCE_STORAGE_KEY = 'it_inventory_maintenance_v1';
const SOFTWARE_STORAGE_KEY = 'it_inventory_software_v1';
const SUPPLIES_STORAGE_KEY = 'it_inventory_supplies_v1';
const STOCK_TX_STORAGE_KEY = 'it_inventory_stock_tx_v1';
const LOGS_STORAGE_KEY = 'it_inventory_logs_v1';
const USER_PROFILE_STORAGE_KEY = 'it_inventory_user_profile_v1';
const SYSTEM_USERS_STORAGE_KEY = 'it_inventory_system_users_v1';
const ROLE_PERMISSIONS_STORAGE_KEY = 'it_inventory_role_permissions_v1';

function loadStoredList<T>(
  key: string,
  fallback: T[],
  migrateItem?: (item: T) => T
): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return migrateItem ? parsed.map(migrateItem) : parsed;
      }
    }
  } catch {
    // Fallback to initial seed dataset
  }
  return fallback;
}

function loadStoredUserProfile(): UserProfile {
  try {
    const raw = window.localStorage.getItem(USER_PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed && typeof parsed.fullName === 'string') {
        return {
          ...INITIAL_USER_PROFILE,
          ...parsed,
          branch: normalizeBranchName(
            parsed.branch ?? INITIAL_USER_PROFILE.branch
          ),
          department: normalizeDepartmentName(
            parsed.department ?? INITIAL_USER_PROFILE.department
          ),
        };
      }
    }
  } catch {
    // Fallback to initial user profile
  }
  return INITIAL_USER_PROFILE;
}

function loadStoredTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light') {
      return raw;
    }
  } catch {
    // Fallback to light mode
  }
  return 'light';
}

function formatLogTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function deriveAssetStatusFromRepair(
  repairStatus: RepairStatus,
  currentAsset: AssetRecord
): AssetStatus {
  if (repairStatus === 'Pending' || repairStatus === 'In Progress') {
    return 'Under Maintenance';
  }
  if (repairStatus === 'Completed') {
    return currentAsset.assignedEmployee ? 'Assigned' : 'Available';
  }
  return 'Defective';
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavModuleId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [assets, setAssets] = useState<AssetRecord[]>(() =>
    loadStoredList(ASSETS_STORAGE_KEY, INITIAL_ASSETS, (a) => ({
      ...a,
      category: normalizeAssetCategory(a.category),
      branch: normalizeBranchName(a.branch),
      department: normalizeDepartmentName(a.department),
    }))
  );
  const [employees, setEmployees] = useState<EmployeeRecord[]>(() =>
    loadStoredList(EMPLOYEES_STORAGE_KEY, INITIAL_EMPLOYEES, (e) => ({
      ...e,
      branch: normalizeBranchName(e.branch),
      department: normalizeDepartmentName(e.department),
    }))
  );
  const [assignments, setAssignments] = useState<AssignmentRecord[]>(() =>
    loadStoredList(ASSIGNMENTS_STORAGE_KEY, RECENT_ASSIGNMENTS, (a) => ({
      ...a,
      category: normalizeAssetCategory(a.category),
      branch: normalizeBranchName(a.branch),
      department: normalizeDepartmentName(a.department),
      status: a.status ?? 'Active',
    }))
  );
  const [assetReturns, setAssetReturns] = useState<AssetReturnRecord[]>(() =>
    loadStoredList(ASSET_RETURNS_STORAGE_KEY, INITIAL_ASSET_RETURNS, (r) => ({
      ...r,
      category: normalizeAssetCategory(r.category),
      branch: normalizeBranchName(r.branch),
      department: normalizeDepartmentName(r.department),
    }))
  );
  const [maintenanceRecords, setMaintenanceRecords] = useState<
    MaintenanceRecord[]
  >(() =>
    loadStoredList(MAINTENANCE_STORAGE_KEY, INITIAL_MAINTENANCE_RECORDS, (m) => ({
      ...m,
      assetCategory: normalizeAssetCategory(m.assetCategory),
      branch: normalizeBranchName(m.branch),
    }))
  );
  const [softwareLicenses, setSoftwareLicenses] = useState<
    SoftwareLicenseRecord[]
  >(() => loadStoredList(SOFTWARE_STORAGE_KEY, INITIAL_SOFTWARE_LICENSES));
  const [supplies, setSupplies] = useState<SupplyItemRecord[]>(() =>
    loadStoredList(SUPPLIES_STORAGE_KEY, INITIAL_SUPPLIES, (s) => ({
      ...s,
      branch: normalizeBranchName(s.branch),
    }))
  );
  const [stockTransactions, setStockTransactions] = useState<
    StockTransactionRecord[]
  >(() =>
    loadStoredList(STOCK_TX_STORAGE_KEY, INITIAL_STOCK_TRANSACTIONS, (tx) => ({
      ...tx,
      branch: normalizeBranchName(tx.branch),
      department:
        tx.department === 'IT Stockroom'
          ? 'IT Stockroom'
          : normalizeDepartmentName(tx.department),
    }))
  );
  const [activityLogs, setActivityLogs] = useState<ActivityLogRecord[]>(() =>
    loadStoredList(LOGS_STORAGE_KEY, INITIAL_ACTIVITY_LOGS)
  );
  const [systemUsers, setSystemUsers] = useState<SystemUserRecord[]>(() =>
    loadStoredList(SYSTEM_USERS_STORAGE_KEY, INITIAL_SYSTEM_USERS, (u) => ({
      ...u,
      branch: normalizeBranchName(u.branch),
      department: normalizeDepartmentName(u.department),
    }))
  );
  const [rolePermissions, setRolePermissions] = useState<RolePermissionMatrix>(
    () => {
      try {
        const raw = window.localStorage.getItem(ROLE_PERMISSIONS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<RolePermissionMatrix>;
          if (parsed && parsed['Super Admin']) {
            return { ...DEFAULT_ROLE_PERMISSIONS, ...parsed };
          }
        }
      } catch {
        // Fallback to defaults
      }
      return DEFAULT_ROLE_PERMISSIONS;
    }
  );
  const [notifications, setNotifications] = useState<SystemNotification[]>(
    INITIAL_NOTIFICATIONS
  );
  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    loadStoredUserProfile()
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => loadStoredTheme());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.colorScheme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(ASSETS_STORAGE_KEY, JSON.stringify(assets));
    } catch {
      // Ignore storage quota errors
    }
  }, [assets]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        EMPLOYEES_STORAGE_KEY,
        JSON.stringify(employees)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [employees]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ASSIGNMENTS_STORAGE_KEY,
        JSON.stringify(assignments)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [assignments]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ASSET_RETURNS_STORAGE_KEY,
        JSON.stringify(assetReturns)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [assetReturns]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        MAINTENANCE_STORAGE_KEY,
        JSON.stringify(maintenanceRecords)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [maintenanceRecords]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SOFTWARE_STORAGE_KEY,
        JSON.stringify(softwareLicenses)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [softwareLicenses]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SUPPLIES_STORAGE_KEY,
        JSON.stringify(supplies)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [supplies]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STOCK_TX_STORAGE_KEY,
        JSON.stringify(stockTransactions)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [stockTransactions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        LOGS_STORAGE_KEY,
        JSON.stringify(activityLogs)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [activityLogs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        USER_PROFILE_STORAGE_KEY,
        JSON.stringify(userProfile)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [userProfile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SYSTEM_USERS_STORAGE_KEY,
        JSON.stringify(systemUsers)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [systemUsers]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ROLE_PERMISSIONS_STORAGE_KEY,
        JSON.stringify(rolePermissions)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [rolePermissions]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3500);
  };

  const appendActivityLog = (
    moduleName: string,
    action: string,
    target: string
  ) => {
    const newLog: ActivityLogRecord = {
      id: Date.now(),
      timestamp: formatLogTimestamp(),
      actorName: userProfile.fullName,
      actorRole: userProfile.role,
      module: moduleName,
      action,
      target,
      ipAddress: '10.20.4.15',
    };
    setActivityLogs((prev) => [newLog, ...prev]);
  };

  // Asset CRUD handlers
  const handleAddAsset = (newAsset: AssetRecord) => {
    setAssets((prev) => [newAsset, ...prev]);
    appendActivityLog(
      'IT Assets',
      'Registered new IT asset',
      `${newAsset.assetTag} (${newAsset.assetName})`
    );
    showToast(`Asset ${newAsset.assetTag} added to inventory.`);
  };

  const handleUpdateAsset = (updatedAsset: AssetRecord) => {
    setAssets((prev) =>
      prev.map((item) => (item.id === updatedAsset.id ? updatedAsset : item))
    );
    appendActivityLog(
      'IT Assets',
      'Updated asset record',
      `${updatedAsset.assetTag} (${updatedAsset.status})`
    );
    showToast(`Asset ${updatedAsset.assetTag} updated.`);
  };

  const handleDeleteAsset = (assetToDelete: AssetRecord) => {
    setAssets((prev) => prev.filter((item) => item.id !== assetToDelete.id));
    appendActivityLog(
      'IT Assets',
      'Deleted asset record',
      `${assetToDelete.assetTag} (${assetToDelete.assetName})`
    );
    showToast(`Asset ${assetToDelete.assetTag} removed from inventory.`);
  };

  // Employee CRUD handlers + multi-asset custody sync
  const handleAddEmployee = (newEmployee: EmployeeRecord) => {
    setEmployees((prev) => [newEmployee, ...prev]);
    appendActivityLog(
      'Employees',
      'Registered new employee',
      `${newEmployee.employeeCode} · ${newEmployee.fullName}`
    );
    showToast(`Employee ${newEmployee.fullName} added.`);
  };

  const handleUpdateEmployee = (
    updatedEmployee: EmployeeRecord,
    previousFullName: string
  ) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id === updatedEmployee.id ? updatedEmployee : emp
      )
    );
    if (previousFullName !== updatedEmployee.fullName) {
      setAssets((prev) =>
        prev.map((asset) =>
          asset.assignedEmployee === previousFullName
            ? { ...asset, assignedEmployee: updatedEmployee.fullName }
            : asset
        )
      );
    }
    appendActivityLog(
      'Employees',
      'Updated employee record',
      `${updatedEmployee.employeeCode} · ${updatedEmployee.fullName}`
    );
    showToast(`Employee ${updatedEmployee.fullName} updated.`);
  };

  const handleDeleteEmployee = (employeeToDelete: EmployeeRecord) => {
    setEmployees((prev) =>
      prev.filter((emp) => emp.id !== employeeToDelete.id)
    );
    setAssets((prev) =>
      prev.map((asset) =>
        asset.assignedEmployee &&
        asset.assignedEmployee.toLowerCase() ===
          employeeToDelete.fullName.toLowerCase()
          ? {
              ...asset,
              assignedEmployee: null,
              status: asset.status === 'Assigned' ? 'Available' : asset.status,
              lastUpdated: formatLogTimestamp(),
            }
          : asset
      )
    );
    appendActivityLog(
      'Employees',
      'Removed employee record',
      `${employeeToDelete.employeeCode} · ${employeeToDelete.fullName}`
    );
    showToast(`Employee ${employeeToDelete.fullName} removed.`);
  };

  const handleAssignAssetToEmployee = (
    assetId: number,
    employee: EmployeeRecord
  ) => {
    const targetAsset = assets.find((a) => a.id === assetId);
    if (!targetAsset) return;
    const now = formatLogTimestamp();
    const today = now.slice(0, 10);
    const year = now.slice(0, 4);
    const nextCode = `ASN-${year}-${String(assignments.length + 185).padStart(
      4,
      '0'
    )}`;

    const newAssignment: AssignmentRecord = {
      id: Date.now(),
      assignmentCode: nextCode,
      assetId: targetAsset.id,
      assetTag: targetAsset.assetTag,
      assetName: targetAsset.assetName,
      category: targetAsset.category,
      serialNumber: targetAsset.serialNumber,
      employeeRecordId: employee.id,
      employeeName: employee.fullName,
      employeeId: employee.employeeCode,
      department: employee.department,
      branch: employee.branch,
      dateIssued: today,
      issuedBy: userProfile.fullName,
      conditionAtIssue: targetAsset.condition,
      issuanceNotes: 'Issued directly from Employee Custody directory.',
      status: 'Active',
      returnedAt: null,
    };

    setAssignments((prev) => [newAssignment, ...prev]);
    setAssets((prev) =>
      prev.map((asset) =>
        asset.id === assetId
          ? {
              ...asset,
              assignedEmployee: employee.fullName,
              department: employee.department,
              branch: employee.branch,
              status: 'Assigned',
              lastUpdated: now,
            }
          : asset
      )
    );
    appendActivityLog(
      'Asset Assignment',
      'Issued asset to employee',
      `${targetAsset.assetTag} -> ${employee.fullName}`
    );
    showToast(`${targetAsset.assetTag} assigned to ${employee.fullName}.`);
  };

  const handleUnassignAssetFromEmployee = (assetId: number) => {
    const targetAsset = assets.find((a) => a.id === assetId);
    if (!targetAsset) return;
    const now = formatLogTimestamp();
    const today = now.slice(0, 10);
    const activeAssign = assignments.find(
      (a) =>
        (a.status ?? 'Active') === 'Active' &&
        (a.assetId === assetId || a.assetTag === targetAsset.assetTag)
    );

    if (activeAssign) {
      const returnRecord: AssetReturnRecord = {
        id: Date.now(),
        returnCode: `RET-${now.slice(0, 4)}-${String(
          assetReturns.length + 32
        ).padStart(4, '0')}`,
        assignmentId: activeAssign.id,
        assignmentCode: activeAssign.assignmentCode,
        assetId: targetAsset.id,
        assetTag: targetAsset.assetTag,
        assetName: targetAsset.assetName,
        category: targetAsset.category,
        serialNumber: targetAsset.serialNumber,
        employeeName: activeAssign.employeeName,
        employeeId: activeAssign.employeeId,
        department: activeAssign.department,
        branch: activeAssign.branch,
        dateIssued: activeAssign.dateIssued,
        returnDate: today,
        conditionAtIssue: activeAssign.conditionAtIssue,
        returnCondition: targetAsset.condition,
        restoredStatus: 'Available',
        receivedBy: userProfile.fullName,
        inspectionNotes: 'Unassigned from Employee directory and restored to Available.',
        dateCreated: now,
      };
      setAssetReturns((prev) => [returnRecord, ...prev]);
      setAssignments((prev) =>
        prev.map((row) =>
          row.id === activeAssign.id
            ? { ...row, status: 'Returned', returnedAt: today }
            : row
        )
      );
    }

    setAssets((prev) =>
      prev.map((asset) =>
        asset.id === assetId
          ? {
              ...asset,
              assignedEmployee: null,
              status: 'Available',
              lastUpdated: now,
            }
          : asset
      )
    );
    appendActivityLog(
      'Asset Assignment',
      'Returned IT asset to Available stock',
      `${targetAsset.assetTag} unassigned`
    );
    showToast(`${targetAsset.assetTag} returned to Available status.`);
  };

  // Asset Assignment & Returns workflow handlers
  const handleIssueAsset = ({
    assignment,
    asset,
    employee,
  }: {
    assignment: AssignmentRecord;
    asset: AssetRecord;
    employee: EmployeeRecord;
  }) => {
    const now = formatLogTimestamp();
    setAssignments((prev) => [assignment, ...prev]);
    setAssets((prev) =>
      prev.map((item) =>
        item.id === asset.id
          ? {
              ...item,
              assignedEmployee: employee.fullName,
              department: employee.department,
              branch: employee.branch,
              status: 'Assigned',
              condition: assignment.conditionAtIssue,
              lastUpdated: now,
            }
          : item
      )
    );
    appendActivityLog(
      'Asset Assignment',
      `Issued equipment (${assignment.assignmentCode})`,
      `${asset.assetTag} -> ${employee.fullName} (${employee.branch})`
    );
    showToast(
      `Issued ${asset.assetTag} to ${employee.fullName} (${assignment.assignmentCode}).`
    );
  };

  const handleProcessReturn = (returnRecord: AssetReturnRecord) => {
    const now = formatLogTimestamp();
    setAssetReturns((prev) => [returnRecord, ...prev]);
    setAssignments((prev) =>
      prev.map((row) =>
        row.id === returnRecord.assignmentId
          ? { ...row, status: 'Returned', returnedAt: returnRecord.returnDate }
          : row
      )
    );
    setAssets((prev) =>
      prev.map((item) =>
        item.id === returnRecord.assetId ||
        item.assetTag === returnRecord.assetTag
          ? {
              ...item,
              assignedEmployee: null,
              status: returnRecord.restoredStatus,
              condition: returnRecord.returnCondition,
              lastUpdated: now,
            }
          : item
      )
    );
    appendActivityLog(
      'Asset Assignment',
      `Processed return (${returnRecord.returnCode} -> ${returnRecord.restoredStatus})`,
      `${returnRecord.assetTag} from ${returnRecord.employeeName}`
    );
    showToast(
      `Return ${returnRecord.returnCode} completed. ${returnRecord.assetTag} status set to ${returnRecord.restoredStatus}.`
    );
  };

  const handleLogAcknowledgmentPrint = (assignment: AssignmentRecord) => {
    appendActivityLog(
      'Asset Assignment',
      'Printed Asset Acknowledgment Form',
      `${assignment.assignmentCode} · ${assignment.assetTag} (${assignment.employeeName})`
    );
  };

  // Maintenance CRUD handlers + automatic asset status synchronization
  const handleAddMaintenance = (newRecord: MaintenanceRecord) => {
    setMaintenanceRecords((prev) => [newRecord, ...prev]);
    const now = formatLogTimestamp();
    setAssets((prev) =>
      prev.map((asset) =>
        asset.id === newRecord.assetId
          ? {
              ...asset,
              status: deriveAssetStatusFromRepair(
                newRecord.repairStatus,
                asset
              ),
              lastUpdated: now,
            }
          : asset
      )
    );
    appendActivityLog(
      'Maintenance',
      `Logged maintenance ticket (${newRecord.repairStatus})`,
      `${newRecord.ticketCode} · ${newRecord.assetTag}`
    );
    showToast(
      `Maintenance ticket ${newRecord.ticketCode} logged and asset status synced.`
    );
  };

  const handleUpdateMaintenance = (updatedRecord: MaintenanceRecord) => {
    setMaintenanceRecords((prev) =>
      prev.map((rec) => (rec.id === updatedRecord.id ? updatedRecord : rec))
    );
    const now = formatLogTimestamp();
    setAssets((prev) =>
      prev.map((asset) =>
        asset.id === updatedRecord.assetId
          ? {
              ...asset,
              status: deriveAssetStatusFromRepair(
                updatedRecord.repairStatus,
                asset
              ),
              lastUpdated: now,
            }
          : asset
      )
    );
    appendActivityLog(
      'Maintenance',
      `Updated repair status to ${updatedRecord.repairStatus}`,
      `${updatedRecord.ticketCode} · ${updatedRecord.assetTag}`
    );
    showToast(
      `Ticket ${updatedRecord.ticketCode} updated to ${updatedRecord.repairStatus}.`
    );
  };

  const handleDeleteMaintenance = (recordToDelete: MaintenanceRecord) => {
    setMaintenanceRecords((prev) =>
      prev.filter((rec) => rec.id !== recordToDelete.id)
    );
    appendActivityLog(
      'Maintenance',
      'Deleted maintenance ticket',
      `${recordToDelete.ticketCode} · ${recordToDelete.assetTag}`
    );
    showToast(`Maintenance ticket ${recordToDelete.ticketCode} removed.`);
  };

  // Software & License CRUD handlers
  const handleAddLicense = (newLicense: SoftwareLicenseRecord) => {
    setSoftwareLicenses((prev) => [newLicense, ...prev]);
    appendActivityLog(
      'Software & Licenses',
      'Registered software license',
      `${newLicense.softwareName} (${newLicense.numberOfLicenses} seats)`
    );
    showToast(`Software license for ${newLicense.softwareName} added.`);
  };

  const handleUpdateLicense = (updatedLicense: SoftwareLicenseRecord) => {
    setSoftwareLicenses((prev) =>
      prev.map((lic) => (lic.id === updatedLicense.id ? updatedLicense : lic))
    );
    appendActivityLog(
      'Software & Licenses',
      'Updated software license',
      `${updatedLicense.softwareName} (${updatedLicense.status})`
    );
    showToast(`Software license for ${updatedLicense.softwareName} updated.`);
  };

  const handleDeleteLicense = (licenseToDelete: SoftwareLicenseRecord) => {
    setSoftwareLicenses((prev) =>
      prev.filter((lic) => lic.id !== licenseToDelete.id)
    );
    appendActivityLog(
      'Software & Licenses',
      'Removed software license',
      `${licenseToDelete.softwareName} (${licenseToDelete.softwareVersion})`
    );
    showToast(`Software license for ${licenseToDelete.softwareName} removed.`);
  };

  // IT Supplies & Stock Movement handlers
  const handleAddSupply = (newItem: SupplyItemRecord) => {
    setSupplies((prev) => [newItem, ...prev]);
    if (newItem.currentStock > 0) {
      const initialTx: StockTransactionRecord = {
        id: Date.now(),
        supplyId: newItem.id,
        itemCode: newItem.itemCode,
        itemName: newItem.itemName,
        transactionType: 'IN',
        quantity: newItem.currentStock,
        unit: newItem.unit,
        department: 'IT Stockroom',
        branch: newItem.branch,
        performedBy: userProfile.fullName,
        remarks: 'Initial stock registration',
        transactionDate: formatLogTimestamp(),
      };
      setStockTransactions((prev) => [initialTx, ...prev]);
    }
    appendActivityLog(
      'Supplies & Stock',
      'Registered consumable supply item',
      `${newItem.itemCode} · ${newItem.itemName} (${newItem.currentStock} ${newItem.unit})`
    );
    showToast(`Supply item ${newItem.itemCode} added to stockroom.`);
  };

  const handleUpdateSupply = (updatedItem: SupplyItemRecord) => {
    setSupplies((prev) =>
      prev.map((item) => (item.id === updatedItem.id ? updatedItem : item))
    );
    appendActivityLog(
      'Supplies & Stock',
      'Updated supply threshold / item details',
      `${updatedItem.itemCode} (Stock: ${updatedItem.currentStock}, Min: ${updatedItem.minStockLevel})`
    );
    showToast(`Supply item ${updatedItem.itemCode} updated.`);
  };

  const handleDeleteSupply = (itemToDelete: SupplyItemRecord) => {
    setSupplies((prev) => prev.filter((item) => item.id !== itemToDelete.id));
    appendActivityLog(
      'Supplies & Stock',
      'Removed supply item',
      `${itemToDelete.itemCode} · ${itemToDelete.itemName}`
    );
    showToast(`Supply item ${itemToDelete.itemCode} removed.`);
  };

  const handleRecordStockMovement = (payload: {
    supplyId: number;
    transactionType: 'IN' | 'OUT';
    quantity: number;
    department: string;
    branch: string;
    remarks: string;
  }) => {
    const targetItem = supplies.find((s) => s.id === payload.supplyId);
    if (!targetItem) return;

    if (
      payload.transactionType === 'OUT' &&
      payload.quantity > targetItem.currentStock
    ) {
      showToast(
        `Insufficient stock for ${targetItem.itemCode} (${targetItem.currentStock} ${targetItem.unit} available).`
      );
      return;
    }

    const now = formatLogTimestamp();
    const today = now.slice(0, 10);
    const updatedStock =
      payload.transactionType === 'IN'
        ? targetItem.currentStock + payload.quantity
        : targetItem.currentStock - payload.quantity;

    setSupplies((prev) =>
      prev.map((item) =>
        item.id === targetItem.id
          ? {
              ...item,
              currentStock: updatedStock,
              lastRestockedDate:
                payload.transactionType === 'IN'
                  ? today
                  : item.lastRestockedDate,
              lastUpdated: now,
            }
          : item
      )
    );

    const newTx: StockTransactionRecord = {
      id: Date.now(),
      supplyId: targetItem.id,
      itemCode: targetItem.itemCode,
      itemName: targetItem.itemName,
      transactionType: payload.transactionType,
      quantity: payload.quantity,
      unit: targetItem.unit,
      department: payload.department,
      branch: payload.branch,
      performedBy: userProfile.fullName,
      remarks: payload.remarks,
      transactionDate: now,
    };

    setStockTransactions((prev) => [newTx, ...prev]);

    const movementLabel =
      payload.transactionType === 'IN' ? 'Stock In' : 'Stock Out';
    appendActivityLog(
      'Supplies & Stock',
      `${movementLabel}: ${payload.quantity}x ${targetItem.itemName}`,
      `${payload.department} · ${payload.branch}`
    );

    const lowStockNote =
      updatedStock <= targetItem.minStockLevel
        ? ` Alert: Stock is now ${updatedStock} ${targetItem.unit} (Min: ${targetItem.minStockLevel}).`
        : '';
    showToast(
      `${movementLabel} recorded for ${targetItem.itemCode} (${updatedStock} ${targetItem.unit} remaining).${lowStockNote}`
    );
  };

  const handleReportExportLogged = (
    format: 'CSV' | 'Excel' | 'PDF/Print',
    reportLabel: string
  ) => {
    appendActivityLog('Reports', `Exported ${format} report`, reportLabel);
    showToast(`${reportLabel} (${format}) ready.`);
  };

  // User Management & Security handlers
  const handleAddSystemUser = (newUser: SystemUserRecord) => {
    setSystemUsers((prev) => [newUser, ...prev]);
    appendActivityLog(
      'Users & Security',
      `Created user account (${newUser.role})`,
      `@${newUser.username} · ${newUser.fullName}`
    );
    showToast(`User @${newUser.username} created with bcrypt password hash.`);
  };

  const handleUpdateSystemUser = (
    updatedUser: SystemUserRecord,
    passwordChanged: boolean
  ) => {
    setSystemUsers((prev) =>
      prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
    );
    appendActivityLog(
      'Users & Security',
      passwordChanged
        ? 'Updated user profile & rotated password hash'
        : 'Updated user profile & role assignment',
      `@${updatedUser.username} (${updatedUser.role} · ${updatedUser.status})`
    );
    showToast(`User @${updatedUser.username} updated.`);
  };

  const handleToggleSystemUserStatus = (targetUser: SystemUserRecord) => {
    const nextStatus = targetUser.status === 'Active' ? 'Locked' : 'Active';
    const now = formatLogTimestamp();
    setSystemUsers((prev) =>
      prev.map((u) =>
        u.id === targetUser.id
          ? { ...u, status: nextStatus, lastUpdated: now }
          : u
      )
    );
    appendActivityLog(
      'Users & Security',
      nextStatus === 'Locked' ? 'Locked user account' : 'Unlocked user account',
      `@${targetUser.username} (${targetUser.fullName})`
    );
    showToast(`Account @${targetUser.username} set to ${nextStatus}.`);
  };

  const handleDeleteSystemUser = (userToDelete: SystemUserRecord) => {
    setSystemUsers((prev) => prev.filter((u) => u.id !== userToDelete.id));
    appendActivityLog(
      'Users & Security',
      'Deleted user account',
      `@${userToDelete.username} (${userToDelete.fullName})`
    );
    showToast(`User account @${userToDelete.username} removed.`);
  };

  const handleToggleRolePermission = (
    role: UserRole,
    module: PermissionModule,
    action: PermissionAction
  ) => {
    if (role === 'Super Admin') return;
    const currentValue = rolePermissions[role][module][action];
    const nextValue = !currentValue;
    setRolePermissions((prev) => ({
      ...prev,
      [role]: {
        ...prev[role],
        [module]: {
          ...prev[role][module],
          [action]: nextValue,
        },
      },
    }));
    appendActivityLog(
      'Users & Security',
      `Updated RBAC permission (${nextValue ? 'Allow' : 'Deny'})`,
      `${role} · ${module}.${action}`
    );
    showToast(`${role} permission ${module}.${action} set to ${nextValue ? 'Allow' : 'Deny'}.`);
  };

  const handleRotateCsrfToken = (newToken: string) => {
    appendActivityLog(
      'Users & Security',
      'Rotated session CSRF token',
      `Token prefix ${newToken.slice(0, 12)}...`
    );
    showToast('Session CSRF verification token rotated.');
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('All system notifications marked as read.');
  };

  const handleToggleNotificationRead = (id: number) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n))
    );
  };

  const handleSelectNotification = (n: SystemNotification) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === n.id ? { ...item, read: true } : item))
    );
    setActiveNav('notifications');
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      <div className="min-h-screen flex bg-[#F4F6F9] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
        <Sidebar
          activeNav={activeNav}
          onSelectNav={setActiveNav}
          unreadNotifications={unreadCount}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <TopBar
            activeNav={activeNav}
            searchQuery={searchQuery}
            onSearchChange={(q) => {
              setSearchQuery(q);
              if (
                activeNav !== 'dashboard' &&
                activeNav !== 'assets' &&
                activeNav !== 'employees' &&
                activeNav !== 'assignments' &&
                activeNav !== 'maintenance' &&
                activeNav !== 'software' &&
                activeNav !== 'supplies' &&
                activeNav !== 'users' &&
                q.trim() !== ''
              ) {
                setActiveNav('assets');
              }
            }}
            notifications={notifications}
            onMarkAllRead={handleMarkAllRead}
            onSelectNotification={handleSelectNotification}
            user={userProfile}
            onOpenAccountSettings={() => setSettingsOpen(true)}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onTriggerLogoutNotice={() =>
              showToast(
                'Session logout flow will be activated in Authentication & RBAC setup.'
              )
            }
          />

          <main className="flex-1 min-w-0 w-full px-4 sm:px-6 lg:px-8 py-6 overflow-x-hidden">
            {activeNav === 'dashboard' ? (
              <DashboardView
                assets={assets}
                assignments={assignments}
                activityLogs={activityLogs}
                globalSearchQuery={searchQuery}
                onGlobalSearchChange={setSearchQuery}
                onNavigateModule={(id) => setActiveNav(id)}
              />
            ) : activeNav === 'assets' ? (
              <AssetsView
                assets={assets}
                employees={employees}
                globalSearchQuery={searchQuery}
                onGlobalSearchChange={setSearchQuery}
                onAddAsset={handleAddAsset}
                onUpdateAsset={handleUpdateAsset}
                onDeleteAsset={handleDeleteAsset}
              />
            ) : activeNav === 'employees' ? (
              <EmployeeManagementView
                employees={employees}
                assets={assets}
                globalSearchQuery={searchQuery}
                onGlobalSearchChange={setSearchQuery}
                onAddEmployee={handleAddEmployee}
                onUpdateEmployee={handleUpdateEmployee}
                onDeleteEmployee={handleDeleteEmployee}
                onAssignAssetToEmployee={handleAssignAssetToEmployee}
                onUnassignAssetFromEmployee={handleUnassignAssetFromEmployee}
              />
            ) : activeNav === 'assignments' ? (
              <AssignmentsView
                assignments={assignments}
                returns={assetReturns}
                assets={assets}
                employees={employees}
                currentUser={userProfile}
                globalSearchQuery={searchQuery}
                onGlobalSearchChange={setSearchQuery}
                onIssueAsset={handleIssueAsset}
                onProcessReturn={handleProcessReturn}
                onLogAcknowledgmentPrint={handleLogAcknowledgmentPrint}
                onBackToDashboard={() => setActiveNav('dashboard')}
              />
            ) : activeNav === 'maintenance' ? (
              <MaintenanceView
                maintenanceRecords={maintenanceRecords}
                assets={assets}
                globalSearchQuery={searchQuery}
                onGlobalSearchChange={setSearchQuery}
                onAddMaintenance={handleAddMaintenance}
                onUpdateMaintenance={handleUpdateMaintenance}
                onDeleteMaintenance={handleDeleteMaintenance}
              />
            ) : activeNav === 'software' ? (
              <SoftwareLicenseView
                licenses={softwareLicenses}
                assets={assets}
                employees={employees}
                currentUser={userProfile}
                globalSearchQuery={searchQuery}
                onGlobalSearchChange={setSearchQuery}
                onAddLicense={handleAddLicense}
                onUpdateLicense={handleUpdateLicense}
                onDeleteLicense={handleDeleteLicense}
              />
            ) : activeNav === 'supplies' ? (
              <InventorySuppliesView
                supplies={supplies}
                transactions={stockTransactions}
                globalSearchQuery={searchQuery}
                onGlobalSearchChange={setSearchQuery}
                onAddSupply={handleAddSupply}
                onUpdateSupply={handleUpdateSupply}
                onDeleteSupply={handleDeleteSupply}
                onRecordStockMovement={handleRecordStockMovement}
              />
            ) : activeNav === 'reports' ? (
              <ReportsView
                assets={assets}
                employees={employees}
                maintenanceRecords={maintenanceRecords}
                softwareLicenses={softwareLicenses}
                currentUser={userProfile}
                onExportLogged={handleReportExportLogged}
              />
            ) : activeNav === 'users' ? (
              <UsersSecurityView
                users={systemUsers}
                rolePermissions={rolePermissions}
                activityLogs={activityLogs}
                currentUser={userProfile}
                globalSearchQuery={searchQuery}
                onGlobalSearchChange={setSearchQuery}
                onAddUser={handleAddSystemUser}
                onUpdateUser={handleUpdateSystemUser}
                onToggleUserStatus={handleToggleSystemUserStatus}
                onDeleteUser={handleDeleteSystemUser}
                onTogglePermission={handleToggleRolePermission}
                onRotateCsrfToken={handleRotateCsrfToken}
                onBackToDashboard={() => setActiveNav('dashboard')}
              />
            ) : (
              <ModuleBlueprintView
                moduleId={activeNav}
                notifications={notifications}
                onToggleNotificationRead={handleToggleNotificationRead}
                onMarkAllRead={handleMarkAllRead}
                onBackToDashboard={() => setActiveNav('dashboard')}
              />
            )}
          </main>
        </div>

        {settingsOpen && (
          <AccountSettingsModal
            user={userProfile}
            onClose={() => setSettingsOpen(false)}
            onSave={(updated) => {
              setUserProfile(updated);
              showToast('Profile settings updated.');
            }}
          />
        )}

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 bg-[#0B192C] dark:bg-slate-800 text-white text-xs font-medium px-4 py-3 rounded-md shadow-lg border border-[#1E3A5F] dark:border-slate-700"
          >
            {toastMessage}
          </div>
        )}
      </div>
    </ThemeContext.Provider>
  );
}
