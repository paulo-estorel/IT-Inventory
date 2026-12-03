import { useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import {
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
  USER_ACCOUNT_STATUSES,
  USER_ROLES,
  normalizeBranchName,
  normalizeDepartmentName,
} from '../data/dashboardSampleData';
import {
  SystemUserRecord,
  UserAccountStatus,
  UserRole,
} from '../types/inventory';

interface UserFormModalProps {
  mode: 'create' | 'edit';
  initialUser?: SystemUserRecord | null;
  existingUsers: SystemUserRecord[];
  onClose: () => void;
  onSave: (
    user: SystemUserRecord,
    passwordChanged: boolean
  ) => void;
}

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function UserFormModal({
  mode,
  initialUser,
  existingUsers,
  onClose,
  onSave,
}: UserFormModalProps) {
  const nextId =
    existingUsers.length > 0
      ? Math.max(...existingUsers.map((u) => u.id)) + 1
      : 1;

  const [username, setUsername] = useState(initialUser?.username ?? '');
  const [fullName, setFullName] = useState(initialUser?.fullName ?? '');
  const [email, setEmail] = useState(initialUser?.email ?? '');
  const [role, setRole] = useState<UserRole>(initialUser?.role ?? 'IT Staff');
  const [department, setDepartment] = useState(
    initialUser?.department
      ? normalizeDepartmentName(initialUser.department)
      : COMPANY_DEPARTMENTS[0]
  );
  const [branch, setBranch] = useState(
    initialUser?.branch
      ? normalizeBranchName(initialUser.branch)
      : COMPANY_BRANCHES[0]
  );
  const [status, setStatus] = useState<UserAccountStatus>(
    initialUser?.status ?? 'Active'
  );
  const [mfaEnabled, setMfaEnabled] = useState<boolean>(
    initialUser?.mfaEnabled ?? true
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedUsername = username.trim().toLowerCase();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedUsername || !trimmedName || !trimmedEmail) {
      setErrorMsg('Username, Full Name, and Company Email are required.');
      return;
    }

    if (!/^[a-z0-9._-]{3,32}$/.test(trimmedUsername)) {
      setErrorMsg(
        'Username must be 3–32 characters using lowercase letters, numbers, dots, underscores, or hyphens.'
      );
      return;
    }

    const duplicateUsername = existingUsers.find(
      (u) =>
        u.username.toLowerCase() === trimmedUsername &&
        (mode === 'create' || u.id !== initialUser?.id)
    );
    if (duplicateUsername) {
      setErrorMsg(
        `Username "${trimmedUsername}" is already assigned to ${duplicateUsername.fullName}.`
      );
      return;
    }

    const duplicateEmail = existingUsers.find(
      (u) =>
        u.email.toLowerCase() === trimmedEmail &&
        (mode === 'create' || u.id !== initialUser?.id)
    );
    if (duplicateEmail) {
      setErrorMsg(
        `Email "${trimmedEmail}" is already registered to ${duplicateEmail.fullName}.`
      );
      return;
    }

    const settingPassword = mode === 'create' || password.length > 0;
    if (settingPassword) {
      if (password.length < 10) {
        setErrorMsg(
          'Password must be at least 10 characters for bcrypt policy compliance.'
        );
        return;
      }
      if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
        setErrorMsg(
          'Password must contain uppercase, lowercase, and numeric characters.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Password and confirmation do not match.');
        return;
      }
    }

    const now = nowTimestamp();
    const record: SystemUserRecord = {
      id: mode === 'edit' && initialUser ? initialUser.id : nextId,
      username: trimmedUsername,
      fullName: trimmedName,
      email: trimmedEmail,
      role,
      department,
      branch,
      status,
      mfaEnabled,
      lastLoginAt:
        mode === 'edit' && initialUser ? initialUser.lastLoginAt : null,
      passwordUpdatedAt: settingPassword
        ? now
        : initialUser?.passwordUpdatedAt ?? now,
      dateCreated:
        mode === 'edit' && initialUser ? initialUser.dateCreated : now,
      lastUpdated: now,
    };

    onSave(record, settingPassword);
  };

  const inputClass =
    'w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400';
  const labelClass =
    'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-form-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-md bg-[#16325B] dark:bg-blue-600 text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="user-form-modal-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {mode === 'create'
                  ? 'Create System User Account'
                  : `Edit User · ${initialUser?.username}`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Credentials are hashed via PHP password_hash() (PASSWORD_BCRYPT) before MySQL storage.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          id="user-record-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 space-y-4"
        >
          {errorMsg && (
            <div
              role="alert"
              className="p-3 text-xs font-medium text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-md"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sys-user-username" className={labelClass}>
                Username *
              </label>
              <input
                id="sys-user-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., jdelacruz"
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="sys-user-fullname" className={labelClass}>
                Full Name *
              </label>
              <input
                id="sys-user-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Juan Dela Cruz"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="sys-user-email" className={labelClass}>
                Company Email *
              </label>
              <input
                id="sys-user-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="juan.delacruz@company-it.com"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="sys-user-role" className={labelClass}>
                RBAC Role *
              </label>
              <select
                id="sys-user-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className={inputClass}
              >
                {USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sys-user-status" className={labelClass}>
                Account Status *
              </label>
              <select
                id="sys-user-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as UserAccountStatus)}
                className={inputClass}
              >
                {USER_ACCOUNT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sys-user-dept" className={labelClass}>
                Department *
              </label>
              <select
                id="sys-user-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={inputClass}
              >
                {COMPANY_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sys-user-branch" className={labelClass}>
                Branch / Office *
              </label>
              <select
                id="sys-user-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className={inputClass}
              >
                {COMPANY_BRANCHES.map((br) => (
                  <option key={br} value={br}>
                    {br}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <KeyRound className="h-3.5 w-3.5 text-[#16325B] dark:text-sky-400" />
              <span>
                {mode === 'create'
                  ? 'Initial Password (bcrypt)'
                  : 'Rotate Password (leave blank to keep current hash)'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="sys-user-password" className={labelClass}>
                  {mode === 'create' ? 'Password *' : 'New Password'}
                </label>
                <input
                  id="sys-user-password"
                  type="password"
                  required={mode === 'create'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 10 chars (A-z, 0-9)"
                  autoComplete="new-password"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="sys-user-confirm-password" className={labelClass}>
                  {mode === 'create'
                    ? 'Confirm Password *'
                    : 'Confirm New Password'}
                </label>
                <input
                  id="sys-user-confirm-password"
                  type="password"
                  required={mode === 'create' || password.length > 0}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  className={inputClass}
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={mfaEnabled}
                onChange={(e) => setMfaEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-[#16325B] dark:text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs text-slate-700 dark:text-slate-300">
                Enforce CSRF token + strict session binding for this account
              </span>
            </label>
          </div>
        </form>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="user-record-form"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md"
          >
            {mode === 'create' ? 'Create User Account' : 'Save User Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
