import { useState } from 'react';
import { X } from 'lucide-react';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  ASSET_STATUSES,
  COMPANY_BRANCHES,
  COMPANY_DEPARTMENTS,
  normalizeBranchName,
  normalizeDepartmentName,
} from '../data/dashboardSampleData';
import {
  AssetCategory,
  AssetCondition,
  AssetRecord,
  AssetStatus,
  EmployeeRecord,
} from '../types/inventory';

interface AssetFormModalProps {
  mode: 'create' | 'edit';
  initialAsset?: AssetRecord | null;
  existingAssets: AssetRecord[];
  employees: EmployeeRecord[];
  onClose: () => void;
  onSave: (asset: AssetRecord) => void;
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

function suggestAssetTag(
  category: AssetCategory,
  existingAssets: AssetRecord[]
): string {
  const prefixMap: Record<AssetCategory, string> = {
    'System Unit': 'DSK',
    Laptops: 'LPT',
    Printers: 'PRT',
    Scanners: 'SCN',
    Monitors: 'MON',
    Keyboards: 'KBD',
    Mouse: 'MSE',
    Routers: 'RTR',
    Switches: 'SWT',
    Servers: 'SRV',
    'CCTV Equipment': 'CCTV',
    UPS: 'UPS',
    AVR: 'AVR',
    'Other IT Equipment': 'OTH',
  };
  const code = prefixMap[category] ?? 'AST';
  const year = new Date().getFullYear();
  const nextNum = existingAssets.length + 101;
  return `IT-${code}-${year}-${String(nextNum).padStart(3, '0')}`;
}

export function AssetFormModal({
  mode,
  initialAsset,
  existingAssets,
  employees,
  onClose,
  onSave,
}: AssetFormModalProps) {
  const nextId =
    existingAssets.length > 0
      ? Math.max(...existingAssets.map((a) => a.id)) + 1
      : 1001;

  const [assetTag, setAssetTag] = useState(
    initialAsset?.assetTag ?? suggestAssetTag('Laptops', existingAssets)
  );
  const [assetName, setAssetName] = useState(initialAsset?.assetName ?? '');
  const [category, setCategory] = useState<AssetCategory>(
    initialAsset?.category ?? 'Laptops'
  );
  const [brand, setBrand] = useState(initialAsset?.brand ?? '');
  const [model, setModel] = useState(initialAsset?.model ?? '');
  const [serialNumber, setSerialNumber] = useState(
    initialAsset?.serialNumber ?? ''
  );

  const [hostname, setHostname] = useState(initialAsset?.hostname ?? '');
  const [processor, setProcessor] = useState(initialAsset?.processor ?? '');
  const [motherboard, setMotherboard] = useState(
    initialAsset?.motherboard ?? ''
  );
  const [ram, setRam] = useState(initialAsset?.ram ?? '');
  const [storageCapacity, setStorageCapacity] = useState(
    initialAsset?.storageCapacity ?? ''
  );
  const [gpu, setGpu] = useState(initialAsset?.gpu ?? '');
  const [operatingSystem, setOperatingSystem] = useState(
    initialAsset?.operatingSystem ?? ''
  );
  const [officeVersion, setOfficeVersion] = useState(
    initialAsset?.officeVersion ?? ''
  );

  const [ipAddress, setIpAddress] = useState(initialAsset?.ipAddress ?? '');
  const [macAddress, setMacAddress] = useState(initialAsset?.macAddress ?? '');

  const [purchaseDate, setPurchaseDate] = useState(
    initialAsset?.purchaseDate ?? todayDate()
  );
  const [purchaseCost, setPurchaseCost] = useState(
    initialAsset ? String(initialAsset.purchaseCost) : '0'
  );
  const [supplier, setSupplier] = useState(initialAsset?.supplier ?? '');
  const [warrantyExpiration, setWarrantyExpiration] = useState(
    initialAsset?.warrantyExpiration ?? ''
  );

  const [department, setDepartment] = useState(
    initialAsset?.department
      ? normalizeDepartmentName(initialAsset.department)
      : COMPANY_DEPARTMENTS[0]
  );
  const [branch, setBranch] = useState(
    initialAsset?.branch
      ? normalizeBranchName(initialAsset.branch)
      : COMPANY_BRANCHES[0]
  );
  const [assignedEmployee, setAssignedEmployee] = useState(
    initialAsset?.assignedEmployee ?? ''
  );
  const [status, setStatus] = useState<AssetStatus>(
    initialAsset?.status ?? 'Available'
  );
  const [condition, setCondition] = useState<AssetCondition>(
    initialAsset?.condition ?? 'Excellent'
  );
  const [remarks, setRemarks] = useState(initialAsset?.remarks ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCategoryChange = (nextCategory: AssetCategory) => {
    setCategory(nextCategory);
    if (mode === 'create') {
      setAssetTag(suggestAssetTag(nextCategory, existingAssets));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTag = assetTag.trim().toUpperCase();
    const trimmedName = assetName.trim();
    const trimmedSerial = serialNumber.trim();

    if (!trimmedTag || !trimmedName || !trimmedSerial) {
      setErrorMsg(
        'Asset Tag Number, Asset Name, and Serial Number are required.'
      );
      return;
    }

    const duplicateTag = existingAssets.find(
      (a) =>
        a.assetTag.toUpperCase() === trimmedTag &&
        (mode === 'create' || a.id !== initialAsset?.id)
    );
    if (duplicateTag) {
      setErrorMsg(
        `Asset Tag "${trimmedTag}" is already assigned to another record.`
      );
      return;
    }

    const parsedCost = Number(purchaseCost);
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      setErrorMsg('Purchase Cost must be a valid non-negative number.');
      return;
    }

    const now = nowTimestamp();
    const record: AssetRecord = {
      id: mode === 'edit' && initialAsset ? initialAsset.id : nextId,
      assetTag: trimmedTag,
      assetName: trimmedName,
      category,
      brand: brand.trim() || 'Generic',
      model: model.trim() || 'N/A',
      serialNumber: trimmedSerial,
      hostname: hostname.trim() || 'N/A',
      processor: processor.trim() || 'N/A',
      motherboard: motherboard.trim() || 'N/A',
      ram: ram.trim() || 'N/A',
      storageCapacity: storageCapacity.trim() || 'N/A',
      gpu: gpu.trim() || 'N/A',
      operatingSystem: operatingSystem.trim() || 'N/A',
      officeVersion: officeVersion.trim() || 'N/A',
      ipAddress: ipAddress.trim() || 'N/A',
      macAddress: macAddress.trim() || 'N/A',
      purchaseDate: purchaseDate || todayDate(),
      purchaseCost: parsedCost,
      supplier: supplier.trim() || 'N/A',
      warrantyExpiration: warrantyExpiration || purchaseDate || todayDate(),
      department,
      branch,
      assignedEmployee: assignedEmployee.trim() || null,
      status,
      condition,
      remarks: remarks.trim(),
      dateCreated:
        mode === 'edit' && initialAsset ? initialAsset.dateCreated : now,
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
      aria-labelledby="asset-form-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        {/* Sticky Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div>
            <h2
              id="asset-form-modal-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {mode === 'create'
                ? 'Register New IT Asset'
                : `Edit Asset · ${initialAsset?.assetTag}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Asset ID:{' '}
              <span className="font-mono font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                #{mode === 'edit' && initialAsset ? initialAsset.id : nextId}
              </span>{' '}
              (auto-generated)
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

        {/* Scrollable Form Body */}
        <form
          id="asset-record-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 space-y-6"
        >
          {errorMsg && (
            <div
              role="alert"
              className="p-3 text-xs font-medium text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-md"
            >
              {errorMsg}
            </div>
          )}

          {/* Section 1: Core Identity */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold text-[#16325B] dark:text-sky-400 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
              1. Core Asset Identity
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="asset-category" className={labelClass}>
                  Category *
                </label>
                <select
                  id="asset-category"
                  value={category}
                  onChange={(e) =>
                    handleCategoryChange(e.target.value as AssetCategory)
                  }
                  className={inputClass}
                >
                  {ASSET_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="asset-tag" className={labelClass}>
                  Asset Tag Number *
                </label>
                <input
                  id="asset-tag"
                  type="text"
                  required
                  value={assetTag}
                  onChange={(e) => setAssetTag(e.target.value)}
                  placeholder="IT-LPT-2026-101"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="asset-serial" className={labelClass}>
                  Serial Number *
                </label>
                <input
                  id="asset-serial"
                  type="text"
                  required
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="SN-8849201"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="asset-name" className={labelClass}>
                  Asset Name *
                </label>
                <input
                  id="asset-name"
                  type="text"
                  required
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder="e.g., ThinkPad X1 Carbon Gen 12"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-brand" className={labelClass}>
                  Brand
                </label>
                <input
                  id="asset-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Dell, Lenovo, HP, Cisco..."
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-model" className={labelClass}>
                  Model
                </label>
                <input
                  id="asset-model"
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Model code"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-hostname" className={labelClass}>
                  Computer Name / Hostname
                </label>
                <input
                  id="asset-hostname"
                  type="text"
                  value={hostname}
                  onChange={(e) => setHostname(e.target.value)}
                  placeholder="CORP-HQ-WS01"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </fieldset>

          {/* Section 2: Hardware & Software Specifications */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold text-[#16325B] dark:text-sky-400 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
              2. Hardware, OS & Network Configuration
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="asset-cpu" className={labelClass}>
                  Processor
                </label>
                <input
                  id="asset-cpu"
                  type="text"
                  value={processor}
                  onChange={(e) => setProcessor(e.target.value)}
                  placeholder="Intel Core i7 / Apple M4"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-motherboard" className={labelClass}>
                  Motherboard
                </label>
                <input
                  id="asset-motherboard"
                  type="text"
                  value={motherboard}
                  onChange={(e) => setMotherboard(e.target.value)}
                  placeholder="ASUS Prime B760M / Dell OEM"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-ram" className={labelClass}>
                  RAM
                </label>
                <input
                  id="asset-ram"
                  type="text"
                  value={ram}
                  onChange={(e) => setRam(e.target.value)}
                  placeholder="16 GB DDR5"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-storage" className={labelClass}>
                  Storage Capacity
                </label>
                <input
                  id="asset-storage"
                  type="text"
                  value={storageCapacity}
                  onChange={(e) => setStorageCapacity(e.target.value)}
                  placeholder="512 GB NVMe SSD"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-gpu" className={labelClass}>
                  GPU / Graphics
                </label>
                <input
                  id="asset-gpu"
                  type="text"
                  value={gpu}
                  onChange={(e) => setGpu(e.target.value)}
                  placeholder="Intel UHD 770 / NVIDIA RTX"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-os" className={labelClass}>
                  Operating System
                </label>
                <input
                  id="asset-os"
                  type="text"
                  value={operatingSystem}
                  onChange={(e) => setOperatingSystem(e.target.value)}
                  placeholder="Windows 11 Pro / macOS"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-office" className={labelClass}>
                  Microsoft Office Version
                </label>
                <input
                  id="asset-office"
                  type="text"
                  value={officeVersion}
                  onChange={(e) => setOfficeVersion(e.target.value)}
                  placeholder="Microsoft 365 / LTSC 2024"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-ip" className={labelClass}>
                  IP Address
                </label>
                <input
                  id="asset-ip"
                  type="text"
                  value={ipAddress}
                  onChange={(e) => setIpAddress(e.target.value)}
                  placeholder="10.20.14.101"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="asset-mac" className={labelClass}>
                  MAC Address
                </label>
                <input
                  id="asset-mac"
                  type="text"
                  value={macAddress}
                  onChange={(e) => setMacAddress(e.target.value)}
                  placeholder="54:E1:AD:8B:41:09"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </fieldset>

          {/* Section 3: Procurement & Warranty */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold text-[#16325B] dark:text-sky-400 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
              3. Procurement & Warranty
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
              <div className="sm:col-span-2">
                <label htmlFor="asset-supplier" className={labelClass}>
                  Supplier
                </label>
                <input
                  id="asset-supplier"
                  type="text"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="Enter supplier or vendor name..."
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="asset-cost" className={labelClass}>
                  Purchase Cost (PHP)
                </label>
                <input
                  id="asset-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={purchaseCost}
                  onChange={(e) => setPurchaseCost(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="asset-purchase-date" className={labelClass}>
                  Purchase Date
                </label>
                <input
                  id="asset-purchase-date"
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="asset-warranty" className={labelClass}>
                  Warranty Expiration
                </label>
                <input
                  id="asset-warranty"
                  type="date"
                  value={warrantyExpiration}
                  onChange={(e) => setWarrantyExpiration(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </fieldset>

          {/* Section 4: Assignment & Status */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-semibold text-[#16325B] dark:text-sky-400 border-b border-slate-200 dark:border-slate-800 pb-1.5 w-full">
              4. Location, Assignment & Condition
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="asset-department" className={labelClass}>
                  Department *
                </label>
                <select
                  id="asset-department"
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
                <label htmlFor="asset-branch" className={labelClass}>
                  Branch / Office *
                </label>
                <select
                  id="asset-branch"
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
              <div>
                <label htmlFor="asset-employee" className={labelClass}>
                  Assigned Employee
                </label>
                <select
                  id="asset-employee"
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
                <label htmlFor="asset-status" className={labelClass}>
                  Asset Status *
                </label>
                <select
                  id="asset-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AssetStatus)}
                  className={inputClass}
                >
                  {ASSET_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="asset-condition" className={labelClass}>
                  Asset Condition *
                </label>
                <select
                  id="asset-condition"
                  value={condition}
                  onChange={(e) =>
                    setCondition(e.target.value as AssetCondition)
                  }
                  className={inputClass}
                >
                  {ASSET_CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="asset-remarks" className={labelClass}>
                  Remarks
                </label>
                <textarea
                  id="asset-remarks"
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Deployment notes, accessories included, or inspection remarks..."
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
                />
              </div>
            </div>
          </fieldset>
        </form>

        {/* Sticky Modal Footer */}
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
            form="asset-record-form"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md whitespace-nowrap shrink-0"
          >
            {mode === 'create' ? 'Save Asset Record' : 'Update Asset Record'}
          </button>
        </div>
      </div>
    </div>
  );
}
