import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  Eye,
  Pencil,
  QrCode,
  RefreshCw,
  Search,
  SwitchCamera,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import { AssetRecord, AssetStatus } from '../types/inventory';

interface QrScannerModalProps {
  assets: AssetRecord[];
  onClose: () => void;
  onViewAsset: (asset: AssetRecord) => void;
  onEditAsset: (asset: AssetRecord) => void;
  onSearchTag: (tag: string) => void;
}

function extractLookupCandidate(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return '';

  // Handle JSON payloads like {"assetTag":"IT-LPT-2026-001"}
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate =
        parsed.assetTag ?? parsed.asset_tag ?? parsed.tag ?? parsed.serialNumber;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim();
      }
    } catch {
      // Fall through to raw string parsing
    }
  }

  // Handle URL payloads like https://.../assets?tag=IT-LPT-2026-001
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const param =
        url.searchParams.get('assetTag') ??
        url.searchParams.get('tag') ??
        url.searchParams.get('code');
      if (param && param.trim()) return param.trim();
      const lastSeg = url.pathname.split('/').filter(Boolean).pop();
      if (lastSeg) return decodeURIComponent(lastSeg).trim();
    } catch {
      // Fall through
    }
  }

  return trimmed;
}

function findMatchingAsset(
  rawScan: string,
  assets: AssetRecord[]
): { candidate: string; asset: AssetRecord | null } {
  const candidate = extractLookupCandidate(rawScan);
  if (!candidate) return { candidate: '', asset: null };

  const normalized = candidate.toLowerCase();
  const exactTagMatch = assets.find(
    (a) => a.assetTag.toLowerCase() === normalized
  );
  if (exactTagMatch) return { candidate, asset: exactTagMatch };

  const serialMatch = assets.find(
    (a) => a.serialNumber.toLowerCase() === normalized
  );
  if (serialMatch) return { candidate, asset: serialMatch };

  const idMatch = normalized.replace(/^#/, '');
  const byId = assets.find((a) => String(a.id) === idMatch);
  if (byId) return { candidate, asset: byId };

  return { candidate, asset: null };
}

function statusBadgeClass(status: AssetStatus): string {
  switch (status) {
    case 'Available':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    case 'Assigned':
      return 'bg-sky-50 text-[#16325B] border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800';
    case 'Under Maintenance':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    case 'Defective':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800';
    case 'Retired':
      return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
}

export function QrScannerModal({
  assets,
  onClose,
  onViewAsset,
  onEditAsset,
  onSearchTag,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sessionIdRef = useRef(0);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );
  const [cameraState, setCameraState] = useState<
    'starting' | 'active' | 'paused' | 'error'
  >('starting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [scanResult, setScanResult] = useState<{
    raw: string;
    candidate: string;
    asset: AssetRecord | null;
  } | null>(null);

  const stopCamera = useCallback(() => {
    sessionIdRef.current += 1;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDecodedValue = useCallback(
    (rawValue: string) => {
      const { candidate, asset } = findMatchingAsset(rawValue, assets);
      stopCamera();
      setCameraState('paused');
      setScanResult({ raw: rawValue, candidate, asset });
    },
    [assets, stopCamera]
  );

  const startScanner = useCallback(async () => {
    stopCamera();
    const sessionId = sessionIdRef.current;
    setScanResult(null);
    setCameraError(null);
    setCameraState('starting');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraState('error');
      setCameraError(
        'Camera access is not available in this browser context. You can upload a QR image or enter an asset tag manually below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (sessionId !== sessionIdRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        return;
      }

      video.srcObject = stream;
      await video.play();
      if (sessionId !== sessionIdRef.current) {
        return;
      }
      setCameraState('active');

      const tick = () => {
        if (sessionId !== sessionIdRef.current) return;
        const v = videoRef.current;
        const canvas = canvasRef.current;
        if (!v || !canvas || !streamRef.current) return;

        if (v.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
          canvas.width = v.videoWidth;
          canvas.height = v.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'attemptBoth',
            });
            if (decoded && decoded.data.trim()) {
              handleDecodedValue(decoded.data);
              return;
            }
          }
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    } catch (err) {
      if (sessionId !== sessionIdRef.current) return;
      const name = err instanceof Error ? err.name : '';
      let message =
        'Unable to access the device camera. Verify camera permissions or use image upload / manual tag lookup.';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        message =
          'Camera permission was denied. Allow camera access in your browser settings, or upload a QR image / enter the asset tag manually.';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        message =
          'No camera device was detected. Upload a QR code image or enter the asset tag manually below.';
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        message =
          'Camera is currently in use by another application. Close other camera apps or use image upload / manual lookup.';
      }
      setCameraState('error');
      setCameraError(message);
    }
  }, [facingMode, handleDecodedValue, stopCamera]);

  useEffect(() => {
    void startScanner();
    return () => {
      stopCamera();
    };
  }, [startScanner, stopCamera]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, stopCamera]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current ?? document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded && decoded.data.trim()) {
          handleDecodedValue(decoded.data);
        } else {
          setCameraError(
            'No readable QR code was found in the uploaded image. Try a clearer image or enter the tag manually.'
          );
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    handleDecodedValue(manualInput);
  };

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-md bg-[#16325B] dark:bg-blue-600 text-white">
              <QrCode className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="qr-scanner-modal-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Scan Asset Tag QR Code
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Point your device camera at an IT asset QR label to look up details and status.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            aria-label="Close QR scanner"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Camera Viewfinder OR Scanned Result */}
          {!scanResult ? (
            <div className="space-y-3">
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`w-full h-full object-cover ${
                    cameraState === 'active' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <canvas ref={canvasRef} className="hidden" />

                {cameraState === 'active' && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-48 h-48 sm:w-56 sm:h-56 border-2 border-sky-400/90 rounded-lg shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] relative">
                      <span className="absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded bg-slate-900/90 text-[11px] font-medium text-sky-300 border border-slate-700">
                        Align QR code inside frame
                      </span>
                    </div>
                  </div>
                )}

                {cameraState === 'starting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 gap-2 p-4 text-center">
                    <Camera className="h-7 w-7 text-sky-400 animate-pulse" />
                    <p className="text-xs font-medium">
                      Initializing device camera...
                    </p>
                  </div>
                )}

                {cameraState === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-200 gap-3 p-6 text-center">
                    <AlertCircle className="h-7 w-7 text-amber-400" />
                    <p className="text-xs max-w-md leading-relaxed text-slate-300">
                      {cameraError}
                    </p>
                    <button
                      type="button"
                      onClick={() => void startScanner()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#16325B] hover:bg-blue-700 rounded-md"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Retry Camera</span>
                    </button>
                  </div>
                )}
              </div>

              {cameraError && cameraState === 'active' && (
                <div
                  role="alert"
                  className="p-2.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300"
                >
                  {cameraError}
                </div>
              )}

              {/* Camera Controls & Image Fallback */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((prev) =>
                        prev === 'environment' ? 'user' : 'environment'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
                  >
                    <SwitchCamera className="h-3.5 w-3.5" />
                    <span>
                      {facingMode === 'environment'
                        ? 'Switch to Front Camera'
                        : 'Switch to Rear Camera'}
                    </span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload QR Image</span>
                  </button>
                </div>

                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Supports Asset Tag or Serial Number QR codes
                </span>
              </div>
            </div>
          ) : scanResult.asset ? (
            /* Matched Asset Details Card */
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 p-4 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                      Asset Tag Matched
                    </div>
                    <div className="text-[11px] font-mono text-emerald-800/80 dark:text-emerald-300/80 mt-0.5">
                      Scanned code: {scanResult.candidate}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded border whitespace-nowrap ${statusBadgeClass(
                    scanResult.asset.status
                  )}`}
                >
                  {scanResult.asset.status}
                </span>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-800/40 p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <div className="font-mono text-xs font-semibold text-[#16325B] dark:text-sky-400">
                      {scanResult.asset.assetTag}
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {scanResult.asset.assetName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {scanResult.asset.brand} {scanResult.asset.model} ·{' '}
                      {scanResult.asset.category}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Condition
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {scanResult.asset.condition}
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                      Serial Number
                    </dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                      {scanResult.asset.serialNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                      Department · Branch
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                      {scanResult.asset.department} · {scanResult.asset.branch}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                      Assigned Employee
                    </dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                      {scanResult.asset.assignedEmployee ?? 'Unassigned'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                      Hostname / IP
                    </dt>
                    <dd className="font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                      {scanResult.asset.hostname} ({scanResult.asset.ipAddress})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                      Purchase Cost
                    </dt>
                    <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
                      ₱{scanResult.asset.purchaseCost.toLocaleString('en-PH')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                      Warranty Expiration
                    </dt>
                    <dd className="font-mono text-slate-800 dark:text-slate-200 mt-0.5 tabular-nums">
                      {scanResult.asset.warrantyExpiration}
                    </dd>
                  </div>
                </dl>

                {scanResult.asset.remarks && (
                  <div className="border-t border-slate-200 dark:border-slate-800 pt-2.5 text-xs">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Remarks:{' '}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      {scanResult.asset.remarks}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void startScanner()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Scan Another</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSearchTag(scanResult.asset!.assetTag);
                      handleClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>Filter in Registry</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = scanResult.asset!;
                      handleClose();
                      onEditAsset(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit Asset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = scanResult.asset!;
                      handleClose();
                      onViewAsset(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View Full Details</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Unmatched QR Code State */
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                    No Matching Asset Found
                  </div>
                  <p className="text-xs text-amber-800/90 dark:text-amber-300/90">
                    Decoded value{' '}
                    <span className="font-mono font-semibold">
                      {scanResult.candidate || scanResult.raw}
                    </span>{' '}
                    did not match any registered Asset Tag or Serial Number in the registry.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSearchTag(scanResult.candidate || scanResult.raw);
                    handleClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Search in Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => void startScanner()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Scan Again</span>
                </button>
              </div>
            </div>
          )}

          {/* Manual Tag / Handheld Scanner Input */}
          <form
            onSubmit={handleManualSubmit}
            className="border-t border-slate-200 dark:border-slate-800 pt-4"
          >
            <label
              htmlFor="qr-manual-tag-input"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Or enter / scan with USB barcode reader (Asset Tag or Serial Number)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="qr-manual-tag-input"
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="e.g., IT-LPT-2026-001"
                className="flex-1 h-9 px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#16325B] dark:focus:border-sky-400"
              />
              <button
                type="submit"
                disabled={!manualInput.trim()}
                className="h-9 px-4 text-xs font-semibold text-white bg-[#16325B] dark:bg-blue-600 hover:bg-[#0B192C] dark:hover:bg-blue-500 rounded-md disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Look Up Tag
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
