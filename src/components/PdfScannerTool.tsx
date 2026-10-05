import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Upload,
  RotateCw,
  Trash2,
  Download,
  Plus,
  X,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Crop,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  RefreshCw,
  Video,
  VideoOff,
  SwitchCamera,
  FileText,
  Eye,
  Scan,
  ShieldCheck,
  Zap,
  ArrowRight
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  AppTool,
  Point2D,
  QuadCorners,
  ScanFilterType,
  ScanPageItem,
  ScanPageSizePreset,
  ScanQualityLevel,
} from '../types';
import {
  applyPerspectiveWarpAndFilter,
  detectDocumentCorners,
  generateScannedPdf,
} from '../utils/scannerEngine';
import { formatFileSize, triggerFileDownload } from '../utils/pdfHelper';
import { revealElement, scrollToUploadArea } from '../utils/scrollHelper';

interface PdfScannerToolProps {
  onSwitchTool: (tool: AppTool) => void;
}

export const PdfScannerTool: React.FC<PdfScannerToolProps> = ({ onSwitchTool }) => {
  // --- STATE: Scanned Pages Collection ---
  const [pages, setPages] = useState<ScanPageItem[]>([]);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [isProcessingPage, setIsProcessingPage] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // --- STATE: Camera Mode ---
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isCameraAccessing, setIsCameraAccessing] = useState<boolean>(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [availableVideoDevices, setAvailableVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | undefined>(undefined);
  const [cameraPhotoPreview, setCameraPhotoPreview] = useState<string | null>(null);
  const [shutterFlash, setShutterFlash] = useState<boolean>(false);
  const [scannedSessionPageIds, setScannedSessionPageIds] = useState<string[]>([]);
  const [isContinuousMode, setIsContinuousMode] = useState<boolean>(true); // Continuous multi-page scanning is default-on for maximum speed
  const [scannedSessionToast, setScannedSessionToast] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Callback ref to bind camera stream to <video> dynamically, bypassing any React rendering race conditions
  const setVideoRef = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (node && cameraStream) {
      node.srcObject = cameraStream;
      node.play().catch((err) => console.warn('Callback ref video playback starting failed:', err));
    }
  }, [cameraStream]);

  // Secondary backup effect to bind stream when stream changes on an already mounted video
  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch((err) => console.warn('Effect video playback starting failed:', err));
    }
  }, [cameraStream]);

  // --- STATE: Interactive Corner Perspective Crop ---
  const [isCroppingMode, setIsCroppingMode] = useState<boolean>(false);
  const [activeCorner, setActiveCorner] = useState<'tl' | 'tr' | 'br' | 'bl' | null>(null);
  const [dragCorners, setDragCorners] = useState<QuadCorners>({
    tl: { x: 0.05, y: 0.05 },
    tr: { x: 0.95, y: 0.05 },
    br: { x: 0.95, y: 0.95 },
    bl: { x: 0.05, y: 0.95 },
  });
  const cropImageRef = useRef<HTMLImageElement | null>(null);
  const cropContainerRef = useRef<HTMLDivElement | null>(null);

  // --- STATE: Export Settings ---
  const [pageSizePreset, setPageSizePreset] = useState<ScanPageSizePreset>('auto');
  const [qualityLevel, setQualityLevel] = useState<ScanQualityLevel>('balanced');
  const [enableOcr, setEnableOcr] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportStatusText, setExportStatusText] = useState<string>('');
  const [exportComplete, setExportComplete] = useState<boolean>(false);
  const [exportedPdfBytes, setExportedPdfBytes] = useState<Uint8Array | null>(null);
  const [exportedFileSize, setExportedFileSize] = useState<number>(0);

  // Reveal scanner result card when export completes
  useEffect(() => {
    if (exportComplete) {
      revealElement('#scanner-result-card', { offset: 80, onlyIfNotVisible: false, focus: true });
    }
  }, [exportComplete]);

  const activePage = pages[activePageIndex] || null;

  // Cleanup camera stream when unmounting
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [cameraStream]);



  // Handle Opening Camera
  const handleStartCamera = async (deviceId?: string) => {
    setErrorMessage(null);
    setCameraPhotoPreview(null);
    setScannedSessionPageIds([]);
    setScannedSessionToast(null);

    // Directly open the camera modal container first so it instantly displays on screen
    setIsCameraActive(true);
    setIsCameraAccessing(true);

    try {
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
      }

      // 3. Build prioritized list of constraints (from most ideal/specific to basic general fallbacks)
      const constraintsList: MediaStreamConstraints[] = [];

      if (deviceId) {
        constraintsList.push({
          video: { deviceId: { exact: deviceId } },
          audio: false
        });
        constraintsList.push({
          video: { deviceId: deviceId },
          audio: false
        });
      } else {
        // High-quality back/environment camera preferred
        constraintsList.push({
          video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false
        });
        // Standard back/environment camera
        constraintsList.push({
          video: { facingMode: 'environment' },
          audio: false
        });
        // Standard user/front camera or default camera with high-res
        constraintsList.push({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
      }

      // Ultimate basic fallback (any camera)
      constraintsList.push({
        video: true,
        audio: false
      });

      let stream: MediaStream | null = null;
      let lastError: any = null;

      // Try constraints sequentially until one succeeds
      for (const constraints of constraintsList) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stream) break;
        } catch (e) {
          console.warn('Constraints attempt failed:', constraints, e);
          lastError = e;
        }
      }

      if (!stream) {
        throw lastError || new Error("All camera stream acquisition constraints failed.");
      }

      setCameraStream(stream);
      setHasCameraPermission(true);
      setIsCameraAccessing(false);

      // Bind immediately to ref if element is already mounted
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch((err) => console.warn('Immediate video play failed:', err));
      }

      // Enumerate available cameras
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevs = devices.filter((d) => d.kind === 'videoinput');
        setAvailableVideoDevices(videoDevs);
        
        // Auto-select active deviceId if not set
        if (videoDevs.length > 0 && !selectedDeviceId) {
          const activeTrack = stream.getVideoTracks()[0];
          if (activeTrack) {
            const settings = activeTrack.getSettings();
            if (settings && settings.deviceId) {
              setSelectedDeviceId(settings.deviceId);
            } else {
              setSelectedDeviceId(videoDevs[0].deviceId);
            }
          }
        }
      } catch (e) {
        console.warn('Could not enumerate device list:', e);
      }
    } catch (err: any) {
      console.warn('Camera access issue:', err);
      setHasCameraPermission(false);
      setIsCameraAccessing(false);
      
      let friendlyMessage = `Unable to access camera: ${err?.message || 'Access Denied'}.`;
      
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        friendlyMessage = "Secure Context Required: Camera access is blocked because this site is not loaded over HTTPS, or the preview iframe restricts device permissions. Please load the application using https:// or click 'Open in New Tab' below to trigger the direct camera permission prompt.";
      } else if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        friendlyMessage = "Camera APIs are not supported in this browser environment. You can upload document photos/scans directly instead.";
      } else if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError' || err?.message?.toLowerCase().includes('denied')) {
        friendlyMessage = "Camera permission has been blocked or previously denied. To trigger the prompt again, click the lock icon (🔒) or settings icon in your browser's URL bar, change 'Camera' from 'Block' to 'Allow' (or click 'Reset Permission'), and refresh the page.";
      } else if (err?.name === 'SecurityError') {
        friendlyMessage = "Security Restriction: Camera access is blocked. This frequently occurs inside sandboxed iframes. Please try opening the application directly using the direct URL to trigger the camera permission.";
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        friendlyMessage = "No camera hardware detected. Please connect a webcam or upload scanning images instead.";
      }
      
      setErrorMessage(friendlyMessage);
    }
  };

  // Switch between available cameras
  const handleSwitchCamera = () => {
    if (availableVideoDevices.length <= 1) return;
    const currentIdx = availableVideoDevices.findIndex((d) => d.deviceId === selectedDeviceId);
    const nextIdx = (currentIdx + 1) % availableVideoDevices.length;
    const nextDev = availableVideoDevices[nextIdx];
    setSelectedDeviceId(nextDev.deviceId);
    handleStartCamera(nextDev.deviceId);
  };

  // Close Camera
  const handleStopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
    setIsCameraAccessing(false);
    setHasCameraPermission(null);
    setCameraPhotoPreview(null);
  };

  // Lock body scroll and handle Escape when camera or cropping modal is active
  useEffect(() => {
    if (isCameraActive || isCroppingMode) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          if (isCroppingMode) {
            setIsCroppingMode(false);
          } else if (isCameraActive) {
            handleStopCamera();
          }
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isCameraActive, isCroppingMode]);

  // Capture Photo from Video Stream with flash shutter effect
  const handleCapturePhoto = useCallback(async () => {
    if (!videoRef.current) return;
    
    // Trigger white screen shutter flash UX
    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 150);

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const photoDataUrl = canvas.toDataURL('image/jpeg', 0.95);

    // Free up browser canvas buffer resources instantly
    canvas.width = 0;
    canvas.height = 0;

    if (isContinuousMode) {
      // In Continuous Mode: Ingest raw image instantly (<15ms) to keep UI buttery-smooth and responsive
      const placeholderId = `scan-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      const pageNumber = pages.length + 1;
      
      const newPagePlaceholder: ScanPageItem = {
        id: placeholderId,
        sourceDataUrl: photoDataUrl,
        processedDataUrl: photoDataUrl, // Temporarily use raw photo for instant feedback
        thumbnailUrl: photoDataUrl,
        width: video.videoWidth || 1280,
        height: video.videoHeight || 720,
        rotation: 0,
        corners: {
          tl: { x: 0.05, y: 0.05 },
          tr: { x: 0.95, y: 0.05 },
          br: { x: 0.95, y: 0.95 },
          bl: { x: 0.05, y: 0.95 },
        },
        hasAppliedCrop: false, // We will apply crop/filter asynchronously
        filter: 'original',
        fileName: `scan-camera-${Date.now()}.jpg`,
        fileSizeBytes: Math.round((photoDataUrl.length * 3) / 4),
      };

      setPages((prev) => {
        const next = [...prev, newPagePlaceholder];
        setActivePageIndex(next.length - 1);
        return next;
      });
      setScannedSessionPageIds((prev) => [...prev, placeholderId]);

      setScannedSessionToast(`Page ${pageNumber} captured! Ingesting...`);
      setTimeout(() => {
        setScannedSessionToast((curr) => curr?.startsWith(`Page ${pageNumber}`) ? null : curr);
      }, 1500);

      // Async offload of heavy perspective warp & document filter computations (e.g. contrast enhancement, black-and-white threshholding)
      setTimeout(async () => {
        try {
          const img = new Image();
          img.src = photoDataUrl;
          await new Promise((resolve) => {
            img.onload = resolve;
          });

          const corners = detectDocumentCorners(img);
          const processedUrl = await applyPerspectiveWarpAndFilter(img, corners, 0, 'document');

          setPages((prev) =>
            prev.map((p) =>
              p.id === placeholderId
                ? {
                    ...p,
                    processedDataUrl: processedUrl,
                    thumbnailUrl: processedUrl,
                    corners,
                    hasAppliedCrop: true,
                    filter: 'document' as const,
                  }
                : p
            )
          );
        } catch (err) {
          console.warn("Continuous background scanner processing optimized offload catch:", err);
        }
      }, 200);

    } else {
      // In Single Shot Mode: Show preview overlay and pause for confirmation
      setCameraPhotoPreview(photoDataUrl);
    }
  }, [videoRef, cameraStream, isContinuousMode, pages.length]);

  // Support Spacebar/Enter hotkeys for high-speed document scanning
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isCameraActive || cameraPhotoPreview || isCameraAccessing) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleCapturePhoto();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCameraActive, cameraPhotoPreview, isCameraAccessing, handleCapturePhoto]);

  // Accept Captured Photo and add as new page
  const handleAcceptCapturedPhoto = async () => {
    if (!cameraPhotoPreview) return;
    await processAndAddImage(cameraPhotoPreview, `scan-camera-${Date.now()}.jpg`);
    setCameraPhotoPreview(null);
    handleStopCamera();
  };

  // Add multiple uploaded images
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) {
        setErrorMessage(`Skipped ${file.name}: Only JPG, PNG, and WebP images are supported.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = async (ev) => {
        if (typeof ev.target?.result === 'string') {
          await processAndAddImage(ev.target.result, file.name);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // Process and ingest an image into the document
  const processAndAddImage = async (dataUrl: string, fileName: string) => {
    setIsProcessingPage(true);
    try {
      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const corners = detectDocumentCorners(img);
      const processedUrl = await applyPerspectiveWarpAndFilter(img, corners, 0, 'document');

      const newPage: ScanPageItem = {
        id: `scan-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        sourceDataUrl: dataUrl,
        processedDataUrl: processedUrl,
        thumbnailUrl: processedUrl,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        rotation: 0,
        corners,
        hasAppliedCrop: true,
        filter: 'document',
        fileName,
        fileSizeBytes: Math.round((dataUrl.length * 3) / 4),
      };

      setPages((prev) => {
        const next = [...prev, newPage];
        setActivePageIndex(next.length - 1);
        return next;
      });
      setScannedSessionPageIds((prev) => [...prev, newPage.id]);
      setExportComplete(false);
    } catch (err: any) {
      setErrorMessage(`Error processing image ${fileName}: ${err?.message}`);
    } finally {
      setIsProcessingPage(false);
    }
  };

  // Apply Filter to Active Page
  const handleChangeFilter = async (filter: ScanFilterType) => {
    if (!activePage) return;
    setIsProcessingPage(true);
    try {
      const img = new Image();
      img.src = activePage.sourceDataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const nextProcessed = await applyPerspectiveWarpAndFilter(
        img,
        activePage.corners,
        activePage.rotation,
        filter
      );

      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activePageIndex
            ? {
                ...p,
                filter,
                processedDataUrl: nextProcessed,
                thumbnailUrl: nextProcessed,
              }
            : p
        )
      );
    } catch (err: any) {
      setErrorMessage(`Filter application failed: ${err?.message}`);
    } finally {
      setIsProcessingPage(false);
    }
  };

  // Rotate Active Page (90° clockwise)
  const handleRotateActivePage = async () => {
    if (!activePage) return;
    setIsProcessingPage(true);
    try {
      const nextRot = (activePage.rotation + 90) % 360;
      const img = new Image();
      img.src = activePage.sourceDataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const nextProcessed = await applyPerspectiveWarpAndFilter(
        img,
        activePage.corners,
        nextRot,
        activePage.filter
      );

      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activePageIndex
            ? {
                ...p,
                rotation: nextRot,
                processedDataUrl: nextProcessed,
                thumbnailUrl: nextProcessed,
              }
            : p
        )
      );
    } catch (err: any) {
      setErrorMessage(`Rotation failed: ${err?.message}`);
    } finally {
      setIsProcessingPage(false);
    }
  };

  // Open / Close Crop Modal
  const handleOpenCropMode = () => {
    if (!activePage) return;
    setDragCorners({ ...activePage.corners });
    setIsCroppingMode(true);
  };

  const handleApplyManualCrop = async () => {
    if (!activePage) return;
    setIsProcessingPage(true);
    try {
      const img = new Image();
      img.src = activePage.sourceDataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const nextProcessed = await applyPerspectiveWarpAndFilter(
        img,
        dragCorners,
        activePage.rotation,
        activePage.filter
      );

      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activePageIndex
            ? {
                ...p,
                corners: dragCorners,
                hasAppliedCrop: true,
                processedDataUrl: nextProcessed,
                thumbnailUrl: nextProcessed,
              }
            : p
        )
      );
      setIsCroppingMode(false);
    } catch (err: any) {
      setErrorMessage(`Manual crop error: ${err?.message}`);
    } finally {
      setIsProcessingPage(false);
    }
  };

  // Delete Active Page
  const handleDeletePage = (indexToDelete: number) => {
    setPages((prev) => {
      const next = prev.filter((_, idx) => idx !== indexToDelete);
      if (activePageIndex >= next.length) {
        setActivePageIndex(Math.max(0, next.length - 1));
      }
      return next;
    });
  };

  // Move Page Left / Right
  const handleMovePage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
    setActivePageIndex(toIdx);
  };

  // Export & Generate PDF
  const handleCreatePdf = async () => {
    if (pages.length === 0) return;
    setIsExporting(true);
    setExportProgress(5);
    setExportStatusText('Initializing PDF pipeline...');
    setErrorMessage(null);

    try {
      const pdfBytes = await generateScannedPdf(
        pages,
        {
          pageSize: pageSizePreset,
          quality: qualityLevel,
          enableOcr,
          downloadFileName: 'scanned-document.pdf',
        },
        (pct, msg) => {
          setExportProgress(pct);
          setExportStatusText(msg);
        }
      );

      setExportedPdfBytes(pdfBytes);
      setExportedFileSize(pdfBytes.byteLength);
      setExportComplete(true);
      revealElement('#scanner-result-card', { offset: 80, onlyIfNotVisible: true, focus: true });

      // Auto trigger download
      triggerFileDownload(pdfBytes, 'scanned-document.pdf', 'application/pdf');

      try {
        confetti({
          particleCount: 80,
          spread: 75,
          origin: { y: 0.6 },
        });
      } catch {}
    } catch (err: any) {
      setErrorMessage(`PDF creation failed: ${err?.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Handle Dragging Crop Corners (Touch / Mouse)
  const handleCornerDrag = (e: React.MouseEvent | React.TouchEvent, cornerKey: 'tl' | 'tr' | 'br' | 'bl') => {
    e.preventDefault();
    setActiveCorner(cornerKey);
  };

  const handleContainerMouseMove = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!activeCorner || !cropContainerRef.current) return;
    const rect = cropContainerRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

    setDragCorners((prev) => ({
      ...prev,
      [activeCorner]: { x: Number(relX.toFixed(3)), y: Number(relY.toFixed(3)) },
    }));
  };

  const handleContainerMouseUp = () => {
    if (activeCorner) {
      setActiveCorner(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 flex items-center justify-center shadow-xs">
            <Scan className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight">PDF Scanner</h1>
            <p className="text-xs text-zinc-400">Scan documents and turn them into clean PDFs.</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSwitchTool('home')}
          className="px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-750 text-xs font-semibold transition-colors flex items-center gap-1.5 self-start sm:self-auto"
        >
          ← All Tools
        </button>
      </div>

      {/* ERROR BANNER */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 shadow-lg animate-fadeIn">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold text-white">Camera Access Error</p>
              <p className="text-zinc-300 leading-relaxed text-[11px]">{errorMessage}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {typeof window !== 'undefined' && (window.self !== window.top || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-[11px] flex items-center gap-1.5 transition-all shadow-md shadow-cyan-500/15 cursor-pointer hover:scale-[1.02] active:scale-95"
              >
                Open Scanner in New Tab ↗
              </a>
            )}
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="p-1 hover:bg-rose-900/50 rounded-lg text-rose-300 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1: CAMERA VIEWFINDER MODAL */}
      {isCameraActive && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Device Document Camera"
          className="fixed inset-0 z-[9999] bg-black md:bg-black/90 md:backdrop-blur-md flex items-center justify-center md:p-4 overflow-hidden select-none animate-backdrop-in"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 9999,
            margin: 0,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleStopCamera();
          }}
        >
          <div
            className="bg-[#12121c] border-0 md:border md:border-zinc-800 rounded-none md:rounded-3xl max-w-2xl w-full h-[100dvh] md:h-auto md:max-h-[95vh] p-4 md:p-6 flex flex-col justify-between md:space-y-4 shadow-2xl relative animate-scaleIn overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between border-b border-zinc-800/80 pb-3 gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Camera className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white mr-1">Device Document Camera</h3>
                
                {/* Visual Camera Status Indicator Badge */}
                {isCameraAccessing ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                    Accessing...
                  </span>
                ) : hasCameraPermission === false ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                    Blocked
                  </span>
                ) : cameraStream ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    Active
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!isCameraAccessing && hasCameraPermission !== false && (
                  <button
                    type="button"
                    onClick={() => setIsContinuousMode(!isContinuousMode)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all flex items-center gap-1 cursor-pointer ${
                      isContinuousMode
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400 font-bold'
                        : 'bg-zinc-900 border-zinc-750 text-zinc-400 font-semibold'
                    }`}
                    title="Continuous scanning lets you snap multiple pages rapidly without closing the camera."
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isContinuousMode ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'}`}></span>
                    <span>{isContinuousMode ? 'Continuous Mode' : 'Single Shot'}</span>
                  </button>
                )}
                {!isCameraAccessing && hasCameraPermission !== false && availableVideoDevices.length > 1 && (
                  <div className="flex items-center gap-1">
                    <SwitchCamera className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <select
                      value={selectedDeviceId}
                      onChange={(e) => {
                        setSelectedDeviceId(e.target.value);
                        handleStartCamera(e.target.value);
                      }}
                      className="bg-zinc-900 border border-zinc-750 text-zinc-200 text-[11px] font-semibold rounded-lg px-2 py-1 max-w-[120px] xs:max-w-[150px] focus:outline-hidden focus:border-cyan-500 cursor-pointer transition-colors"
                    >
                      {availableVideoDevices.map((device, index) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Camera ${index + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleStopCamera}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Video Viewfinder or Captured Preview */}
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-4/3 flex items-center justify-center shadow-inner">
              {isCameraAccessing ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#09090f] text-center p-6 space-y-3">
                  <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
                  <p className="text-sm font-bold text-white">Accessing Media Device...</p>
                  <p className="text-xs text-zinc-400 max-w-sm">Please authorize the camera permission request when prompted by your browser window.</p>
                </div>
              ) : hasCameraPermission === false ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#09090f] text-center p-6 space-y-4 overflow-y-auto">
                  <div className="w-10 h-10 rounded-full bg-rose-950/80 border border-rose-800 text-rose-400 flex items-center justify-center shadow-lg">
                    <VideoOff className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 max-w-md text-center">
                    <p className="text-xs font-bold text-rose-400">Camera Access Notice</p>
                    <p className="text-[11px] text-zinc-350 leading-relaxed px-2">
                      {errorMessage || "TridentPDF requires camera access to capture paper scans locally. Your images are processed strictly inside your browser."}
                    </p>
                  </div>
                  
                  {/* Browser Permission Helper */}
                  <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-left space-y-3 text-[11px]">
                    <p className="font-bold text-zinc-300 border-b border-zinc-800/80 pb-1.5 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                      How to Grant Camera Access:
                    </p>
                    
                    <ul className="space-y-2.5 text-zinc-400 leading-relaxed">
                      <li>
                        <strong className="text-zinc-300 block mb-0.5">🌐 Chrome, Brave, Edge & Opera:</strong>
                        Click the lock/settings icon (🔒) in the URL address bar, find <span className="text-zinc-200">Camera</span>, set it to <span className="text-emerald-400 font-bold">Allow</span>, and reload the tab.
                      </li>
                      <li>
                        <strong className="text-zinc-300 block mb-0.5">🍎 Safari (macOS & iOS):</strong>
                        Open Safari Preferences/Settings &gt; Websites &gt; Camera, find this site and set to <span className="text-emerald-400 font-bold">Allow</span>, then reload the page.
                      </li>
                      <li>
                        <strong className="text-zinc-300 block mb-0.5">🦊 Firefox:</strong>
                        Click the camera icon in the URL address bar, click the "X" next to Blocked to clear the block, and refresh.
                      </li>
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleStartCamera()}
                      className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-bold border border-zinc-750 transition-all cursor-pointer"
                    >
                      Try Accessing Again
                    </button>
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-bold transition-all shadow-md shadow-cyan-500/15 cursor-pointer"
                    >
                      Open in New Tab ↗
                    </a>
                  </div>
                </div>
              ) : !cameraPhotoPreview ? (
                <>
                  <video
                    ref={setVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {shutterFlash && (
                    <div className="absolute inset-0 bg-white/95 z-40 pointer-events-none transition-all duration-150 animate-pulse" />
                  )}
                  {scannedSessionToast && (
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-emerald-500 text-black font-bold text-[11px] px-3.5 py-1.5 rounded-full shadow-lg flex items-center gap-1.5 z-45 animate-bounce">
                      <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping"></span>
                      {scannedSessionToast}
                    </div>
                  )}
                  {/* Document Alignment Grid Overlay */}
                  <div className="absolute inset-6 border-2 border-dashed border-cyan-400/60 rounded-xl pointer-events-none flex items-center justify-center">
                    <span className="text-[10px] text-cyan-300 bg-black/60 px-2.5 py-1 rounded-full backdrop-blur-xs">
                      Align document inside border
                    </span>
                  </div>
                </>
              ) : (
                <img
                  src={cameraPhotoPreview}
                  alt="Captured scan"
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            
            {/* Real-time Session Scanned Pages Carousel */}
            {!isCameraAccessing && hasCameraPermission !== false && scannedSessionPageIds.length > 0 && (
              <div className="bg-zinc-950/60 border border-zinc-850 rounded-2xl p-3 space-y-2 animate-fadeIn">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 px-1">
                  <span className="font-bold text-white">Scanned in this Session ({scannedSessionPageIds.length} pages)</span>
                  <span className="text-[10px] text-cyan-400">Press Spacebar or Enter to scan next</span>
                </div>
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1.5 pt-0.5 max-h-[90px]">
                  {pages
                    .filter((p) => scannedSessionPageIds.includes(p.id))
                    .map((page, index) => (
                      <div key={page.id} className="relative shrink-0 w-12 h-16 rounded-lg overflow-hidden border-2 border-zinc-750 bg-black group hover:border-cyan-500 transition-all">
                        <img
                          src={page.thumbnailUrl || page.processedDataUrl}
                          alt={`Page ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-0.5 right-0.5 bg-black/75 text-[8px] font-bold text-white px-1 py-0.5 rounded-xs">
                          P{index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPages((prev) => prev.filter((p) => p.id !== page.id));
                            setScannedSessionPageIds((prev) => prev.filter((id) => id !== page.id));
                          }}
                          className="absolute top-0.5 right-0.5 bg-rose-600 hover:bg-rose-500 text-white rounded-full p-0.5 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Delete Page"
                        >
                          <X className="w-2 h-2" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Camera Actions */}
            <div className="flex flex-wrap items-center justify-between pt-2 gap-2">
              <button
                type="button"
                onClick={handleStopCamera}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold border border-zinc-750 transition-colors"
              >
                {isContinuousMode && scannedSessionPageIds.length > 0 ? 'Discard All' : 'Cancel'}
              </button>

              <div className="flex items-center gap-2">
                {!cameraPhotoPreview ? (
                  <>
                    {isContinuousMode && scannedSessionPageIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleStopCamera}
                        className="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/20 hover:bg-emerald-500/25 text-emerald-400 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Done ({scannedSessionPageIds.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCapturePhoto}
                      className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all active:scale-95 flex items-center gap-2 cursor-pointer relative"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{isContinuousMode ? 'Scan Next Page' : 'Capture Photo'}</span>
                      {isContinuousMode && scannedSessionPageIds.length > 0 && (
                        <span className="absolute -top-2 -right-2 bg-rose-500 text-white font-extrabold text-[9px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-white dark:border-[#12121c] animate-scaleIn shadow-md">
                          {scannedSessionPageIds.length}
                        </span>
                      )}
                    </button>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCameraPhotoPreview(null)}
                      className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold border border-zinc-750 transition-colors"
                    >
                      Retake
                    </button>
                    <button
                      type="button"
                      onClick={handleAcceptCapturedPhoto}
                      className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs shadow-md shadow-cyan-500/20 transition-all flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Accept & Add Page</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* VIEW 2: INTERACTIVE 4-CORNER PERSPECTIVE CROP MODAL */}
      {isCroppingMode && activePage && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Adjust 4-Corner Perspective Crop"
          className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-backdrop-in"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 9999,
            margin: 0,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCroppingMode(false);
          }}
        >
          <div
            className="bg-[#12121c] border border-zinc-800 rounded-2xl sm:rounded-3xl max-w-3xl w-full p-4 sm:p-6 space-y-4 shadow-2xl relative animate-scaleIn max-h-[min(92vh,780px)] overflow-y-auto mx-auto shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
              <div className="flex items-center gap-2">
                <Crop className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">
                  Adjust 4-Corner Perspective Crop (Page {activePageIndex + 1})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCroppingMode(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Drag the 4 corner handles to tightly frame the document paper. The scanner will rectify perspective distortion into a flat rectangular document.
            </p>

            {/* Interactive Crop Viewport */}
            <div
              ref={cropContainerRef}
              onMouseMove={handleContainerMouseMove}
              onMouseUp={handleContainerMouseUp}
              onTouchMove={handleContainerMouseMove}
              onTouchEnd={handleContainerMouseUp}
              className="relative rounded-2xl overflow-hidden bg-black/60 aspect-4/3 flex items-center justify-center select-none shadow-inner touch-none"
            >
              <img
                ref={cropImageRef}
                src={activePage.sourceDataUrl}
                alt="Crop preview"
                className="w-full h-full object-contain pointer-events-none"
                draggable={false}
              />

              {/* SVG Polygon Overlay */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                <polygon
                  points={`
                    ${dragCorners.tl.x * 100}%,${dragCorners.tl.y * 100}%
                    ${dragCorners.tr.x * 100}%,${dragCorners.tr.y * 100}%
                    ${dragCorners.br.x * 100}%,${dragCorners.br.y * 100}%
                    ${dragCorners.bl.x * 100}%,${dragCorners.bl.y * 100}%
                  `}
                  fill="rgba(6, 182, 212, 0.15)"
                  stroke="#06b6d4"
                  strokeWidth="2.5"
                  strokeDasharray="4 4"
                />
              </svg>

              {/* 4 Interactive Corner Handles */}
              {(['tl', 'tr', 'br', 'bl'] as const).map((key) => {
                const pt = dragCorners[key];
                return (
                  <div
                    key={key}
                    onMouseDown={(e) => handleCornerDrag(e, key)}
                    onTouchStart={(e) => handleCornerDrag(e, key)}
                    style={{
                      left: `${pt.x * 100}%`,
                      top: `${pt.y * 100}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="absolute w-6 h-6 rounded-full bg-cyan-500 border-2 border-white shadow-lg cursor-grab active:cursor-grabbing hover:scale-125 transition-transform flex items-center justify-center z-30"
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-black" />
                  </div>
                );
              })}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (cropImageRef.current) {
                      setDragCorners(detectDocumentCorners(cropImageRef.current));
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-cyan-300 border border-zinc-750 font-semibold transition-colors"
                >
                  Auto-Detect Corners
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDragCorners({
                      tl: { x: 0, y: 0 },
                      tr: { x: 1, y: 0 },
                      br: { x: 1, y: 1 },
                      bl: { x: 0, y: 1 },
                    })
                  }
                  className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-750 font-semibold transition-colors"
                >
                  Reset Full Image
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCroppingMode(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold border border-zinc-750 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyManualCrop}
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold shadow-md shadow-cyan-500/20 transition-all active:scale-95 flex items-center gap-1.5"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>Apply Crop</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* INITIAL ZERO STATE: UPLOAD / CAMERA PROMPT */}
      {pages.length === 0 ? (
        <div className="space-y-4">
          <div className="border-2 border-dashed border-zinc-800 hover:border-cyan-500/60 bg-[#111118]/60 hover:bg-[#151522]/60 rounded-3xl p-10 text-center transition-all flex flex-col items-center justify-center gap-5 shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 flex items-center justify-center shadow-lg">
              <Scan className="w-8 h-8" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-white">Document Scanner</h3>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Capture high-clarity document scans using your camera or upload photo images (JPG, PNG, WebP). Automatic perspective warping and document enhancement included.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleStartCamera()}
                className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Use Camera</span>
              </button>

              <label className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-bold text-xs border border-zinc-750 shadow-md cursor-pointer transition-all active:scale-95 flex items-center gap-2">
                <Upload className="w-4 h-4" />
                <span>Upload Images</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </label>
            </div>
          </div>
        </div>
      ) : (
        /* ACTIVE MULTI-PAGE SCANNER WORKSPACE */
        <div className="space-y-6">
          {/* TOP CONTROLS & ADD PAGE BAR */}
          <div className="p-3.5 rounded-2xl bg-[#101017] border border-zinc-800/80 flex flex-wrap items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-cyan-950/80 text-cyan-400 border border-cyan-800/60 flex items-center justify-center font-bold text-xs shrink-0">
                {pages.length}
              </div>
              <div>
                <p className="text-xs font-bold text-white">
                  {pages.length} Scanned Page{pages.length === 1 ? '' : 's'} in Document
                </p>
                <p className="text-[11px] text-zinc-400">
                  Page {activePageIndex + 1}: {activePage?.fileName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStartCamera()}
                className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-750 text-xs font-semibold transition-colors flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5 text-cyan-400" />
                <span>Camera Scan</span>
              </button>

              <label className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-750 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-cyan-400" />
                <span>Add Image</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setPages([]);
                  setActivePageIndex(0);
                  setExportComplete(false);
                }}
                className="p-1.5 rounded-xl bg-zinc-900 hover:bg-rose-950/60 text-zinc-400 hover:text-rose-300 border border-zinc-750 transition-colors"
                title="Clear all scans"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* MAIN WORKSPACE GRID: THUMBNAILS + CURRENT PAGE VIEWER */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT COLUMN: PAGE THUMBNAILS & MANAGEMENT (4 Cols) */}
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-zinc-400 px-1">
                <span>Page Order</span>
                <span>{pages.length} Pages</span>
              </div>

              <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
                {pages.map((p, idx) => (
                  <div
                    key={p.id}
                    onClick={() => setActivePageIndex(idx)}
                    className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      idx === activePageIndex
                        ? 'bg-cyan-950/40 border-cyan-500 shadow-md'
                        : 'bg-[#12121c] border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-zinc-900 text-zinc-400 border border-zinc-800 flex items-center justify-center text-[10px] font-bold shrink-0">
                        {idx + 1}
                      </span>
                      <img
                        src={p.thumbnailUrl}
                        alt={`Page ${idx + 1}`}
                        className="w-12 h-16 object-cover rounded-lg border border-zinc-750 shrink-0 bg-white"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{p.fileName}</p>
                        <p className="text-[10px] text-zinc-400 capitalize">
                          {p.filter} • {p.rotation}°
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMovePage(idx, idx - 1);
                        }}
                        className="p-1 rounded-md hover:bg-zinc-800 text-zinc-400 disabled:opacity-20 transition-colors"
                        title="Move Up"
                      >
                        <ChevronLeft className="w-3.5 h-3.5 rotate-90" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pages.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMovePage(idx, idx + 1);
                        }}
                        className="p-1 rounded-md hover:bg-zinc-800 text-zinc-400 disabled:opacity-20 transition-colors"
                        title="Move Down"
                      >
                        <ChevronRight className="w-3.5 h-3.5 rotate-90" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePage(idx);
                        }}
                        className="p-1 rounded-md hover:bg-rose-950/60 text-zinc-400 hover:text-rose-300 transition-colors"
                        title="Delete Page"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* RIGHT COLUMN: ACTIVE PAGE PREVIEW & ENHANCEMENT CONTROLS (8 Cols) */}
            <div className="lg:col-span-8 space-y-4">
              {activePage && (
                <>
                  {/* Contextual Toolbar for Active Page */}
                  <div className="p-3 rounded-2xl bg-[#12121c] border border-zinc-800 flex flex-wrap items-center justify-between gap-2.5 text-xs shadow-lg">
                    {/* Filter Selector */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-zinc-400 font-bold">Filter:</span>
                      {[
                        { id: 'original', label: 'Original' },
                        { id: 'auto', label: 'Auto' },
                        { id: 'grayscale', label: 'Grayscale' },
                        { id: 'black_white', label: 'B&W' },
                        { id: 'document', label: 'Document' },
                        { id: 'photo', label: 'Photo' },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => handleChangeFilter(f.id as ScanFilterType)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                            activePage.filter === f.id
                              ? 'bg-cyan-500 text-black shadow-xs'
                              : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    {/* Crop & Rotate Tools */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleOpenCropMode}
                        className="px-3 py-1.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900/80 text-cyan-300 border border-cyan-800 text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Crop className="w-3.5 h-3.5" />
                        <span>Adjust Crop</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleRotateActivePage}
                        className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-750 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        title="Rotate 90° Clockwise"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Rotate</span>
                      </button>
                    </div>
                  </div>

                  {/* Main Page Viewer */}
                  <div className="rounded-3xl bg-[#09090e] border border-zinc-800/80 p-6 flex items-center justify-center min-h-[500px] relative overflow-hidden shadow-inner">
                    {isProcessingPage && (
                      <div className="absolute inset-0 z-20 bg-black/60 backdrop-blur-xs flex items-center justify-center">
                        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-750 text-cyan-400 text-xs font-bold">
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Enhancing document...</span>
                        </div>
                      </div>
                    )}

                    <img
                      src={activePage.processedDataUrl}
                      alt={`Page ${activePageIndex + 1}`}
                      className="max-h-[520px] max-w-full object-contain rounded-xl shadow-2xl bg-white"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* EXPORT SETTINGS & GENERATE PDF BAR */}
          <div className="p-5 rounded-3xl bg-[#12121c] border border-zinc-800 shadow-2xl space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-zinc-800/80 pb-4 text-xs">
              {/* Page Size Option */}
              <div>
                <label className="block font-bold text-zinc-300 mb-1.5">Page Size:</label>
                <select
                  value={pageSizePreset}
                  onChange={(e) => setPageSizePreset(e.target.value as ScanPageSizePreset)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 focus:outline-hidden focus:border-cyan-500"
                >
                  <option value="auto">Auto (Match Image Ratio)</option>
                  <option value="a4">Standard A4</option>
                  <option value="letter">US Letter</option>
                  <option value="original">Original Image Dimensions</option>
                </select>
              </div>

              {/* Compression Quality Option */}
              <div>
                <label className="block font-bold text-zinc-300 mb-1.5">Compression Quality:</label>
                <select
                  value={qualityLevel}
                  onChange={(e) => setQualityLevel(e.target.value as ScanQualityLevel)}
                  className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl px-3 py-2 focus:outline-hidden focus:border-cyan-500"
                >
                  <option value="balanced">Balanced (Recommended)</option>
                  <option value="smaller">Smaller File Size</option>
                  <option value="higher">Higher Resolution Quality</option>
                </select>
              </div>

              {/* OCR Toggle */}
              <div className="flex flex-col justify-center">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-zinc-300">
                  <input
                    type="checkbox"
                    checked={enableOcr}
                    onChange={(e) => setEnableOcr(e.target.checked)}
                    className="w-4 h-4 rounded-md border-zinc-700 bg-zinc-900 text-cyan-500 focus:ring-cyan-500/20"
                  />
                  <span>Make searchable with OCR</span>
                </label>
                <span className="text-[11px] text-zinc-500 mt-1 pl-6">
                  Adds an invisible searchable text layer to the scanned PDF.
                </span>
              </div>
            </div>

            {/* Export Action & Progress */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-zinc-400">
                  Ready to export {pages.length} page{pages.length === 1 ? '' : 's'} into{' '}
                  <span className="text-cyan-400 font-bold font-mono">scanned-document.pdf</span>
                </p>
              </div>

              <button
                type="button"
                onClick={handleCreatePdf}
                disabled={isExporting}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-black text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 transition-all flex items-center justify-center gap-2 active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-black" />
                    <span>Creating PDF ({exportProgress}%)...</span>
                  </>
                ) : (
                  <>
                    <span>Create PDF →</span>
                  </>
                )}
              </button>
            </div>

            {isExporting && (
              <div className="space-y-1.5 animate-fadeIn">
                <div className="w-full bg-zinc-900 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-cyan-500 h-full transition-all duration-300"
                    style={{ width: `${exportProgress}%` }}
                  />
                </div>
                <p className="text-[11px] text-zinc-400 text-right">{exportStatusText}</p>
              </div>
            )}
          </div>

          {/* SUCCESS RESULT BANNER */}
          {exportComplete && (
            <div
              id="scanner-result-card"
              data-result-area="true"
              className="p-5 rounded-3xl bg-cyan-950/40 border border-cyan-700 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4 animate-fadeIn"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-cyan-500 text-black flex items-center justify-center shadow-lg font-black shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white">✓ PDF Created</h4>
                  <p className="text-xs text-zinc-300">
                    Pages: {pages.length} • File size: {formatFileSize(exportedFileSize)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (exportedPdfBytes) {
                      triggerFileDownload(exportedPdfBytes, 'scanned-document.pdf', 'application/pdf');
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-cyan-500/20"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPages([]);
                    setActivePageIndex(0);
                    setExportComplete(false);
                    scrollToUploadArea();
                  }}
                  className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-750 text-xs font-bold transition-colors cursor-pointer"
                >
                  Scan Another
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
