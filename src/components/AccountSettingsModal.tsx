import { useState } from 'react';
import { Moon, Sun, X } from 'lucide-react';
import { ThemeMode, useTheme } from '../context/ThemeContext';
import {
  COMPANY_BRANCHES,
  normalizeBranchName,
} from '../data/dashboardSampleData';
import { UserProfile } from '../types/inventory';

interface AccountSettingsModalProps {
  user: UserProfile;
  onClose: () => void;
  onSave: (updated: UserProfile) => void;
}

export function AccountSettingsModal({
  user,
  onClose,
  onSave,
}: AccountSettingsModalProps) {
  const { theme, setTheme } = useTheme();
  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [branch, setBranch] = useState(normalizeBranchName(user.branch));

  const handleThemeChange = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    onSave({
      ...user,
      fullName: fullName.trim(),
      email: email.trim(),
      branch,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-settings-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="account-settings-title"
            className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100"
          >
            Profile &amp; Account Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-md object-cover bg-slate-200 dark:bg-slate-800"
            />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {user.fullName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {user.role} · {user.department}
              </div>
            </div>
          </div>

          {/* Appearance / Theme Toggle */}
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Interface Theme
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Saved automatically
              </span>
            </div>
            <div
              role="group"
              aria-label="Select interface theme"
              className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md"
            >
              <button
                type="button"
                onClick={() => handleThemeChange('light')}
                aria-pressed={theme === 'light'}
                className={`inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Light Mode</span>
              </button>
              <button
                type="button"
                onClick={() => handleThemeChange('dark')}
                aria-pressed={theme === 'dark'}
                className={`inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
                  theme === 'dark'
                    ? 'bg-[#16325B] dark:bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dark Mode</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            />
          </div>

          <div>
            <label
              htmlFor="profile-email"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Company Email
            </label>
            <input
              id="profile-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            />
          </div>

          <div>
            <label
              htmlFor="profile-branch"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Default Branch / Office
            </label>
            <select
              id="profile-branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            >
              {COMPANY_BRANCHES.map((br) => (
                <option key={br} value={br}>
                  {br}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
