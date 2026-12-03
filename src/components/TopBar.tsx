import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Settings,
  UserCheck,
} from 'lucide-react';
import {
  NavModuleId,
  SystemNotification,
  UserProfile,
} from '../types/inventory';

interface TopBarProps {
  activeNav: NavModuleId;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  notifications: SystemNotification[];
  onMarkAllRead: () => void;
  onSelectNotification: (n: SystemNotification) => void;
  user: UserProfile;
  onOpenAccountSettings: () => void;
  onOpenMobileMenu: () => void;
  onTriggerLogoutNotice: () => void;
}

const NAV_TITLES: Record<NavModuleId, string> = {
  dashboard: 'Dashboard Overview',
  assets: 'IT Assets',
  employees: 'Employees',
  assignments: 'Asset Assignment',
  maintenance: 'Maintenance',
  software: 'Software & Licenses',
  supplies: 'Supplies & Stock',
  reports: 'Reports',
  users: 'Users & Security',
  notifications: 'Notifications',
};

export function TopBar({
  activeNav,
  searchQuery,
  onSearchChange,
  notifications,
  onMarkAllRead,
  onSelectNotification,
  user,
  onOpenAccountSettings,
  onOpenMobileMenu,
  onTriggerLogoutNotice,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const severityTextClass = (severity: SystemNotification['severity']) => {
    if (severity === 'Critical')
      return 'text-rose-700 dark:text-rose-400 font-semibold';
    if (severity === 'Warning')
      return 'text-amber-700 dark:text-amber-400 font-semibold';
    return 'text-blue-700 dark:text-sky-400 font-semibold';
  };

  return (
    <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 print:hidden">
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 h-16">
        {/* Left: Hamburger + Contextual Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 -ml-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="hidden sm:inline font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              IT Inventory Management System
            </span>
            <span
              className="hidden sm:inline text-slate-300 dark:text-slate-700"
              aria-hidden="true"
            >
              /
            </span>
            <h1 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {NAV_TITLES[activeNav]}
            </h1>
          </div>
        </div>

        {/* Right: Search + Notifications + User Profile */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative hidden md:block w-64 lg:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search asset tag, serial, employee..."
              aria-label="Search inventory records"
              className="w-full h-9 pl-9 pr-3 text-xs bg-[#F4F6F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-[#16325B] dark:focus:border-sky-400"
            />
          </div>

          {/* Notification Bell */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded bg-[#B91C1C] px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg overflow-hidden z-40">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    System Alerts ({unreadCount} unread)
                  </span>
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-xs font-medium text-[#16325B] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    Mark all read
                  </button>
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectNotification(item);
                          setNotifOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors ${
                          !item.read
                            ? 'bg-slate-50/70 dark:bg-slate-800/40'
                            : 'bg-white dark:bg-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className={severityTextClass(item.severity)}>
                            {item.severity} · {item.category}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                            {item.timestamp}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-1">
                          {item.title}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {item.detail}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Profile Menu */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              aria-expanded={profileOpen}
              aria-haspopup="menu"
            >
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded object-cover bg-slate-200 dark:bg-slate-800 shrink-0"
              />
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  {user.fullName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {user.role}
                </div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </button>

            {profileOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg overflow-hidden z-40"
              >
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {user.fullName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {user.email}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 mt-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-[#16325B] dark:text-sky-400" />
                    <span>
                      {user.role} · {user.branch}
                    </span>
                  </div>
                </div>
                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenAccountSettings();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                  >
                    <Settings className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                    <span>Account Settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      onTriggerLogoutNotice();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                  >
                    <LogOut className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
