import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  KeyRound,
  Layers,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  USER_ACCOUNT_STATUSES,
  USER_ROLES,
} from '../data/dashboardSampleData';
import {
  ActivityLogRecord,
  PermissionAction,
  PermissionModule,
  RolePermissionMatrix,
  SystemUserRecord,
  UserAccountStatus,
  UserProfile,
  UserRole,
} from '../types/inventory';
import { UserFormModal } from './UserFormModal';

interface UsersSecurityViewProps {
  users: SystemUserRecord[];
  rolePermissions: RolePermissionMatrix;
  activityLogs: ActivityLogRecord[];
  currentUser: UserProfile;
  globalSearchQuery: string;
  onGlobalSearchChange: (q: string) => void;
  onAddUser: (user: SystemUserRecord) => void;
  onUpdateUser: (user: SystemUserRecord, passwordChanged: boolean) => void;
  onToggleUserStatus: (user: SystemUserRecord) => void;
  onDeleteUser: (user: SystemUserRecord) => void;
  onTogglePermission: (
    role: UserRole,
    module: PermissionModule,
    action: PermissionAction
  ) => void;
  onRotateCsrfToken: (token: string) => void;
  onBackToDashboard: () => void;
}

type SecurityTab = 'users' | 'rbac' | 'session' | 'audit';
type SortKey = 'username' | 'fullName' | 'role' | 'branch' | 'status' | 'lastLoginAt';

interface MysqlTableDetail {
  name: 'users' | 'roles' | 'activity_logs';
  description: string;
  columns: { name: string; type: string; note: string }[];
}

const MYSQL_TABLES: MysqlTableDetail[] = [
  {
    name: 'users',
    description: 'Stores user credentials (bcrypt), role FK, department, branch, and lock status.',
    columns: [
      { name: 'id', type: 'INT UNSIGNED PK', note: 'AUTO_INCREMENT' },
      { name: 'role_id', type: 'TINYINT UNSIGNED FK', note: '-> roles(id)' },
      { name: 'username', type: 'VARCHAR(50) UNIQUE', note: 'Login identifier' },
      { name: 'email', type: 'VARCHAR(120) UNIQUE', note: 'Company email' },
      { name: 'password_hash', type: 'VARCHAR(255)', note: 'PHP password_hash()' },
      { name: 'department', type: 'VARCHAR(60)', note: 'IT, Accounting, etc.' },
      { name: 'branch', type: 'VARCHAR(80)', note: 'Admin, Main Branch, etc.' },
      { name: 'status', type: "ENUM('Active','Locked','Inactive')", note: 'Account access state' },
    ],
  },
  {
    name: 'roles',
    description: 'Defines RBAC roles linked to granular module/action permissions.',
    columns: [
      { name: 'id', type: 'TINYINT UNSIGNED PK', note: 'AUTO_INCREMENT' },
      { name: 'role_name', type: 'VARCHAR(50) UNIQUE', note: 'Super Admin, IT Admin, IT Staff, Viewer' },
      { name: 'description', type: 'VARCHAR(255)', note: 'Scope summary' },
      { name: 'created_at', type: 'TIMESTAMP', note: 'Record creation' },
    ],
  },
  {
    name: 'activity_logs',
    description: 'Immutable audit trail recording user actions, module targets, timestamps, and IPv4/IPv6.',
    columns: [
      { name: 'id', type: 'BIGINT UNSIGNED PK', note: 'AUTO_INCREMENT' },
      { name: 'user_id', type: 'INT UNSIGNED FK', note: '-> users(id) ON DELETE SET NULL' },
      { name: 'module', type: 'VARCHAR(60)', note: 'IT Assets, Users, etc.' },
      { name: 'action', type: 'VARCHAR(160)', note: 'Performed operation' },
      { name: 'target_label', type: 'VARCHAR(190)', note: 'Affected record tag/name' },
      { name: 'ip_address', type: 'VARCHAR(45)', note: 'Client IP address' },
      { name: 'created_at', type: 'DATETIME', note: 'Indexed UTC timestamp' },
    ],
  },
];

function generateCsrfToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function UsersSecurityView({
  users,
  rolePermissions,
  activityLogs,
  currentUser,
  globalSearchQuery,
  onGlobalSearchChange,
  onAddUser,
  onUpdateUser,
  onToggleUserStatus,
  onDeleteUser,
  onTogglePermission,
  onRotateCsrfToken,
  onBackToDashboard,
}: UsersSecurityViewProps) {
  const [activeTab, setActiveTab] = useState<SecurityTab>('users');
  const [selectedTable, setSelectedTable] = useState<
    'users' | 'roles' | 'activity_logs' | null
  >('users');
  const [selectedRbacRole, setSelectedRbacRole] =
    useState<UserRole>('IT Administrator');

  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [departmentFilter, setDepartmentFilter] = useState<string>('All');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [logModuleFilter, setLogModuleFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey>('username');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 8;

  const [csrfToken, setCsrfToken] = useState<string>(() => generateCsrfToken());
  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    user: SystemUserRecord | null;
  }>({ open: false, mode: 'create', user: null });
  const [deletingUser, setDeletingUser] = useState<SystemUserRecord | null>(null);

  const summaryStats = useMemo(() => {
    const totalUsers = users.length;
    const activeUsers = users.filter((u) => u.status === 'Active').length;
    const privilegedAdmins = users.filter(
      (u) => u.role === 'Super Admin' || u.role === 'IT Administrator'
    ).length;
    const lockedOrInactive = users.filter((u) => u.status !== 'Active').length;
    return { totalUsers, activeUsers, privilegedAdmins, lockedOrInactive };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return users
      .filter((u) => {
        if (roleFilter !== 'All' && u.role !== roleFilter) return false;
        if (departmentFilter !== 'All' && u.department !== departmentFilter) {
          return false;
        }
        if (branchFilter !== 'All' && u.branch !== branchFilter) return false;
        if (statusFilter !== 'All' && u.status !== statusFilter) return false;
        if (q) {
          const haystack = [
            u.username,
            u.fullName,
            u.email,
            u.role,
            u.department,
            u.branch,
            u.status,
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
        const cmp = String(valA).localeCompare(String(valB));
        return sortDirection === 'asc' ? cmp : -cmp;
      });
  }, [
    users,
    roleFilter,
    departmentFilter,
    branchFilter,
    statusFilter,
    globalSearchQuery,
    sortKey,
    sortDirection,
  ]);

  const logModules = useMemo(
    () => Array.from(new Set(activityLogs.map((l) => l.module))),
    [activityLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return activityLogs.filter((log) => {
      if (logModuleFilter !== 'All' && log.module !== logModuleFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          log.actorName,
          log.actorRole,
          log.module,
          log.action,
          log.target,
          log.ipAddress,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [activityLogs, logModuleFilter, globalSearchQuery]);

  const activeTotalCount =
    activeTab === 'audit' ? filteredLogs.length : filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(activeTotalCount / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedUsers = filteredUsers.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );
  const paginatedLogs = filteredLogs.slice(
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
    setRoleFilter('All');
    setDepartmentFilter('All');
    setBranchFilter('All');
    setStatusFilter('All');
    setLogModuleFilter('All');
    onGlobalSearchChange('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    roleFilter !== 'All' ||
    departmentFilter !== 'All' ||
    branchFilter !== 'All' ||
    statusFilter !== 'All' ||
    logModuleFilter !== 'All' ||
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

  const statusTextClass = (status: UserAccountStatus) => {
    switch (status) {
      case 'Active':
        return 'text-emerald-700 dark:text-emerald-400 font-medium';
      case 'Locked':
        return 'text-rose-700 dark:text-rose-400 font-semibold';
      case 'Inactive':
        return 'text-slate-500 dark:text-slate-400 font-medium';
    }
  };

  const roleBadgeClass = (role: UserRole) => {
    switch (role) {
      case 'Super Admin':
        return 'bg-[#16325B]/10 text-[#16325B] border-[#16325B]/20 dark:bg-blue-950/60 dark:text-sky-300 dark:border-blue-800';
      case 'IT Administrator':
        return 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800';
      case 'IT Staff':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
      case 'Viewer':
        return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    }
  };

  const activeTableDetail = MYSQL_TABLES.find((t) => t.name === selectedTable);

  return (
    <div className="space-y-6">
      {/* Module Title & Top-Right Back to Dashboard + Add User */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-[#16325B] dark:text-sky-400">
            Phase 2 · Planned Module Specification
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5 tracking-tight">
            User Management &amp; Security
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() =>
              setFormModalState({ open: true, mode: 'create', user: null })
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add User</span>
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

      {/* Phase 2 Specification Cards (Planned Functional Scope + Involved MySQL Tables) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="min-w-0 lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Layers className="h-4 w-4 text-[#16325B] dark:text-sky-400" />
            <span>Planned Functional Scope</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/80 mt-2 leading-relaxed">
            Centralized identity governance, role-based authorization, hardened PHP session security, and tamper-evident audit logging across all branches and departments.
          </p>
          <ul className="mt-4 space-y-2.5">
            {[
              'Role-Based Access Control (RBAC) across Super Admin, IT Administrator, IT Staff, and Viewer roles with bcrypt hashing and audit logging.',
              'Secure PHP session authentication with password_hash() and CSRF token verification.',
              'Granular permission enforcement per module and action.',
              'Comprehensive audit trail logging user actions, timestamps, and IP addresses.',
            ].map((cap) => (
              <li
                key={cap}
                className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>{cap}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Database className="h-4 w-4 text-[#16325B] dark:text-sky-400" />
              <span>Involved MySQL Tables</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-sky-200/75 mt-1">
              Normalized InnoDB tables linked via foreign key constraints.
            </p>
            <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
              {MYSQL_TABLES.map((tbl) => {
                const isSelected = selectedTable === tbl.name;
                return (
                  <li key={tbl.name}>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTable((prev) =>
                          prev === tbl.name ? null : tbl.name
                        )
                      }
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 font-mono text-xs text-left transition-colors ${
                        isSelected
                          ? 'bg-sky-50 dark:bg-blue-950/60 text-[#16325B] dark:text-sky-300 font-semibold'
                          : 'bg-[#F8FAFC] dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{tbl.name}</span>
                      <span className="text-[10px] font-sans font-medium text-slate-500 dark:text-slate-400">
                        {tbl.columns.length} cols
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {activeTableDetail && (
              <div className="mt-3 p-3 rounded-md bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-[11px] text-slate-600 dark:text-sky-200/80">
                  {activeTableDetail.description}
                </div>
                <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                  {activeTableDetail.columns.map((col) => (
                    <div
                      key={col.name}
                      className="flex items-center justify-between gap-2 text-[10px] font-mono"
                    >
                      <span className="text-slate-900 dark:text-slate-200 font-medium">
                        {col.name}
                      </span>
                      <span className="text-slate-500 dark:text-sky-300/70 truncate">
                        {col.type}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-4 leading-relaxed">
            This module will be implemented step-by-step after Phase 1 architecture and UI approval.
          </p>
        </section>
      </div>

      {/* 4 Security & Account Summary Metrics */}
      <section
        aria-label="User & Security Summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Total System Accounts
          </div>
          <div className="font-mono text-2xl font-semibold text-[#0B192C] dark:text-white tabular-nums mt-1.5">
            {summaryStats.totalUsers}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-sky-200/70 mt-1">
            Linked across {USER_ROLES.length} RBAC roles
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Active Accounts
          </div>
          <div className="font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1.5">
            {summaryStats.activeUsers}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-sky-200/70 mt-1">
            Verified bcrypt credentials
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Privileged Administrators
          </div>
          <div className="font-mono text-2xl font-semibold text-[#16325B] dark:text-sky-400 tabular-nums mt-1.5">
            {summaryStats.privilegedAdmins}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-sky-200/70 mt-1">
            Super Admin &amp; IT Administrator
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Locked / Inactive
          </div>
          <div className="font-mono text-2xl font-semibold text-rose-700 dark:text-rose-400 tabular-nums mt-1.5">
            {summaryStats.lockedOrInactive}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-sky-200/70 mt-1">
            Blocked from session sign-in
          </div>
        </div>
      </section>

      {/* Main Security Operations Card */}
      <section className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        {/* Segmented Workspace Tabs */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F6F9] dark:bg-slate-800 rounded-md w-fit max-w-full overflow-x-auto">
              {[
                { id: 'users' as const, label: `Users (${users.length})` },
                { id: 'rbac' as const, label: 'RBAC Permissions' },
                { id: 'session' as const, label: 'Session & CSRF Controls' },
                {
                  id: 'audit' as const,
                  label: `Audit Logs (${activityLogs.length})`,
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
              Active session: {currentUser.fullName} ({currentUser.role})
            </div>
          </div>

          {(activeTab === 'users' || activeTab === 'audit') && (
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
                  placeholder={
                    activeTab === 'users'
                      ? 'Search username, name, email, branch...'
                      : 'Search actor, action, target, IP...'
                  }
                  aria-label="Search security records"
                  className="w-full h-8 pl-8 pr-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
                />
              </div>

              {activeTab === 'users' ? (
                <>
                  <select
                    value={roleFilter}
                    onChange={(e) => {
                      setRoleFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    aria-label="Filter by Role"
                    className="h-8 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
                  >
                    <option value="All">All Roles</option>
                    {USER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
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
                    {USER_ACCOUNT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <select
                  value={logModuleFilter}
                  onChange={(e) => {
                    setLogModuleFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filter audit logs by module"
                  className="h-8 px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
                >
                  <option value="All">All Modules</option>
                  {logModules.map((mod) => (
                    <option key={mod} value={mod}>
                      {mod}
                    </option>
                  ))}
                </select>
              )}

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
          )}
        </div>

        {/* Tab 1: User Accounts Table */}
        {activeTab === 'users' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('username')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Username</span>
                        {renderSortIcon('username')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('fullName')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>User &amp; Email</span>
                        {renderSortIcon('fullName')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort('role')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>RBAC Role</span>
                        {renderSortIcon('role')}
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
                        onClick={() => handleSort('lastLoginAt')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Last Login</span>
                        {renderSortIcon('lastLoginAt')}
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
                  {paginatedUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 px-4 text-center text-slate-500 dark:text-slate-400"
                      >
                        No user accounts match your active filters.{' '}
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
                    paginatedUsers.map((usr) => {
                      const isSelf =
                        usr.email.toLowerCase() ===
                        currentUser.email.toLowerCase();
                      return (
                        <tr
                          key={usr.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono font-semibold text-[#16325B] dark:text-sky-400 whitespace-nowrap">
                            @{usr.username}
                          </td>
                          <td className="py-3 px-4 min-w-[200px]">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {usr.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {usr.email}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${roleBadgeClass(
                                usr.role
                              )}`}
                            >
                              {usr.role}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            <span>{usr.department}</span>
                            <span
                              className="text-slate-400 dark:text-slate-600 mx-1.5"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {usr.branch}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                            {usr.lastLoginAt ?? 'Never logged in'}
                          </td>
                          <td
                            className={`py-3 px-4 whitespace-nowrap ${statusTextClass(
                              usr.status
                            )}`}
                          >
                            {usr.status}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => onToggleUserStatus(usr)}
                                title={
                                  isSelf
                                    ? 'Cannot lock active session user'
                                    : usr.status === 'Active'
                                    ? 'Lock Account'
                                    : 'Unlock / Activate Account'
                                }
                                aria-label={
                                  usr.status === 'Active'
                                    ? `Lock ${usr.username}`
                                    : `Unlock ${usr.username}`
                                }
                                className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                              >
                                {usr.status === 'Active' ? (
                                  <Lock className="h-3.5 w-3.5" />
                                ) : (
                                  <Unlock className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setFormModalState({
                                    open: true,
                                    mode: 'edit',
                                    user: usr,
                                  })
                                }
                                title="Edit User & Rotate Password"
                                aria-label={`Edit ${usr.username}`}
                                className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-[#16325B] dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => setDeletingUser(usr)}
                                title={
                                  isSelf
                                    ? 'Cannot delete active session user'
                                    : 'Delete User'
                                }
                                aria-label={`Delete ${usr.username}`}
                                className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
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
          </>
        )}

        {/* Tab 2: RBAC Matrix */}
        {activeTab === 'rbac' && (
          <div className="p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Role-Based Access Control Matrix
                </h3>
                <p className="text-xs text-slate-500 dark:text-sky-200/75 mt-0.5">
                  Configure granular permissions per module and action. Super Admin retains full access to prevent lockout.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {USER_ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedRbacRole(r)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                      selectedRbacRole === r
                        ? 'bg-[#16325B] dark:bg-blue-600 text-white border-[#16325B] dark:border-blue-500'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-4">Module</th>
                    {PERMISSION_ACTIONS.map((act) => (
                      <th key={act.id} className="py-2.5 px-4 text-center">
                        {act.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {PERMISSION_MODULES.map((mod) => {
                    const perms = rolePermissions[selectedRbacRole][mod.id];
                    const lockedSuperAdmin = selectedRbacRole === 'Super Admin';
                    return (
                      <tr
                        key={mod.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                          {mod.label}
                        </td>
                        {PERMISSION_ACTIONS.map((act) => {
                          const enabled = perms[act.id];
                          return (
                            <td key={act.id} className="py-3 px-4 text-center">
                              <button
                                type="button"
                                disabled={lockedSuperAdmin}
                                onClick={() =>
                                  onTogglePermission(
                                    selectedRbacRole,
                                    mod.id,
                                    act.id
                                  )
                                }
                                aria-label={`${selectedRbacRole} ${mod.label} ${act.label}`}
                                aria-pressed={enabled}
                                className={`inline-flex items-center justify-center h-6 w-12 rounded text-[11px] font-semibold border transition-colors ${
                                  enabled
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700'
                                    : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                                } ${
                                  lockedSuperAdmin
                                    ? 'opacity-70 cursor-not-allowed'
                                    : 'hover:border-[#16325B] dark:hover:border-sky-400'
                                }`}
                              >
                                {enabled ? 'Allow' : 'Deny'}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Session & CSRF Security Controls */}
        {activeTab === 'session' && (
          <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                  <ShieldCheck className="h-4 w-4 text-[#16325B] dark:text-sky-400" />
                  <span>Active CSRF Verification Token</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = generateCsrfToken();
                    setCsrfToken(next);
                    onRotateCsrfToken(next);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Rotate Token</span>
                </button>
              </div>
              <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-800 dark:text-sky-300 break-all">
                {csrfToken}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-sky-200/75 leading-relaxed">
                Submitted via <code className="font-mono">X-CSRF-Token</code> header on all POST, PUT, and DELETE PHP requests and verified server-side with <code className="font-mono">hash_equals()</code>.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <KeyRound className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>PHP &amp; MySQL Security Controls</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {[
                  'Password hashing with password_hash(..., PASSWORD_BCRYPT) & password_verify()',
                  'PDO prepared statements with ATTR_EMULATE_PREPARES = false (SQLi protection)',
                  'Hardened PHP session cookies (HttpOnly, SameSite=Strict, session_regenerate_id(true))',
                  'Automatic audit logging to activity_logs with actor ID, timestamp, and client IP',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Tab 4: Audit Trail Table (activity_logs) */}
        {activeTab === 'audit' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-2.5 px-4 whitespace-nowrap">Timestamp</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Actor</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Role</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Module</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Action</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Target</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {paginatedLogs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-12 px-4 text-center text-slate-500 dark:text-slate-400"
                    >
                      No audit log entries match your active filters.
                    </td>
                  </tr>
                ) : (
                  paginatedLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {log.timestamp}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {log.actorName}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {log.actorRole}
                      </td>
                      <td className="py-3 px-4 text-[#16325B] dark:text-sky-400 font-medium whitespace-nowrap">
                        {log.module}
                      </td>
                      <td className="py-3 px-4 text-slate-900 dark:text-slate-100">
                        {log.action}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {log.target}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {log.ipAddress}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination for Users / Audit Logs */}
        {(activeTab === 'users' || activeTab === 'audit') && (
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
              {activeTab === 'audit' ? 'log entries' : 'accounts'}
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
        )}
      </section>

      {/* Add / Edit User Modal */}
      {formModalState.open && (
        <UserFormModal
          mode={formModalState.mode}
          initialUser={formModalState.user}
          existingUsers={users}
          onClose={() =>
            setFormModalState({ open: false, mode: 'create', user: null })
          }
          onSave={(savedUser, passwordChanged) => {
            if (formModalState.mode === 'create') {
              onAddUser(savedUser);
            } else {
              onUpdateUser(savedUser, passwordChanged);
            }
            setFormModalState({ open: false, mode: 'create', user: null });
          }}
        />
      )}

      {/* Delete User Confirmation Modal */}
      {deletingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-title"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3
                id="delete-user-title"
                className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Confirm User Account Removal
              </h3>
            </div>
            <div className="p-5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to remove account{' '}
              <span className="font-mono font-semibold text-[#16325B] dark:text-sky-400">
                @{deletingUser.username}
              </span>{' '}
              ({deletingUser.fullName})? Existing entries in{' '}
              <code className="font-mono">activity_logs</code> will be preserved.
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteUser(deletingUser);
                  setDeletingUser(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md"
              >
                Delete User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
