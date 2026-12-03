import { Printer, X } from 'lucide-react';
import {
  AssetRecord,
  AssetReturnRecord,
  AssignmentRecord,
} from '../types/inventory';

interface AssetAcknowledgmentSheetProps {
  assignment: AssignmentRecord;
  asset?: AssetRecord;
  returnRecord?: AssetReturnRecord;
}

export function AssetAcknowledgmentSheet({
  assignment,
  asset,
  returnRecord,
}: AssetAcknowledgmentSheetProps) {
  const printedAt = new Date().toISOString().slice(0, 10);

  return (
    <div className="bg-white text-slate-900 p-6 sm:p-8 border border-slate-200 print:border-0 print:p-0 space-y-6">
      {/* Corporate Document Header */}
      <div className="border-b-2 border-[#0B192C] pb-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-wider text-[#16325B]">
            IT INVENTORY MANAGEMENT SYSTEM
          </div>
          <h1 className="font-display text-xl font-bold text-[#0B192C] mt-1">
            Asset Issuance &amp; Custody Acknowledgment Form
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Official equipment accountability record for branch &amp; department custody sign-off.
          </p>
        </div>
        <div className="sm:text-right font-mono text-[11px] text-slate-700 space-y-0.5 tabular-nums">
          <div className="font-bold text-[#0B192C] text-xs">
            Ref: {assignment.assignmentCode}
          </div>
          <div>Status: {assignment.status ?? 'Active'}</div>
          <div>Date Issued: {assignment.dateIssued}</div>
          <div>Printed: {printedAt}</div>
        </div>
      </div>

      {/* Section 1: Custodian Details */}
      <div>
        <h2 className="text-xs font-bold tracking-wide text-[#16325B] border-b border-slate-200 pb-1.5 mb-3">
          1. Employee Custodian Information
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-xs">
          <div>
            <div className="text-[11px] text-slate-500">Employee Name</div>
            <div className="font-semibold text-slate-900 mt-0.5">
              {assignment.employeeName}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Employee ID</div>
            <div className="font-mono font-semibold text-slate-900 mt-0.5">
              {assignment.employeeId}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Department</div>
            <div className="font-semibold text-slate-900 mt-0.5">
              {assignment.department}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Branch / Office</div>
            <div className="font-semibold text-slate-900 mt-0.5">
              {assignment.branch}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Issued By (IT)</div>
            <div className="font-semibold text-slate-900 mt-0.5">
              {assignment.issuedBy}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Issuance Date</div>
            <div className="font-mono font-semibold text-slate-900 mt-0.5">
              {assignment.dateIssued}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Equipment Details */}
      <div>
        <h2 className="text-xs font-bold tracking-wide text-[#16325B] border-b border-slate-200 pb-1.5 mb-3">
          2. Assigned IT Equipment Specifications
        </h2>
        <table className="w-full text-left border-collapse border border-slate-300 text-xs">
          <thead>
            <tr className="bg-slate-100 text-[11px] font-semibold text-slate-700 border-b border-slate-300">
              <th className="py-2 px-3 border-r border-slate-300">Asset Tag</th>
              <th className="py-2 px-3 border-r border-slate-300">
                Equipment Name &amp; Model
              </th>
              <th className="py-2 px-3 border-r border-slate-300">Category</th>
              <th className="py-2 px-3 border-r border-slate-300">
                Serial Number
              </th>
              <th className="py-2 px-3">Condition at Issue</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="py-2.5 px-3 font-mono font-semibold text-[#16325B] border-r border-slate-300 whitespace-nowrap">
                {assignment.assetTag}
              </td>
              <td className="py-2.5 px-3 border-r border-slate-300">
                <div className="font-semibold text-slate-900">
                  {assignment.assetName}
                </div>
                {asset && (
                  <div className="text-[11px] text-slate-600">
                    {asset.brand} {asset.model}
                    {asset.processor && asset.processor !== 'N/A'
                      ? ` · ${asset.processor}`
                      : ''}
                    {asset.ram && asset.ram !== 'N/A' ? ` · ${asset.ram}` : ''}
                  </div>
                )}
              </td>
              <td className="py-2.5 px-3 border-r border-slate-300 whitespace-nowrap">
                {assignment.category}
              </td>
              <td className="py-2.5 px-3 font-mono border-r border-slate-300 whitespace-nowrap">
                {assignment.serialNumber ?? asset?.serialNumber ?? 'N/A'}
              </td>
              <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                {assignment.conditionAtIssue}
              </td>
            </tr>
          </tbody>
        </table>
        <div className="mt-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 p-3">
          <span className="font-semibold text-slate-900">
            Issuance Condition &amp; Accessory Notes:{' '}
          </span>
          {assignment.issuanceNotes ||
            'Standard IT hardware inspection completed prior to handoff.'}
        </div>
      </div>

      {/* Section 3: Return Inspection (when returned) */}
      {returnRecord && (
        <div>
          <h2 className="text-xs font-bold tracking-wide text-[#16325B] border-b border-slate-200 pb-1.5 mb-3">
            3. Equipment Return &amp; Inspection Verification
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-slate-50 border border-slate-200 p-3.5">
            <div>
              <div className="text-[11px] text-slate-500">Return Reference</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {returnRecord.returnCode}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Return Date</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {returnRecord.returnDate}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Return Condition</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {returnRecord.returnCondition}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">
                Restored Stock Status
              </div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {returnRecord.restoredStatus}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-4">
              <div className="text-[11px] text-slate-500">
                Inspected By: {returnRecord.receivedBy}
              </div>
              <div className="text-slate-800 mt-1">
                {returnRecord.inspectionNotes}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 4: Accountability Clause */}
      <div className="text-[11px] text-slate-700 leading-relaxed border-t border-slate-200 pt-3">
        <span className="font-semibold text-slate-900">
          Custody &amp; Accountability Agreement:{' '}
        </span>
        I acknowledge receipt of the company IT equipment specified above in the stated condition. I agree to use the equipment solely for authorized business operations, safeguard it against loss or unauthorized modification, report hardware faults promptly to the IT Department, and return all issued equipment and accessories upon reassignment, branch transfer, or separation from the company.
      </div>

      {/* Section 5: Physical Sign-off Lines */}
      <div
        className={`grid grid-cols-1 ${
          returnRecord ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
        } gap-8 pt-6`}
      >
        <div>
          <div className="border-b border-slate-800 h-8" />
          <div className="text-xs font-semibold text-slate-900 mt-1.5">
            {assignment.employeeName}
          </div>
          <div className="text-[11px] text-slate-500">
            Employee Custodian Signature &amp; Date
          </div>
        </div>

        <div>
          <div className="border-b border-slate-800 h-8" />
          <div className="text-xs font-semibold text-slate-900 mt-1.5">
            {assignment.issuedBy}
          </div>
          <div className="text-[11px] text-slate-500">
            Issued By (IT Custodian) Signature &amp; Date
          </div>
        </div>

        {returnRecord && (
          <div>
            <div className="border-b border-slate-800 h-8" />
            <div className="text-xs font-semibold text-slate-900 mt-1.5">
              {returnRecord.receivedBy}
            </div>
            <div className="text-[11px] text-slate-500">
              Return Inspector Signature &amp; Date
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface AssetAcknowledgmentModalProps {
  assignment: AssignmentRecord;
  asset?: AssetRecord;
  returnRecord?: AssetReturnRecord;
  onPrintLogged: () => void;
  onClose: () => void;
}

export function AssetAcknowledgmentModal({
  assignment,
  asset,
  returnRecord,
  onPrintLogged,
  onClose,
}: AssetAcknowledgmentModalProps) {
  const handlePrint = () => {
    onPrintLogged();
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="acknowledgment-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div>
            <h2
              id="acknowledgment-modal-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Printable Asset Acknowledgment Form
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="font-mono">{assignment.assignmentCode}</span> ·{' '}
              {assignment.assetTag} · {assignment.employeeName}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-100 dark:bg-slate-950 p-4 sm:p-6">
          <div className="max-w-3xl mx-auto shadow-sm">
            <AssetAcknowledgmentSheet
              assignment={assignment}
              asset={asset}
              returnRecord={returnRecord}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
