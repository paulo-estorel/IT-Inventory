import { useState } from 'react';
import { X } from 'lucide-react';
import {
  IT_TECHNICIANS,
  REPAIR_STATUSES,
} from '../data/dashboardSampleData';
import {
  AssetRecord,
  MaintenanceRecord,
  RepairStatus,
} from '../types/inventory';

interface MaintenanceFormModalProps {
  mode: 'create' | 'edit';
  initialRecord?: MaintenanceRecord | null;
  existingRecords: MaintenanceRecord[];
  assets: AssetRecord[];
  onClose: () => void;
  onSave: (record: MaintenanceRecord) => void;
}

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function suggestTicketCode(existingRecords: MaintenanceRecord[]): string {
  const year = new Date().getFullYear();
  const maxNum = existingRecords.reduce((acc, r) => {
    const match = r.ticketCode.match(/(\d+)$/);
    return match ? Math.max(acc, Number(match[1])) : acc;
  }, 41);
  return `MNT-${year}-${String(maxNum + 1).padStart(4, '0')}`;
}

export function MaintenanceFormModal({
  mode,
  initialRecord,
  existingRecords,
  assets,
  onClose,
  onSave,
}: MaintenanceFormModalProps) {
  const nextId =
    existingRecords.length > 0
      ? Math.max(...existingRecords.map((r) => r.id)) + 1
      : 501;

  const [assetId, setAssetId] = useState<string>(
    initialRecord
      ? String(initialRecord.assetId)
      : assets[0]
      ? String(assets[0].id)
      : ''
  );
  const [maintenanceDate, setMaintenanceDate] = useState(
    initialRecord?.maintenanceDate ?? todayDate()
  );
  const [technicianAssigned, setTechnicianAssigned] = useState(
    initialRecord?.technicianAssigned ?? IT_TECHNICIANS[0]
  );
  const [repairStatus, setRepairStatus] = useState<RepairStatus>(
    initialRecord?.repairStatus ?? 'Pending'
  );
  const [repairCost, setRepairCost] = useState(
    initialRecord ? String(initialRecord.repairCost) : '0'
  );
  const [reportedIssue, setReportedIssue] = useState(
    initialRecord?.reportedIssue ?? ''
  );
  const [troubleshootingPerformed, setTroubleshootingPerformed] = useState(
    initialRecord?.troubleshootingPerformed ?? ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedAsset = assets.find((a) => String(a.id) === assetId) ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedAsset) {
      setErrorMsg('Please select an IT asset for this maintenance record.');
      return;
    }

    if (!reportedIssue.trim()) {
      setErrorMsg('Reported issue description is required.');
      return;
    }

    const parsedCost = Number(repairCost);
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      setErrorMsg('Repair cost must be a valid non-negative number.');
      return;
    }

    const now = nowTimestamp();
    const record: MaintenanceRecord = {
      id: mode === 'edit' && initialRecord ? initialRecord.id : nextId,
      ticketCode:
        mode === 'edit' && initialRecord
          ? initialRecord.ticketCode
          : suggestTicketCode(existingRecords),
      assetId: selectedAsset.id,
      assetTag: selectedAsset.assetTag,
      assetName: selectedAsset.assetName,
      assetCategory: selectedAsset.category,
      branch: selectedAsset.branch,
      maintenanceDate: maintenanceDate || todayDate(),
      reportedIssue: reportedIssue.trim(),
      troubleshootingPerformed: troubleshootingPerformed.trim(),
      repairStatus,
      technicianAssigned,
      repairCost: parsedCost,
      dateCreated:
        mode === 'edit' && initialRecord ? initialRecord.dateCreated : now,
      lastUpdated: now,
    };

    onSave(record);
  };

  const inputClass =
    'w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maintenance-form-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div>
            <h2
              id="maintenance-form-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {mode === 'create'
                ? 'Log Equipment Maintenance Ticket'
                : `Update Maintenance · ${initialRecord?.ticketCode}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Saving automatically synchronizes the linked asset&apos;s operational status.
            </p>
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
          id="maintenance-record-form"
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
            <div className="sm:col-span-2">
              <label htmlFor="mnt-asset" className={labelClass}>
                IT Asset *
              </label>
              <select
                id="mnt-asset"
                value={assetId}
                disabled={mode === 'edit'}
                onChange={(e) => setAssetId(e.target.value)}
                className={`${inputClass} disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-600 dark:disabled:text-slate-400`}
              >
                {assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.assetTag} — {asset.assetName} ({asset.branch} ·{' '}
                    {asset.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mnt-date" className={labelClass}>
                Maintenance Date *
              </label>
              <input
                id="mnt-date"
                type="date"
                required
                value={maintenanceDate}
                onChange={(e) => setMaintenanceDate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="mnt-tech" className={labelClass}>
                Technician Assigned *
              </label>
              <select
                id="mnt-tech"
                value={technicianAssigned}
                onChange={(e) => setTechnicianAssigned(e.target.value)}
                className={inputClass}
              >
                {IT_TECHNICIANS.map((tech) => (
                  <option key={tech} value={tech}>
                    {tech}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mnt-status" className={labelClass}>
                Repair Status *
              </label>
              <select
                id="mnt-status"
                value={repairStatus}
                onChange={(e) =>
                  setRepairStatus(e.target.value as RepairStatus)
                }
                className={inputClass}
              >
                {REPAIR_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mnt-cost" className={labelClass}>
                Repair Cost (PHP)
              </label>
              <input
                id="mnt-cost"
                type="number"
                min="0"
                step="0.01"
                value={repairCost}
                onChange={(e) => setRepairCost(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="mnt-issue" className={labelClass}>
                Reported Issue *
              </label>
              <textarea
                id="mnt-issue"
                rows={3}
                required
                value={reportedIssue}
                onChange={(e) => setReportedIssue(e.target.value)}
                placeholder="Describe symptoms, error codes, or hardware failure reported by user..."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="mnt-troubleshooting" className={labelClass}>
                Troubleshooting Performed / Resolution Notes
              </label>
              <textarea
                id="mnt-troubleshooting"
                rows={3}
                value={troubleshootingPerformed}
                onChange={(e) => setTroubleshootingPerformed(e.target.value)}
                placeholder="Document diagnostic checks, parts replaced, firmware updates, or vendor RMA notes..."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
            </div>
          </div>

          <div className="p-3 bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-md text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Status Sync Rule:{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Pending / In Progress
            </span>{' '}
            sets asset to <span className="font-medium">Under Maintenance</span> ·{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">Completed</span>{' '}
            restores asset to <span className="font-medium">Assigned</span> or{' '}
            <span className="font-medium">Available</span> ·{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              For Replacement / Not Repairable
            </span>{' '}
            marks asset <span className="font-medium">Defective</span>.
          </div>
        </form>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="maintenance-record-form"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md whitespace-nowrap shrink-0"
          >
            {mode === 'create'
              ? 'Save Maintenance Record'
              : 'Update Maintenance Record'}
          </button>
        </div>
      </div>
    </div>
  );
}
