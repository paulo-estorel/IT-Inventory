import { ArrowLeft } from 'lucide-react';
import { MODULE_BLUEPRINTS } from '../data/dashboardSampleData';
import { NavModuleId, SystemNotification } from '../types/inventory';

interface ModuleBlueprintViewProps {
  moduleId: Exclude<
    NavModuleId,
    | 'dashboard'
    | 'assets'
    | 'employees'
    | 'assignments'
    | 'maintenance'
    | 'software'
    | 'supplies'
    | 'reports'
    | 'users'
  >;
  notifications: SystemNotification[];
  onToggleNotificationRead: (id: number) => void;
  onMarkAllRead: () => void;
  onBackToDashboard: () => void;
}

export function ModuleBlueprintView({
  moduleId,
  notifications,
  onToggleNotificationRead,
  onMarkAllRead,
  onBackToDashboard,
}: ModuleBlueprintViewProps) {
  const blueprint = MODULE_BLUEPRINTS[moduleId];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-[#16325B] dark:text-sky-400">
            {blueprint.phase} · Planned Module Specification
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {blueprint.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 self-start"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dashboard</span>
        </button>
      </div>

      {/* Interactive Notifications Preview if user clicked Notifications */}
      {moduleId === 'notifications' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Active System Alerts Preview
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Monitors warranty expiration, low stock, maintenance, defective hardware, and license expiry.
              </p>
            </div>
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs font-semibold text-[#16325B] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              Mark all read
            </button>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  !n.read
                    ? 'bg-slate-50/70 dark:bg-slate-800/40'
                    : 'bg-white dark:bg-slate-900'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        n.severity === 'Critical'
                          ? 'text-rose-700 dark:text-rose-400'
                          : n.severity === 'Warning'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-blue-700 dark:text-sky-400'
                      }`}
                    >
                      {n.severity}
                    </span>
                    <span
                      className="text-slate-300 dark:text-slate-700"
                      aria-hidden="true"
                    >
                      ·
                    </span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {n.category}
                    </span>
                    <span
                      className="text-slate-300 dark:text-slate-700"
                      aria-hidden="true"
                    >
                      ·
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {n.timestamp}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {n.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {n.detail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleNotificationRead(n.id)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 rounded text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  {n.read ? 'Mark Unread' : 'Mark Read'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

    </div>
  );
}
