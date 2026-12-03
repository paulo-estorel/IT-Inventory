import { useState } from 'react';
import { X } from 'lucide-react';
import {
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
  EMPLOYMENT_STATUSES,
  normalizeBranchName,
  normalizeDepartmentName,
} from '../data/dashboardSampleData';
import { EmployeeRecord, EmploymentStatus } from '../types/inventory';

interface EmployeeFormModalProps {
  mode: 'create' | 'edit';
  initialEmployee?: EmployeeRecord | null;
  existingEmployees: EmployeeRecord[];
  onClose: () => void;
  onSave: (employee: EmployeeRecord) => void;
}

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function suggestEmployeeCode(existingEmployees: EmployeeRecord[]): string {
  const numericCodes = existingEmployees
    .map((e) => {
      const m = e.employeeCode.match(/\d+/);
      return m ? Number(m[0]) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const nextNum =
    numericCodes.length > 0 ? Math.max(...numericCodes) + 1 : 1001;
  return `EMP-${String(nextNum).padStart(4, '0')}`;
}

export function EmployeeFormModal({
  mode,
  initialEmployee,
  existingEmployees,
  onClose,
  onSave,
}: EmployeeFormModalProps) {
  const nextId =
    existingEmployees.length > 0
      ? Math.max(...existingEmployees.map((e) => e.id)) + 1
      : 1;

  const [employeeCode, setEmployeeCode] = useState(
    initialEmployee?.employeeCode ?? suggestEmployeeCode(existingEmployees)
  );
  const [fullName, setFullName] = useState(initialEmployee?.fullName ?? '');
  const [department, setDepartment] = useState(
    initialEmployee?.department
      ? normalizeDepartmentName(initialEmployee.department)
      : COMPANY_DEPARTMENTS[0]
  );
  const [position, setPosition] = useState(initialEmployee?.position ?? '');
  const [branch, setBranch] = useState(
    initialEmployee?.branch
      ? normalizeBranchName(initialEmployee.branch)
      : COMPANY_BRANCHES[0]
  );
  const [contactNumber, setContactNumber] = useState(
    initialEmployee?.contactNumber ?? ''
  );
  const [companyEmail, setCompanyEmail] = useState(
    initialEmployee?.companyEmail ?? ''
  );
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus>(
    initialEmployee?.employmentStatus ?? 'Active'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedCode = employeeCode.trim().toUpperCase();
    const trimmedName = fullName.trim();
    const trimmedPosition = position.trim();
    const trimmedEmail = companyEmail.trim().toLowerCase();

    if (!trimmedCode || !trimmedName || !trimmedPosition || !trimmedEmail) {
      setErrorMsg(
        'Employee ID, Full Name, Position, and Company Email are required.'
      );
      return;
    }

    const duplicateCode = existingEmployees.find(
      (emp) =>
        emp.employeeCode.toUpperCase() === trimmedCode &&
        (mode === 'create' || emp.id !== initialEmployee?.id)
    );
    if (duplicateCode) {
      setErrorMsg(
        `Employee ID "${trimmedCode}" is already assigned to ${duplicateCode.fullName}.`
      );
      return;
    }

    const duplicateEmail = existingEmployees.find(
      (emp) =>
        emp.companyEmail.toLowerCase() === trimmedEmail &&
        (mode === 'create' || emp.id !== initialEmployee?.id)
    );
    if (duplicateEmail) {
      setErrorMsg(
        `Company email "${trimmedEmail}" is already registered to ${duplicateEmail.fullName}.`
      );
      return;
    }

    const now = nowTimestamp();
    const record: EmployeeRecord = {
      id: mode === 'edit' && initialEmployee ? initialEmployee.id : nextId,
      employeeCode: trimmedCode,
      fullName: trimmedName,
      department,
      position: trimmedPosition,
      branch,
      contactNumber: contactNumber.trim() || 'N/A',
      companyEmail: trimmedEmail,
      employmentStatus,
      dateCreated:
        mode === 'edit' && initialEmployee ? initialEmployee.dateCreated : now,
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
      aria-labelledby="employee-form-modal-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div>
            <h2
              id="employee-form-modal-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {mode === 'create'
                ? 'Add New Employee'
                : `Edit Employee · ${initialEmployee?.employeeCode}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Personnel profile for department & branch asset accountability.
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
          id="employee-record-form"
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
              <label htmlFor="emp-code" className={labelClass}>
                Employee ID *
              </label>
              <input
                id="emp-code"
                type="text"
                required
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                placeholder="EMP-1095"
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="emp-status" className={labelClass}>
                Employment Status *
              </label>
              <select
                id="emp-status"
                value={employmentStatus}
                onChange={(e) =>
                  setEmploymentStatus(e.target.value as EmploymentStatus)
                }
                className={inputClass}
              >
                {EMPLOYMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="emp-name" className={labelClass}>
                Full Name *
              </label>
              <input
                id="emp-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Jordan Mercado"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="emp-department" className={labelClass}>
                Department *
              </label>
              <select
                id="emp-department"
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
              <label htmlFor="emp-branch" className={labelClass}>
                Branch / Office *
              </label>
              <select
                id="emp-branch"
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

            <div className="sm:col-span-2">
              <label htmlFor="emp-position" className={labelClass}>
                Position / Job Title *
              </label>
              <input
                id="emp-position"
                type="text"
                required
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="e.g., Software Developer"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="emp-email" className={labelClass}>
                Company Email *
              </label>
              <input
                id="emp-email"
                type="email"
                required
                value={companyEmail}
                onChange={(e) => setCompanyEmail(e.target.value)}
                placeholder="name@company-it.com"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="emp-contact" className={labelClass}>
                Contact Number
              </label>
              <input
                id="emp-contact"
                type="text"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="+63 917 000 0000"
                className={`${inputClass} font-mono`}
              />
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
            form="employee-record-form"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md whitespace-nowrap shrink-0"
          >
            {mode === 'create' ? 'Save Employee' : 'Update Employee'}
          </button>
        </div>
      </div>
    </div>
  );
}
