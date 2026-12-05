import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Upload,
  ChevronDown,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Wand2,
  Pencil,
  Type,
  X,
} from 'lucide-react';
import {
  analyzeImageForTampering,
  inpaintRestoreCanvas,
  MLAnalysisResult,
  MLModelWeights,
  SuspectedRegion,
} from '../utils/mlDetector';
import { MEME_DATASET, MemeDatasetItem } from '../utils/memeDataset';
import { AUTO_TIMPA_PRESETS, AutoTimpaPreset } from '../utils/autoTimpaGenerator';
import { renderLayer } from '../utils/canvasRenderer';
import {
  formatSampleDisplay,
  getLaymanVerdict,
  mergeSuspectedRegions,
} from '../utils/detectionPresentation';

interface PhotoCheckerViewProps {
  modelWeights: MLModelWeights;
  onOpenInEditor: (img: HTMLImageElement) => void;
}

type TechnicalViewMode = 'normal' | 'heatmap' | 'ela' | 'edge';

/**
 * Draws clean Amber markers directly onto a copy of the source canvas so markers
 * align with exact pixel coordinates at any viewport size or aspect ratio.
 */
function buildMarkedImageDataUrl(
  sourceCanvas: HTMLCanvasElement,
  regions: SuspectedRegion[]
): string {
  const out = document.createElement('canvas');
  out.width = sourceCanvas.width;
  out.height = sourceCanvas.height;
  const ctx = out.getContext('2d');
  if (!ctx) return sourceCanvas.toDataURL('image/png');

  ctx.drawImage(sourceCanvas, 0, 0);

  if (regions.length > 0) {
    const mergedBoxes = mergeSuspectedRegions(regions, Math.round(Math.min(out.width, out.height) * 0.025));
    const strokeWidth = Math.max(3, Math.round(Math.min(out.width, out.height) * 0.005));
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.lineWidth = strokeWidth;

    mergedBoxes.forEach((box) => {
      ctx.fillRect(box.x, box.y, box.width, box.height);
      ctx.strokeRect(box.x, box.y, box.width, box.height);
    });
    ctx.restore();
  }

  return out.toDataURL('image/png');
}

/**
 * Renders a crisp, unclipped thumbnail preview for each dataset item by drawing
 * procedural samples at full native resolution and scaling cleanly into the card.
 */
const SampleThumbnail: React.FC<{
  item: MemeDatasetItem;
  isActive: boolean;
  onSelect: (item: MemeDatasetItem) => void;
}> = ({ item, isActive, onSelect }) => {
  const [thumbSrc, setThumbSrc] = useState<string | null>(item.imageSrc || null);
  const display = formatSampleDisplay(item);

  useEffect(() => {
    if (item.imageSrc) {
      setThumbSrc(item.imageSrc);
      return;
    }
    const offscreen = document.createElement('canvas');
    offscreen.width = 800;
    offscreen.height =
      item.aspectRatio === '16:9' ? 450 : item.aspectRatio === '1:1' ? 800 : 600;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;
    item.drawBase(ctx, offscreen.width, offscreen.height);
    setThumbSrc(offscreen.toDataURL('image/png'));
  }, [item]);

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      aria-label={display.ariaLabel}
      className={`group flex flex-col gap-2 text-left rounded-xl p-1.5 border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
        isActive
          ? 'bg-zinc-900 border-amber-500/70'
          : 'bg-zinc-900/40 border-zinc-800/90 hover:border-zinc-700 hover:bg-zinc-900/80'
      }`}
    >
      <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-zinc-950 flex items-center justify-center p-1">
        {thumbSrc && (
          <img
            src={thumbSrc}
            alt={display.shortTitle}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-200"
          />
        )}
      </div>
      <span className="text-xs font-medium text-zinc-300 group-hover:text-zinc-100 truncate px-1 pb-0.5">
        {display.shortTitle}
      </span>
    </button>
  );
};

export const PhotoCheckerView: React.FC<PhotoCheckerViewProps> = ({
  modelWeights,
  onOpenInEditor,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scanTokenRef = useRef<number>(0);

  const [activeCanvas, setActiveCanvas] = useState<HTMLCanvasElement | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [markedDataUrl, setMarkedDataUrl] = useState<string | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [activeTitle, setActiveTitle] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Scanning & Result state
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<MLAnalysisResult | null>(null);
  const [showEditedAreas, setShowEditedAreas] = useState<boolean>(false);
  const [isRestored, setIsRestored] = useState<boolean>(false);

  // Progressive disclosure (collapsed by default)
  const [isTechnicalOpen, setIsTechnicalOpen] = useState<boolean>(false);
  const [technicalView, setTechnicalView] = useState<TechnicalViewMode>('heatmap');

  // Auto-Timpa preset modal
  const [isTimpaModalOpen, setIsTimpaModalOpen] = useState<boolean>(false);

  const runAutoScan = useCallback(
    async (canvas: HTMLCanvasElement, title: string, sampleId: string | null = null) => {
      const token = ++scanTokenRef.current;
      const baseUrl = canvas.toDataURL('image/png');

      setActiveCanvas(canvas);
      setPreviewDataUrl(baseUrl);
      setMarkedDataUrl(null);
      setActiveTitle(title);
      setActiveSampleId(sampleId);
      setAnalysisResult(null);
      setShowEditedAreas(false);
      setIsTechnicalOpen(false);
      setIsScanning(true);

      // Brief calm scanning transition so the user sees automatic inspection taking place
      await new Promise((resolve) => setTimeout(resolve, 420));
      if (scanTokenRef.current !== token) return;

      try {
        const res = await analyzeImageForTampering(canvas);
        if (scanTokenRef.current !== token) return;
        setAnalysisResult(res);
        setMarkedDataUrl(buildMarkedImageDataUrl(canvas, res.suspectedRegions));
      } catch (err) {
        console.error('Gagal menganalisis gambar:', err);
      } finally {
        if (scanTokenRef.current === token) {
          setIsScanning(false);
        }
      }
    },
    []
  );

  const handleImageFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const src = ev.target?.result as string;
        if (!src) return;
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0);
          setIsRestored(false);
          runAutoScan(canvas, file.name, null);
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    },
    [runAutoScan]
  );

  // Support Ctrl+V paste directly into Cek Foto
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            handleImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleImageFile]);

  const handleSelectSample = (item: MemeDatasetItem) => {
    const display = formatSampleDisplay(item);
    setIsRestored(false);

    if (item.imageSrc) {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        runAutoScan(canvas, display.shortTitle, item.id);
      };
      img.src = item.imageSrc;
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = item.aspectRatio === '16:9' ? 450 : item.aspectRatio === '1:1' ? 800 : 600;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      item.drawBase(ctx, canvas.width, canvas.height);
      runAutoScan(canvas, display.shortTitle, item.id);
    }
  };

  const handleReset = () => {
    scanTokenRef.current++;
    setActiveCanvas(null);
    setPreviewDataUrl(null);
    setMarkedDataUrl(null);
    setActiveSampleId(null);
    setActiveTitle('');
    setAnalysisResult(null);
    setIsScanning(false);
    setShowEditedAreas(false);
    setIsTechnicalOpen(false);
    setIsRestored(false);
  };

  const handleRestoreTamperedArea = () => {
    if (!activeCanvas || !analysisResult) return;
    const restored = inpaintRestoreCanvas(activeCanvas, analysisResult.suspectedRegions);
    setIsRestored(true);
    runAutoScan(restored, `${activeTitle} (Dipulihkan)`, activeSampleId);
  };

  const handleApplyAutoTimpa = (preset: AutoTimpaPreset) => {
    if (!activeCanvas) return;
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = activeCanvas.width;
    nextCanvas.height = activeCanvas.height;
    const ctx = nextCanvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(activeCanvas, 0, 0);
    const layers = preset.generateLayers(nextCanvas.width, nextCanvas.height, activeCanvas);
    layers.forEach((layer) => renderLayer(ctx, layer, false));

    setIsTimpaModalOpen(false);
    setIsRestored(false);
    runAutoScan(nextCanvas, `${activeTitle} · Timpa Teks`, null);
  };

  const handleSendToEditor = () => {
    if (!activeCanvas) return;
    const img = new Image();
    img.onload = () => onOpenInEditor(img);
    img.src = activeCanvas.toDataURL('image/png');
  };

  const verdict = analysisResult ? getLaymanVerdict(analysisResult) : null;
  const hasPhoto = Boolean(previewDataUrl);

  return (
    <main className="flex-1 overflow-y-auto bg-zinc-950 text-zinc-100">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Pilih file foto"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImageFile(file);
          e.target.value = '';
        }}
      />

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col gap-10">
        {!hasPhoto ? (
          /* ===================== EMPTY / UPLOAD STATE ===================== */
          <>
            {/* Concise Layman Intro */}
            <section className="text-center flex flex-col items-center gap-3">
              <h1
                className="text-2xl sm:text-4xl font-bold tracking-tight text-zinc-50 max-w-xl"
                style={{ textWrap: 'balance' }}
              >
                Cek foto asli atau hasil timpaan
              </h1>
              <p className="text-sm sm:text-base text-zinc-400 max-w-lg leading-relaxed">
                Unggah foto atau meme untuk memeriksa apakah teks di dalamnya asli atau sudah
                diedit.
              </p>
            </section>

            {/* Spacious Drag & Drop Upload Box */}
            <section
              aria-label="Unggah foto"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleImageFile(file);
              }}
              className={`rounded-2xl border border-dashed transition-colors p-8 sm:p-14 flex flex-col items-center justify-center text-center gap-5 min-h-[260px] sm:min-h-[300px] ${
                isDragging
                  ? 'border-amber-500 bg-zinc-900'
                  : 'border-zinc-800 bg-zinc-900/40 hover:border-zinc-700'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300">
                <Upload className="w-5 h-5" />
              </div>

              <div className="flex flex-col gap-1.5">
                <p className="text-sm sm:text-base font-medium text-zinc-100">
                  Tarik dan lepas foto di sini
                </p>
                <p className="text-xs sm:text-sm text-zinc-500">
                  Mendukung JPG, PNG, WebP atau tempel langsung (Ctrl+V)
                </p>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
              >
                Pilih Foto
              </button>
            </section>

            {/* Compact Sample Thumbnails */}
            <section aria-label="Foto contoh" className="flex flex-col gap-4 pt-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-zinc-400">Atau coba foto contoh</h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {MEME_DATASET.map((item) => (
                  <SampleThumbnail
                    key={item.id}
                    item={item}
                    isActive={activeSampleId === item.id}
                    onSelect={handleSelectSample}
                  />
                ))}
              </div>
            </section>
          </>
        ) : (
          /* ===================== SCANNING & RESULT STATE ===================== */
          <>
            {/* Single Clean Result Card */}
            <section
              aria-label="Hasil pemeriksaan foto"
              className="rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden flex flex-col"
            >
              {/* Result Header */}
              <div className="px-5 sm:px-7 py-5 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-4">
                {isScanning ? (
                  <div className="flex items-center gap-3">
                    <div
                      className="w-5 h-5 rounded-full border-2 border-zinc-700 border-t-amber-500 animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <h1 className="text-base sm:text-lg font-semibold text-zinc-100">
                        Sedang memeriksa foto...
                      </h1>
                      <p className="text-xs text-zinc-500 mt-0.5 truncate max-w-[240px] sm:max-w-md">
                        {activeTitle}
                      </p>
                    </div>
                  </div>
                ) : verdict ? (
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                        verdict.isTampered
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                          : 'bg-zinc-800 border-zinc-700 text-zinc-100'
                      }`}
                    >
                      {verdict.isTampered ? (
                        <AlertTriangle className="w-5 h-5" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-50">
                          {verdict.statusLabel}
                        </h1>
                        <span
                          className={`text-sm font-semibold tabular-nums ${
                            verdict.isTampered ? 'text-amber-400' : 'text-zinc-300'
                          }`}
                        >
                          {verdict.confidencePercent}% yakin
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5 truncate">
                        {activeTitle}
                        {isRestored ? ' · Setelah pemulihan' : ''}
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
                  >
                    Ganti Foto
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="Kembali ke halaman unggah"
                    className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors"
                    title="Kembali"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Layman Humorous Comment (Ivan Gunawan / Reza Arap) */}
              {!isScanning && verdict && (
                <div className="px-5 sm:px-7 py-4 border-b border-zinc-800/70 bg-zinc-950/40">
                  <p className="text-sm text-zinc-200 leading-relaxed">
                    “{verdict.commentText}”
                  </p>
                  <p className="text-xs text-zinc-500 mt-1.5">— {verdict.commentSpeaker}</p>
                </div>
              )}

              {/* Photo Stage + Simple Toggle */}
              <div className="p-5 sm:p-7 flex flex-col gap-4">
                <div className="relative w-full min-h-[240px] sm:min-h-[340px] max-h-[480px] rounded-xl bg-zinc-950 border border-zinc-800/90 overflow-hidden flex items-center justify-center p-3">
                  {previewDataUrl && (
                    <img
                      src={
                        showEditedAreas && markedDataUrl && !isScanning
                          ? markedDataUrl
                          : previewDataUrl
                      }
                      alt={activeTitle || 'Foto yang sedang diperiksa'}
                      className={`max-h-[440px] max-w-full object-contain rounded-lg transition-opacity duration-200 ${
                        isScanning ? 'opacity-45' : 'opacity-100'
                      }`}
                    />
                  )}

                  {isScanning && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/45 backdrop-blur-[1px]">
                      <div className="w-40 h-1 rounded-full bg-zinc-800 overflow-hidden">
                        <div className="h-full w-1/2 bg-amber-500 rounded-full animate-pulse" />
                      </div>
                      <span className="text-xs font-medium text-zinc-200">
                        Menganalisis teks dan piksel foto...
                      </span>
                    </div>
                  )}
                </div>

                {/* Toggle & Secondary Actions Bar */}
                {!isScanning && verdict && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                    {/* Simple Toggle: Tandai Area Editan */}
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={showEditedAreas}
                        onClick={() => setShowEditedAreas((prev) => !prev)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                          showEditedAreas
                            ? 'bg-amber-500 border-amber-500'
                            : 'bg-zinc-800 border-zinc-700'
                        }`}
                      >
                        <span className="sr-only">Tandai Area Editan</span>
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-zinc-950 transition-transform ${
                            showEditedAreas ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-zinc-200">
                          Tandai Area Editan
                        </span>
                        {showEditedAreas && verdict.regionCount === 0 && (
                          <span className="text-xs text-zinc-500">
                            Tidak ditemukan area editan yang mencurigakan.
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Clean Secondary Utility Actions */}
                    <div className="flex flex-wrap items-center gap-2">
                      {verdict.isTampered && (
                        <button
                          type="button"
                          onClick={handleRestoreTamperedArea}
                          className="px-3.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/80 text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Wand2 className="w-3.5 h-3.5 text-amber-400" />
                          <span>Bersihkan Timpaan</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setIsTimpaModalOpen(true)}
                        className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Type className="w-3.5 h-3.5" />
                        <span>Timpa Teks Otomatis</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSendToEditor}
                        className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit Meme</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Progressive Disclosure Accordion: Lihat Analisis Teknis (Closed by Default) */}
              {!isScanning && analysisResult && (
                <div className="border-t border-zinc-800">
                  <button
                    type="button"
                    aria-expanded={isTechnicalOpen}
                    onClick={() => setIsTechnicalOpen((prev) => !prev)}
                    className="w-full px-5 sm:px-7 py-4 flex items-center justify-between text-left text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500"
                  >
                    <span>Lihat Analisis Teknis</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        isTechnicalOpen ? 'rotate-180 text-zinc-200' : ''
                      }`}
                    />
                  </button>

                  {isTechnicalOpen && (
                    <div className="px-5 sm:px-7 pb-6 pt-2 flex flex-col gap-6 border-t border-zinc-800/70 bg-zinc-950/50">
                      {/* Forensic View Mode Switcher */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <span className="text-xs font-medium text-zinc-400">
                          Lapisan Forensik Visual
                        </span>
                        <div className="inline-flex flex-wrap items-center gap-1 bg-zinc-900 p-1 rounded-lg border border-zinc-800">
                          {(
                            [
                              { id: 'normal', label: 'Citra Asli' },
                              { id: 'heatmap', label: 'Heatmap Anomali' },
                              { id: 'ela', label: 'Matrix ELA' },
                              { id: 'edge', label: 'Sobel Edge' },
                            ] as const
                          ).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setTechnicalView(mode.id)}
                              className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                technicalView === mode.id
                                  ? 'bg-zinc-800 text-zinc-100 font-semibold'
                                  : 'text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Forensic Image Output */}
                      <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 flex items-center justify-center max-h-[340px] overflow-hidden">
                        <img
                          src={
                            technicalView === 'normal'
                              ? previewDataUrl || ''
                              : technicalView === 'heatmap'
                              ? analysisResult.heatmapDataUrl
                              : technicalView === 'ela'
                              ? analysisResult.elaDataUrl
                              : analysisResult.edgeDataUrl
                          }
                          alt={`Visualisasi teknis ${technicalView}`}
                          className="max-h-[300px] max-w-full object-contain rounded-md"
                        />
                      </div>

                      {/* Numeric Metrics Row (Tabular Numerals) */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-zinc-800/80">
                        <div>
                          <span className="text-xs text-zinc-500">Gradien Sobel</span>
                          <p className="text-base font-mono font-medium text-zinc-100 tabular-nums mt-1">
                            {analysisResult.metrics.sobelEdgeGradient} px
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-zinc-500">Indeks Kotak Patch</span>
                          <p className="text-base font-mono font-medium text-zinc-100 tabular-nums mt-1">
                            {analysisResult.metrics.rectangularityIndex}
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-zinc-500">Delta Kompresi ELA</span>
                          <p className="text-base font-mono font-medium text-zinc-100 tabular-nums mt-1">
                            {analysisResult.metrics.jpegArtifactDelta} px
                          </p>
                        </div>
                        <div>
                          <span className="text-xs text-zinc-500">Varians Entropi</span>
                          <p className="text-base font-mono font-medium text-zinc-100 tabular-nums mt-1">
                            {analysisResult.metrics.entropyVariance}
                          </p>
                        </div>
                      </div>

                      {/* Clean Unboxed Model Info & Compact Log */}
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400 font-mono tabular-nums">
                          <span>Model {modelWeights.version}</span>
                          <span aria-hidden="true">·</span>
                          <span>Akurasi {modelWeights.accuracy}%</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {modelWeights.trainingSamples.toLocaleString('id-ID')} sampel latih
                          </span>
                        </div>

                        <div className="p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 font-mono text-[11px] text-zinc-400 flex flex-col gap-1 overflow-x-auto">
                          {analysisResult.engineerLog.map((line, idx) => (
                            <div key={idx} className="whitespace-nowrap">
                              {line}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Quick Sample Switcher Below Result */}
            <section aria-label="Coba foto contoh lain" className="flex flex-col gap-4 pt-2">
              <h2 className="text-sm font-medium text-zinc-400">Atau coba foto contoh</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {MEME_DATASET.map((item) => (
                  <SampleThumbnail
                    key={item.id}
                    item={item}
                    isActive={activeSampleId === item.id}
                    onSelect={handleSelectSample}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Minimal Auto-Timpa Modal */}
      {isTimpaModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auto-timpa-title"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsTimpaModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 flex flex-col gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="auto-timpa-title" className="text-base font-semibold text-zinc-100">
                  Timpa Teks Otomatis
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Tambahkan teks meme langsung ke foto ini lalu uji ulang detektornya.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTimpaModalOpen(false)}
                aria-label="Tutup dialog timpa teks"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {AUTO_TIMPA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyAutoTimpa(preset)}
                  className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-amber-500/70 hover:bg-zinc-900 text-left transition-colors flex flex-col gap-1"
                >
                  <span className="text-sm font-medium text-zinc-100">{preset.name}</span>
                  <span className="text-xs text-zinc-400">{preset.description}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
