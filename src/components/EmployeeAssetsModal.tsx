import { useMemo, useState } from 'react';
import { Plus, Unlink, X } from 'lucide-react';
import { AssetRecord, EmployeeRecord } from '../types/inventory';

interface EmployeeAssetsModalProps {
  employee: EmployeeRecord;
  assets: AssetRecord[];
  onClose: () => void;
  onAssignAssetToEmployee: (assetId: number, employee: EmployeeRecord) => void;
  onUnassignAssetFromEmployee: (assetId: number) => void;
}

export function EmployeeAssetsModal({
  employee,
  assets,
  onClose,
  onAssignAssetToEmployee,
  onUnassignAssetFromEmployee,
}: EmployeeAssetsModalProps) {
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');

  const assignedAssets = useMemo(
    () =>
      assets.filter(
        (a) =>
          a.assignedEmployee &&
          a.assignedEmployee.toLowerCase() === employee.fullName.toLowerCase()
      ),
    [assets, employee.fullName]
  );

  const availableAssets = useMemo(
    () =>
      assets.filter(
        (a) => a.status === 'Available' && !a.assignedEmployee
      ),
    [assets]
  );

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    const idNum = Number(selectedAssetId);
    if (!idNum) return;
    onAssignAssetToEmployee(idNum, employee);
    setSelectedAssetId('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="employee-assets-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div>
            <h2
              id="employee-assets-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Assigned IT Equipment · {employee.fullName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="font-mono">{employee.employeeCode}</span> ·{' '}
              {employee.position} · {employee.department} · {employee.branch}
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

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Quick Assign Additional Asset Form */}
          <form
            onSubmit={handleAssign}
            className="p-4 bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-md space-y-3"
          >
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Assign Additional IT Asset
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <select
                value={selectedAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                aria-label="Select available asset to assign"
                className="flex-1 h-9 px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              >
                <option value="">
                  {availableAssets.length === 0
                    ? 'No available unassigned assets in stock'
                    : `Select available equipment (${availableAssets.length} ready)...`}
                </option>
                {availableAssets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.assetTag} — {asset.assetName} ({asset.category} ·{' '}
                    {asset.branch})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!selectedAssetId}
                className="inline-flex items-center justify-center gap-1.5 px-4 h-9 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Assign Asset</span>
              </button>
            </div>
          </form>

          {/* List of Currently Assigned Assets */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Active Equipment Custody ({assignedAssets.length})
              </h3>
            </div>

            {assignedAssets.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-md">
                No IT assets are currently assigned to {employee.fullName}.
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      <th className="py-2 px-3.5 whitespace-nowrap">
                        Asset Tag
                      </th>
                      <th className="py-2 px-3.5 whitespace-nowrap">
                        Equipment
                      </th>
                      <th className="py-2 px-3.5 whitespace-nowrap">
                        Condition
                      </th>
                      <th className="py-2 px-3.5 whitespace-nowrap text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {assignedAssets.map((asset) => (
                      <tr key={asset.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                        <td className="py-2.5 px-3.5 font-mono font-medium text-[#16325B] dark:text-sky-400 whitespace-nowrap">
                          {asset.assetTag}
                        </td>
                        <td className="py-2.5 px-3.5">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {asset.assetName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {asset.category} · SN:{' '}
                            <span className="font-mono">
                              {asset.serialNumber}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {asset.condition}
                        </td>
                        <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              onUnassignAssetFromEmployee(asset.id)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 rounded"
                          >
                            <Unlink className="h-3 w-3" />
                            <span>Unassign</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
