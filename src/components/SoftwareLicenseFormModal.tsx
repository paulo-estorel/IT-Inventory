import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  LICENSE_TYPES,
  SOFTWARE_LICENSE_STATUSES,
} from '../data/dashboardSampleData';
import {
  AssetRecord,
  EmployeeRecord,
  LicenseType,
  SoftwareLicenseRecord,
  SoftwareLicenseStatus,
} from '../types/inventory';

interface SoftwareLicenseFormModalProps {
  mode: 'create' | 'edit';
  initialLicense?: SoftwareLicenseRecord | null;
  existingLicenses: SoftwareLicenseRecord[];
  assets: AssetRecord[];
  employees: EmployeeRecord[];
  onClose: () => void;
  onSave: (license: SoftwareLicenseRecord) => void;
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

export function SoftwareLicenseFormModal({
  mode,
  initialLicense,
  existingLicenses,
  assets,
  employees,
  onClose,
  onSave,
}: SoftwareLicenseFormModalProps) {
  const nextId =
    existingLicenses.length > 0
      ? Math.max(...existingLicenses.map((l) => l.id)) + 1
      : 701;

  const [softwareName, setSoftwareName] = useState(
    initialLicense?.softwareName ?? ''
  );
  const [softwareVersion, setSoftwareVersion] = useState(
    initialLicense?.softwareVersion ?? ''
  );
  const [licenseType, setLicenseType] = useState<LicenseType>(
    initialLicense?.licenseType ?? 'Subscription'
  );
  const [licenseKey, setLicenseKey] = useState(
    initialLicense?.licenseKey ?? ''
  );
  const [numberOfLicenses, setNumberOfLicenses] = useState(
    initialLicense ? String(initialLicense.numberOfLicenses) : '1'
  );
  const [installationDate, setInstallationDate] = useState(
    initialLicense?.installationDate ?? todayDate()
  );
  const [expirationDate, setExpirationDate] = useState(
    initialLicense?.expirationDate ?? ''
  );
  const [assignedComputer, setAssignedComputer] = useState(
    initialLicense?.assignedComputer ?? ''
  );
  const [assignedEmployee, setAssignedEmployee] = useState(
    initialLicense?.assignedEmployee ?? ''
  );
  const [status, setStatus] = useState<SoftwareLicenseStatus>(
    initialLicense?.status ?? 'Active'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const computerOptions = useMemo(
    () =>
      assets
        .filter(
          (a) =>
            a.category === 'System Unit' ||
            a.category === 'Laptops' ||
            a.category === 'Servers'
        )
        .map((a) =>
          a.hostname && a.hostname !== 'N/A'
            ? `${a.assetTag} (${a.hostname})`
            : `${a.assetTag} (${a.assetName})`
        ),
    [assets]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!softwareName.trim() || !softwareVersion.trim()) {
      setErrorMsg('Software Name and Software Version are required.');
      return;
    }

    const seats = Number(numberOfLicenses);
    if (!Number.isInteger(seats) || seats < 1) {
      setErrorMsg('Number of Licenses must be a whole number of at least 1.');
      return;
    }

    const now = nowTimestamp();
    const record: SoftwareLicenseRecord = {
      id: mode === 'edit' && initialLicense ? initialLicense.id : nextId,
      softwareName: softwareName.trim(),
      softwareVersion: softwareVersion.trim(),
      licenseType,
      licenseKey: licenseKey.trim() || 'OPEN-SOURCE / NO-KEY',
      numberOfLicenses: seats,
      installationDate: installationDate || todayDate(),
      expirationDate: expirationDate.trim() || null,
      assignedComputer: assignedComputer.trim() || null,
      assignedEmployee: assignedEmployee.trim() || null,
      status,
      dateCreated:
        mode === 'edit' && initialLicense ? initialLicense.dateCreated : now,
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
      aria-labelledby="software-form-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div>
            <h2
              id="software-form-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {mode === 'create'
                ? 'Add Software & License Record'
                : `Edit License · ${initialLicense?.softwareName}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              License keys are masked in standard views and restricted to privileged administrators.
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
          id="software-license-form"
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
              <label htmlFor="sw-name" className={labelClass}>
                Software Name *
              </label>
              <input
                id="sw-name"
                type="text"
                required
                value={softwareName}
                onChange={(e) => setSoftwareName(e.target.value)}
                placeholder="e.g., Microsoft 365 Apps for Enterprise"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="sw-version" className={labelClass}>
                Software Version *
              </label>
              <input
                id="sw-version"
                type="text"
                required
                value={softwareVersion}
                onChange={(e) => setSoftwareVersion(e.target.value)}
                placeholder="e.g., v2410 / 2026"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="sw-type" className={labelClass}>
                License Type *
              </label>
              <select
                id="sw-type"
                value={licenseType}
                onChange={(e) => setLicenseType(e.target.value as LicenseType)}
                className={inputClass}
              >
                {LICENSE_TYPES.map((lt) => (
                  <option key={lt} value={lt}>
                    {lt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sw-seats" className={labelClass}>
                Number of Licenses (Seats) *
              </label>
              <input
                id="sw-seats"
                type="number"
                min="1"
                step="1"
                required
                value={numberOfLicenses}
                onChange={(e) => setNumberOfLicenses(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="sw-key" className={labelClass}>
                License Key (Restricted Access)
              </label>
              <input
                id="sw-key"
                type="text"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="sw-install" className={labelClass}>
                Installation Date *
              </label>
              <input
                id="sw-install"
                type="date"
                required
                value={installationDate}
                onChange={(e) => setInstallationDate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="sw-expire" className={labelClass}>
                Expiration Date (blank for Perpetual)
              </label>
              <input
                id="sw-expire"
                type="date"
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="sw-computer" className={labelClass}>
                Assigned Computer / Host
              </label>
              <select
                id="sw-computer"
                value={assignedComputer}
                onChange={(e) => setAssignedComputer(e.target.value)}
                className={inputClass}
              >
                <option value="">Unassigned / Pool License</option>
                {computerOptions.map((comp) => (
                  <option key={comp} value={comp}>
                    {comp}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sw-employee" className={labelClass}>
                Assigned Employee
              </label>
              <select
                id="sw-employee"
                value={assignedEmployee}
                onChange={(e) => setAssignedEmployee(e.target.value)}
                className={inputClass}
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.fullName}>
                    {emp.fullName} ({emp.employeeCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sw-status" className={labelClass}>
                License Status *
              </label>
              <select
                id="sw-status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as SoftwareLicenseStatus)
                }
                className={inputClass}
              >
                {SOFTWARE_LICENSE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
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
            form="software-license-form"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md whitespace-nowrap shrink-0"
          >
            {mode === 'create'
              ? 'Save Software License'
              : 'Update Software License'}
          </button>
        </div>
      </div>
    </div>
  );
}
