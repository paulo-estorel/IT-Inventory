import {
  ArrowLeftRight,
  Bell,
  Boxes,
  FileBarChart2,
  KeyRound,
  LayoutDashboard,
  MonitorCog,
  Package,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { COMPANY_BRANCHES } from '../data/dashboardSampleData';
import { NavModuleId } from '../types/inventory';

interface SidebarProps {
  activeNav: NavModuleId;
  onSelectNav: (id: NavModuleId) => void;
  unreadNotifications: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  label: string;
  items: {
    id: NavModuleId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
  }[];
}

export function Sidebar({
  activeNav,
  onSelectNav,
  unreadNotifications,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navGroups: NavGroup[] = [
    {
      label: 'Overview',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        {
          id: 'notifications',
          label: 'Notifications',
          icon: Bell,
          badgeCount: unreadNotifications,
        },
      ],
    },
    {
      label: 'Core Operations',
      items: [
        { id: 'assets', label: 'IT Assets', icon: MonitorCog },
        { id: 'employees', label: 'Employees', icon: Users },
        { id: 'assignments', label: 'Asset Assignment', icon: ArrowLeftRight },
        { id: 'maintenance', label: 'Maintenance', icon: Wrench },
      ],
    },
    {
      label: 'Licenses & Stock',
      items: [
        { id: 'software', label: 'Software & Licenses', icon: KeyRound },
        { id: 'supplies', label: 'Supplies & Stock', icon: Boxes },
      ],
    },
    {
      label: 'Governance',
      items: [
        { id: 'reports', label: 'Reports', icon: FileBarChart2 },
        { id: 'users', label: 'Users & Security', icon: ShieldCheck },
      ],
    },
  ];

  const renderSidebarBody = () => (
    <div className="flex h-full flex-col bg-[#0B192C] text-slate-100 select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#1A3152]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#16325B] border border-[#2B4D7E] text-white">
            <Package className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-xs font-bold tracking-wide text-white leading-tight truncate">
              IT INVENTORY
            </div>
            <div className="text-[11px] text-slate-300 leading-tight truncate">
              Management System
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded text-slate-300 hover:text-white hover:bg-[#162B4D]"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        aria-label="Primary Sidebar Navigation"
      >
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNav(item.id);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                        isActive
                          ? 'bg-[#16325B] text-white'
                          : 'text-slate-300 hover:bg-[#132642] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-white' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                        <span className="font-mono text-[11px] tabular-nums text-amber-300 font-semibold">
                          {item.badgeCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom Workspace Info */}
      <div className="px-5 py-3.5 border-t border-[#1A3152] text-xs text-slate-400">
        <div className="font-medium text-slate-200 truncate">
          {COMPANY_BRANCHES.length} Company Branches
        </div>
        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
          Admin · Main &amp; Regional Branches
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-[#1A3152] dark:border-slate-800 print:hidden">
        <div className="sticky top-0 h-screen">{renderSidebarBody()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            {renderSidebarBody()}
          </div>
        </div>
      )}
    </>
  );
}
