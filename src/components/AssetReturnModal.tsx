import { useMemo, useState } from 'react';
import { CornerDownLeft, X } from 'lucide-react';
import { ASSET_CONDITIONS } from '../data/dashboardSampleData';
import {
  AssetCondition,
  AssetReturnRecord,
  AssignmentRecord,
  RestoredAssetStatus,
  UserProfile,
} from '../types/inventory';

interface AssetReturnModalProps {
  assignment: AssignmentRecord;
  existingReturns: AssetReturnRecord[];
  currentUser: UserProfile;
  onClose: () => void;
  onProcessReturn: (returnRecord: AssetReturnRecord) => void;
}

const RESTORED_STATUS_OPTIONS: {
  value: RestoredAssetStatus;
  label: string;
  helper: string;
}[] = [
  {
    value: 'Available',
    label: 'Available (Restore to Stock)',
    helper: 'Equipment passed inspection and is ready for re-assignment.',
  },
  {
    value: 'Under Maintenance',
    label: 'Under Maintenance',
    helper: 'Requires cleaning, OS re-imaging, or minor hardware repair.',
  },
  {
    value: 'Defective',
    label: 'Defective',
    helper: 'Hardware failure confirmed; isolate from assignable stock.',
  },
];

function generateReturnCode(existing: AssetReturnRecord[]): string {
  const year = new Date().getFullYear();
  const prefix = `RET-${year}-`;
  let maxSeq = 31;
  for (const row of existing) {
    if (row.returnCode.startsWith(prefix)) {
      const num = Number.parseInt(row.returnCode.slice(prefix.length), 10);
      if (Number.isFinite(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function AssetReturnModal({
  assignment,
  existingReturns,
  currentUser,
  onClose,
  onProcessReturn,
}: AssetReturnModalProps) {
  const [returnDate, setReturnDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [returnCondition, setReturnCondition] = useState<AssetCondition>(
    assignment.conditionAtIssue
  );
  const [restoredStatus, setRestoredStatus] =
    useState<RestoredAssetStatus>('Available');
  const [inspectionNotes, setInspectionNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const nextReturnCode = useMemo(
    () => generateReturnCode(existingReturns),
    [existingReturns]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnDate) {
      setErrorMsg('Please select the return date.');
      return;
    }
    if (returnDate < assignment.dateIssued) {
      setErrorMsg(
        `Return date cannot be earlier than the issuance date (${assignment.dateIssued}).`
      );
      return;
    }
    if (!inspectionNotes.trim()) {
      setErrorMsg(
        'Please record return inspection remarks (physical condition and accessories check).'
      );
      return;
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
      now.getDate()
    )} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    const record: AssetReturnRecord = {
      id: Date.now(),
      returnCode: nextReturnCode,
      assignmentId: assignment.id,
      assignmentCode: assignment.assignmentCode,
      assetId: assignment.assetId ?? 0,
      assetTag: assignment.assetTag,
      assetName: assignment.assetName,
      category: assignment.category,
      serialNumber: assignment.serialNumber ?? 'N/A',
      employeeName: assignment.employeeName,
      employeeId: assignment.employeeId,
      department: assignment.department,
      branch: assignment.branch,
      dateIssued: assignment.dateIssued,
      returnDate,
      conditionAtIssue: assignment.conditionAtIssue,
      returnCondition,
      restoredStatus,
      receivedBy: currentUser.fullName,
      inspectionNotes: inspectionNotes.trim(),
      dateCreated: timestamp,
    };

    onProcessReturn(record);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="return-asset-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <CornerDownLeft className="h-4 w-4 text-[#16325B] dark:text-sky-400" />
            <div>
              <h2
                id="return-asset-modal-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Process Equipment Return &amp; Inspection
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Return Ref <span className="font-mono font-semibold">{nextReturnCode}</span> · Assignment{' '}
                <span className="font-mono">{assignment.assignmentCode}</span>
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {errorMsg && (
            <div className="px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-md">
              {errorMsg}
            </div>
          )}

          {/* Active Issuance Context */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-md bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Equipment Being Returned
              </div>
              <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {assignment.assetName}
              </div>
              <div className="font-mono text-[11px] text-[#16325B] dark:text-sky-400 mt-0.5">
                {assignment.assetTag} · SN: {assignment.serialNumber ?? 'N/A'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Current Custodian
              </div>
              <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {assignment.employeeName} ({assignment.employeeId})
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                {assignment.department} · {assignment.branch} · Issued{' '}
                <span className="font-mono">{assignment.dateIssued}</span> (
                {assignment.conditionAtIssue})
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="return-date-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Return Date *
              </label>
              <input
                id="return-date-input"
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                required
                className="w-full h-9 px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
            </div>

            <div>
              <label
                htmlFor="return-condition-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Return Condition *
              </label>
              <select
                id="return-condition-select"
                value={returnCondition}
                onChange={(e) => {
                  const next = e.target.value as AssetCondition;
                  setReturnCondition(next);
                  if (next === 'Poor') {
                    setRestoredStatus('Defective');
                  }
                }}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              >
                {ASSET_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="return-inspector-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Inspected / Received By
              </label>
              <input
                id="return-inspector-input"
                type="text"
                value={currentUser.fullName}
                readOnly
                className="w-full h-9 px-3 text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-300 cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Stock Status Restoration *
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {RESTORED_STATUS_OPTIONS.map((opt) => {
                const selected = restoredStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRestoredStatus(opt.value)}
                    className={`p-3 rounded-md border text-left transition-colors ${
                      selected
                        ? 'bg-sky-50 dark:bg-blue-950/60 border-[#16325B] dark:border-blue-500 text-slate-900 dark:text-white'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                      {opt.helper}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="return-inspection-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Return Inspection Notes *
            </label>
            <textarea
              id="return-inspection-notes"
              rows={3}
              value={inspectionNotes}
              onChange={(e) => setInspectionNotes(e.target.value)}
              required
              placeholder="Document physical inspection, returned power cable/accessories, OS wipe verification, or any damage discovered..."
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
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
              Complete Return &amp; Restore Status
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
