import { useMemo, useState } from 'react';
import { ArrowRightLeft, X } from 'lucide-react';
import { ASSET_CONDITIONS } from '../data/dashboardSampleData';
import {
  AssetCondition,
  AssetRecord,
  AssignmentRecord,
  EmployeeRecord,
  UserProfile,
} from '../types/inventory';

interface AssetIssuanceModalProps {
  assets: AssetRecord[];
  employees: EmployeeRecord[];
  existingAssignments: AssignmentRecord[];
  currentUser: UserProfile;
  onClose: () => void;
  onIssueAsset: (payload: {
    assignment: AssignmentRecord;
    asset: AssetRecord;
    employee: EmployeeRecord;
  }) => void;
}

function generateAssignmentCode(existing: AssignmentRecord[]): string {
  const year = new Date().getFullYear();
  const prefix = `ASN-${year}-`;
  let maxSeq = 184;
  for (const row of existing) {
    if (row.assignmentCode.startsWith(prefix)) {
      const num = Number.parseInt(row.assignmentCode.slice(prefix.length), 10);
      if (Number.isFinite(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function AssetIssuanceModal({
  assets,
  employees,
  existingAssignments,
  currentUser,
  onClose,
  onIssueAsset,
}: AssetIssuanceModalProps) {
  const availableAssets = useMemo(
    () =>
      assets.filter((a) => a.status === 'Available' && !a.assignedEmployee),
    [assets]
  );

  const activeEmployees = useMemo(
    () =>
      employees
        .filter((e) => e.employmentStatus === 'Active')
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [employees]
  );

  const [selectedAssetId, setSelectedAssetId] = useState<string>(
    availableAssets[0] ? String(availableAssets[0].id) : ''
  );
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    activeEmployees[0] ? String(activeEmployees[0].id) : ''
  );
  const [dateIssued, setDateIssued] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [conditionAtIssue, setConditionAtIssue] = useState<AssetCondition>(
    availableAssets[0]?.condition ?? 'Excellent'
  );
  const [issuanceNotes, setIssuanceNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const selectedAsset = useMemo(
    () => availableAssets.find((a) => a.id === Number(selectedAssetId)) ?? null,
    [availableAssets, selectedAssetId]
  );

  const selectedEmployee = useMemo(
    () =>
      activeEmployees.find((e) => e.id === Number(selectedEmployeeId)) ?? null,
    [activeEmployees, selectedEmployeeId]
  );

  const nextCode = useMemo(
    () => generateAssignmentCode(existingAssignments),
    [existingAssignments]
  );

  const handleAssetChange = (idStr: string) => {
    setSelectedAssetId(idStr);
    const found = availableAssets.find((a) => a.id === Number(idStr));
    if (found) {
      setConditionAtIssue(found.condition);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) {
      setErrorMsg('Please select an available IT asset to issue.');
      return;
    }
    if (!selectedEmployee) {
      setErrorMsg('Please select an active employee custodian.');
      return;
    }
    if (!dateIssued) {
      setErrorMsg('Please enter an issuance date.');
      return;
    }

    const assignment: AssignmentRecord = {
      id: Date.now(),
      assignmentCode: nextCode,
      assetId: selectedAsset.id,
      assetTag: selectedAsset.assetTag,
      assetName: selectedAsset.assetName,
      category: selectedAsset.category,
      serialNumber: selectedAsset.serialNumber,
      employeeRecordId: selectedEmployee.id,
      employeeName: selectedEmployee.fullName,
      employeeId: selectedEmployee.employeeCode,
      department: selectedEmployee.department,
      branch: selectedEmployee.branch,
      dateIssued,
      issuedBy: currentUser.fullName,
      conditionAtIssue,
      issuanceNotes:
        issuanceNotes.trim() ||
        'Standard equipment handoff verified prior to employee sign-off.',
      status: 'Active',
      returnedAt: null,
    };

    onIssueAsset({
      assignment,
      asset: selectedAsset,
      employee: selectedEmployee,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-asset-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <ArrowRightLeft className="h-4 w-4 text-[#16325B] dark:text-sky-400" />
            <div>
              <h2
                id="issue-asset-modal-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Issue Available IT Equipment
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Reference <span className="font-mono font-semibold">{nextCode}</span> · Updates asset status to Assigned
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

          {availableAssets.length === 0 ? (
            <div className="p-4 text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md">
              There are currently no unassigned equipment items with status &ldquo;Available&rdquo;. Process a return or register new stock in IT Assets first.
            </div>
          ) : null}

          <div>
            <label
              htmlFor="issue-asset-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Available IT Asset *
            </label>
            <select
              id="issue-asset-select"
              value={selectedAssetId}
              onChange={(e) => handleAssetChange(e.target.value)}
              disabled={availableAssets.length === 0}
              className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400 disabled:opacity-50"
            >
              {availableAssets.length === 0 ? (
                <option value="">No available assets in stock</option>
              ) : (
                availableAssets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.assetTag} — {asset.assetName} ({asset.category} · SN: {asset.serialNumber} · {asset.branch})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="issue-employee-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Assign to Active Employee *
            </label>
            <select
              id="issue-employee-select"
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              disabled={activeEmployees.length === 0}
              className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400 disabled:opacity-50"
            >
              {activeEmployees.length === 0 ? (
                <option value="">No active employees found</option>
              ) : (
                activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode}) — {emp.department} · {emp.branch}
                  </option>
                ))
              )}
            </select>
          </div>

          {selectedEmployee && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-md bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Employee ID
                </div>
                <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {selectedEmployee.employeeCode}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Linked Department
                </div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {selectedEmployee.department}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Linked Branch
                </div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {selectedEmployee.branch}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="issue-date-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Issuance Date *
              </label>
              <input
                id="issue-date-input"
                type="date"
                value={dateIssued}
                onChange={(e) => setDateIssued(e.target.value)}
                required
                className="w-full h-9 px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
            </div>

            <div>
              <label
                htmlFor="issue-condition-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Condition at Issue *
              </label>
              <select
                id="issue-condition-select"
                value={conditionAtIssue}
                onChange={(e) =>
                  setConditionAtIssue(e.target.value as AssetCondition)
                }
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
                htmlFor="issue-by-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Issued By (Session User)
              </label>
              <input
                id="issue-by-input"
                type="text"
                value={currentUser.fullName}
                readOnly
                className="w-full h-9 px-3 text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-300 cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="issue-notes-textarea"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Initial Condition &amp; Included Accessories Notes
            </label>
            <textarea
              id="issue-notes-textarea"
              rows={3}
              value={issuanceNotes}
              onChange={(e) => setIssuanceNotes(e.target.value)}
              placeholder="Note power adapter, carrying case, dock serial, screen/chassis condition, or setup remarks..."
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
              disabled={!selectedAsset || !selectedEmployee}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Confirm &amp; Issue Equipment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
