import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Cpu,
  Download,
  FileText,
  HardDrive,
  MemoryStick,
  Monitor,
  Pencil,
  QrCode,
  X,
} from 'lucide-react';
import { AssetRecord } from '../types/inventory';

interface AssetDetailsModalProps {
  asset: AssetRecord;
  onClose: () => void;
  onEdit: (asset: AssetRecord) => void;
}

type DetailTabId = 'overview' | 'specs';

function getWarrantyLifecycleInfo(
  purchaseDate: string,
  warrantyExpiration: string
): {
  statusLabel: string;
  toneClass: string;
  ageLabel: string;
} {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);

  let ageLabel = 'N/A';
  if (purchaseDate && !Number.isNaN(Date.parse(purchaseDate))) {
    const start = new Date(purchaseDate);
    const months =
      (now.getFullYear() - start.getFullYear()) * 12 +
      (now.getMonth() - start.getMonth());
    if (months < 0) {
      ageLabel = 'Newly Procured';
    } else if (months < 12) {
      ageLabel = `${months} mo${months === 1 ? '' : 's'} in service`;
    } else {
      const years = Math.floor(months / 12);
      const remMonths = months % 12;
      ageLabel =
        remMonths > 0
          ? `${years}y ${remMonths}m in service`
          : `${years} yr${years === 1 ? '' : 's'} in service`;
    }
  }

  if (!warrantyExpiration || warrantyExpiration === 'N/A') {
    return {
      statusLabel: 'No Warranty Recorded',
      toneClass: 'text-slate-600 dark:text-slate-400',
      ageLabel,
    };
  }

  if (warrantyExpiration < todayIso) {
    return {
      statusLabel: 'Warranty Expired',
      toneClass: 'text-rose-700 dark:text-rose-400',
      ageLabel,
    };
  }

  const expTime = Date.parse(warrantyExpiration);
  const diffDays = Math.ceil((expTime - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 90) {
    return {
      statusLabel: `Expiring in ${diffDays}d`,
      toneClass: 'text-amber-700 dark:text-amber-400',
      ageLabel,
    };
  }

  return {
    statusLabel: 'Active Coverage',
    toneClass: 'text-emerald-700 dark:text-emerald-400',
    ageLabel,
  };
}

export function AssetDetailsModal({
  asset,
  onClose,
  onEdit,
}: AssetDetailsModalProps) {
  const [activeTab, setActiveTab] = useState<DetailTabId>('overview');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab('overview');
  }, [asset.id]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(asset.assetTag, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [asset.assetTag]);

  const lifecycle = useMemo(
    () =>
      getWarrantyLifecycleInfo(asset.purchaseDate, asset.warrantyExpiration),
    [asset.purchaseDate, asset.warrantyExpiration]
  );

  const overviewFields: { label: string; value: string; mono?: boolean }[] = [
    { label: 'Asset ID', value: `#${asset.id}`, mono: true },
    { label: 'Asset Tag Number', value: asset.assetTag, mono: true },
    { label: 'Asset Name', value: asset.assetName },
    { label: 'Category', value: asset.category },
    { label: 'Brand', value: asset.brand },
    { label: 'Model', value: asset.model },
    { label: 'Serial Number', value: asset.serialNumber, mono: true },
    { label: 'Purchase Date', value: asset.purchaseDate, mono: true },
    {
      label: 'Purchase Cost',
      value: `₱${asset.purchaseCost.toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      mono: true,
    },
    { label: 'Supplier', value: asset.supplier },
    {
      label: 'Warranty Expiration',
      value: asset.warrantyExpiration,
      mono: true,
    },
    { label: 'Department', value: asset.department },
    { label: 'Branch / Office', value: asset.branch },
    {
      label: 'Assigned Employee',
      value: asset.assignedEmployee ?? 'Unassigned',
    },
    { label: 'Asset Status', value: asset.status },
    { label: 'Asset Condition', value: asset.condition },
    { label: 'Date Created', value: asset.dateCreated, mono: true },
    { label: 'Last Updated', value: asset.lastUpdated, mono: true },
  ];

  const coreHardwareSpecs = [
    {
      id: 'processor',
      label: 'Processor',
      value: asset.processor || 'N/A',
      icon: Cpu,
    },
    {
      id: 'ram',
      label: 'RAM',
      value: asset.ram || 'N/A',
      icon: MemoryStick,
    },
    {
      id: 'storage',
      label: 'Storage',
      value: asset.storageCapacity || 'N/A',
      icon: HardDrive,
    },
    {
      id: 'gpu',
      label: 'GPU',
      value: asset.gpu || 'N/A',
      icon: Monitor,
    },
  ];

  const environmentFields: { label: string; value: string; mono?: boolean }[] =
    [
      { label: 'Motherboard', value: asset.motherboard || 'N/A' },
      { label: 'Operating System', value: asset.operatingSystem || 'N/A' },
      {
        label: 'Microsoft Office Version',
        value: asset.officeVersion || 'N/A',
      },
      {
        label: 'Computer Name / Hostname',
        value: asset.hostname || 'N/A',
        mono: true,
      },
      { label: 'IP Address', value: asset.ipAddress || 'N/A', mono: true },
      { label: 'MAC Address', value: asset.macAddress || 'N/A', mono: true },
    ];

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${asset.assetTag}-qr.png`;
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="asset-details-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div className="min-w-0">
            <h2
              id="asset-details-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
            >
              {asset.assetName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono truncate">
              {asset.assetTag} · {asset.category} · {asset.status}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(asset)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md whitespace-nowrap shrink-0 transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Asset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Modal Tab Navigation */}
        <div
          role="tablist"
          aria-label="Asset detail sections"
          className="px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-6 shrink-0"
        >
          <button
            type="button"
            role="tab"
            id="tab-asset-overview"
            aria-selected={activeTab === 'overview'}
            aria-controls="panel-asset-overview"
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center gap-1.5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'overview'
                ? 'border-[#16325B] dark:border-sky-400 text-[#16325B] dark:text-sky-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-asset-specs"
            aria-selected={activeTab === 'specs'}
            aria-controls="panel-asset-specs"
            onClick={() => setActiveTab('specs')}
            className={`inline-flex items-center gap-1.5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'specs'
                ? 'border-[#16325B] dark:border-sky-400 text-[#16325B] dark:text-sky-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>Technical Specifications</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'overview' ? (
            <div
              role="tabpanel"
              id="panel-asset-overview"
              aria-labelledby="tab-asset-overview"
              className="space-y-5"
            >
              {/* Asset Tag QR Code Label */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40">
                <div className="flex items-center gap-4">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR code for ${asset.assetTag}`}
                      className="h-20 w-20 rounded border border-slate-200 bg-white p-1 shrink-0"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center shrink-0">
                      <QrCode className="h-8 w-8 text-slate-400" />
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Asset Tag QR Label
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Encodes{' '}
                      <span className="font-mono font-semibold text-[#16325B] dark:text-sky-400">
                        {asset.assetTag}
                      </span>{' '}
                      for quick lookup via the Assets QR Scanner.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={!qrDataUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md disabled:opacity-40 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download QR PNG</span>
                </button>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
                {overviewFields.map((f) => (
                  <div
                    key={f.label}
                    className="border-b border-slate-100 dark:border-slate-800 pb-2.5"
                  >
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {f.label}
                    </dt>
                    <dd
                      className={`text-xs font-medium text-slate-900 dark:text-slate-100 mt-1 break-words ${
                        f.mono ? 'font-mono tabular-nums' : ''
                      }`}
                    >
                      {f.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Remarks
                </div>
                <p className="text-xs text-slate-800 dark:text-slate-200 mt-1 leading-relaxed">
                  {asset.remarks || 'No remarks recorded.'}
                </p>
              </div>
            </div>
          ) : (
            <div
              role="tabpanel"
              id="panel-asset-specs"
              aria-labelledby="tab-asset-specs"
              className="space-y-6"
            >
              {/* Core Hardware Specifications Grid: Processor, RAM, Storage, GPU */}
              <section className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Core Hardware Components
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Primary compute, memory, storage, and graphics profile for hardware lifecycle planning.
                    </p>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    <span className={`font-semibold ${lifecycle.toneClass}`}>
                      {lifecycle.statusLabel}
                    </span>
                    <span className="mx-1.5 text-slate-300 dark:text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">
                      {lifecycle.ageLabel}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {coreHardwareSpecs.map((spec) => {
                    const Icon = spec.icon;
                    const isUnset = !spec.value || spec.value === 'N/A';
                    return (
                      <div
                        key={spec.id}
                        className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {spec.label}
                          </span>
                          <Icon
                            className="h-4 w-4 text-[#16325B] dark:text-sky-400 shrink-0"
                            aria-hidden="true"
                          />
                        </div>
                        <div
                          className={`text-sm font-semibold mt-1.5 break-words ${
                            isUnset
                              ? 'text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {spec.value}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* System, Board & Network Configuration */}
              <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-5">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  System Board, Software &amp; Network Configuration
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
                  {environmentFields.map((f) => (
                    <div
                      key={f.label}
                      className="border-b border-slate-100 dark:border-slate-800 pb-2.5"
                    >
                      <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {f.label}
                      </dt>
                      <dd
                        className={`text-xs font-medium text-slate-900 dark:text-slate-100 mt-1 break-words ${
                          f.mono ? 'font-mono tabular-nums' : ''
                        }`}
                      >
                        {f.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              {/* Hardware Lifecycle Timeline Summary */}
              <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-5">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Hardware Lifecycle Summary
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-4 gap-x-6 gap-y-4">
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Purchase Date
                    </dt>
                    <dd className="text-xs font-mono font-medium text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                      {asset.purchaseDate}
                    </dd>
                  </div>
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Warranty Expiration
                    </dt>
                    <dd className="text-xs font-mono font-medium text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                      {asset.warrantyExpiration}
                    </dd>
                  </div>
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Asset Condition
                    </dt>
                    <dd className="text-xs font-medium text-slate-900 dark:text-slate-100 mt-1">
                      {asset.condition}
                    </dd>
                  </div>
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Lifecycle Status
                    </dt>
                    <dd className={`text-xs font-semibold mt-1 ${lifecycle.toneClass}`}>
                      {lifecycle.statusLabel}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
