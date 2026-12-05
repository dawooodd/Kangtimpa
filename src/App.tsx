import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  RotateCcw,
  RotateCw,
  LayoutTemplate,
  Upload,
  Layers,
  Copy,
  Check,
  Download,
  HelpCircle,
} from 'lucide-react';
import { Header, MainTab } from './components/Header';
import { Toolbar } from './components/Toolbar';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { TextPropertiesPanel } from './components/TextPropertiesPanel';
import { PatchPropertiesPanel } from './components/PatchPropertiesPanel';
import { StickerPropertiesPanel } from './components/StickerPropertiesPanel';
import { TemplateModal } from './components/TemplateModal';
import { ExportModal } from './components/ExportModal';
import { LayerListModal } from './components/LayerListModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { PhotoCheckerView } from './components/PhotoCheckerView';
import { DeveloperDrawer } from './components/DeveloperDrawer';
import { MEME_TEMPLATES } from './utils/templates';
import { activeModelWeights, MLModelWeights } from './utils/mlDetector';
import {
  EditorLayer,
  TextLayer,
  PatchLayer,
  StickerLayer,
  BrushStrokeLayer,
  ToolMode,
  MemeTemplate,
} from './types';
import { renderLayer, applyCanvasFilter } from './utils/canvasRenderer';

export const App: React.FC = () => {
  // Primary Navigation: "Cek Foto" (default) vs "Edit Meme"
  const [activeTab, setActiveTab] = useState<MainTab>('check');
  const [isDeveloperDrawerOpen, setIsDeveloperDrawerOpen] = useState<boolean>(false);
  const [modelWeights, setModelWeights] = useState<MLModelWeights>({ ...activeModelWeights });

  // Studio Template / Uploaded Image
  const [currentTemplate, setCurrentTemplate] = useState<MemeTemplate>(MEME_TEMPLATES[0]);
  const [uploadedImage, setUploadedImage] = useState<HTMLImageElement | null>(null);
  const studioFileInputRef = useRef<HTMLInputElement>(null);

  // Canvas Dimensions for Ivan Gunawan meme (736 x 731)
  const [canvasWidth, setCanvasWidth] = useState<number>(736);
  const [canvasHeight, setCanvasHeight] = useState<number>(731);

  // Layers & Selection
  const [layers, setLayers] = useState<EditorLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);

  // Undo / Redo History
  const [history, setHistory] = useState<EditorLayer[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Responsive zoom for mobile screens
  const getResponsiveZoom = (w: number = 736) => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return Math.min(0.9, Math.max(0.24, (window.innerWidth - 24) / w));
    }
    return 0.85;
  };

  // Active Tool Mode
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [currentFilter, setCurrentFilter] = useState<
    'none' | 'meme_boost' | 'deep_fried' | 'photocopy' | 'vintage'
  >('none');
  const [zoom, setZoom] = useState<number>(() => getResponsiveZoom(736));

  // Load default Ivan Gunawan base image for Edit Meme studio
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      setUploadedImage(img);
      setCanvasWidth(img.width);
      setCanvasHeight(img.height);
      setZoom(getResponsiveZoom(img.width));
    };
    img.src = '/assets/aistudio/image_232299d1.png';
  }, []);

  // Adapt zoom on resize
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setZoom(getResponsiveZoom(canvasWidth));
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [canvasWidth]);

  // Studio Modals
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isLayersModalOpen, setIsLayersModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isQuickCopied, setIsQuickCopied] = useState(false);

  // Eyedropper target tracking
  const [eyedropperTarget, setEyedropperTarget] = useState<string | null>(null);

  const pushHistory = useCallback(
    (newLayers: EditorLayer[]) => {
      setHistory((prev) => {
        const upToCurrent = prev.slice(0, historyIndex + 1);
        return [...upToCurrent, newLayers];
      });
      setHistoryIndex((prev) => prev + 1);
    },
    [historyIndex]
  );

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      setHistoryIndex(prevIdx);
      setLayers(history[prevIdx]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setLayers(history[nextIdx]);
    }
  };

  const handleAddText = () => {
    const newText: TextLayer = {
      id: `text-${Date.now()}`,
      type: 'text',
      x: Math.round(canvasWidth / 2),
      y: Math.round(canvasHeight / 2),
      rotation: 0,
      opacity: 1,
      text: 'TEKS TIMPAAN DISINI',
      fontSize: 48,
      fontFamily: 'Impact',
      fillColor: '#ffffff',
      strokeColor: '#000000',
      strokeWidth: 4,
      backgroundColor: '',
      backgroundPadding: 0,
      backgroundBorderRadius: 0,
      align: 'center',
      bold: true,
      italic: false,
      uppercase: true,
      shadowColor: '',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
    };
    const updated = [...layers, newText];
    setLayers(updated);
    setSelectedLayerId(newText.id);
    setToolMode('select');
    pushHistory(updated);
  };

  const handleAddPatch = () => {
    const newPatch: PatchLayer = {
      id: `patch-${Date.now()}`,
      type: 'patch',
      x: Math.round(canvasWidth / 2 - 150),
      y: Math.round(canvasHeight / 2 - 50),
      rotation: 0,
      opacity: 1,
      width: 300,
      height: 100,
      shape: 'rect',
      fillColor: '#ffffff',
      borderColor: '#000000',
      borderWidth: 0,
      borderRadius: 8,
      blur: 0,
    };
    const updated = [...layers, newPatch];
    setLayers(updated);
    setSelectedLayerId(newPatch.id);
    setToolMode('select');
    pushHistory(updated);
  };

  const handleAddSticker = () => {
    const newSticker: StickerLayer = {
      id: `sticker-${Date.now()}`,
      type: 'sticker',
      stickerType: 'stamp',
      content: 'DISETUJUI KANG TIMPA',
      badgeColor: '#dc2626',
      x: Math.round(canvasWidth / 2 - 100),
      y: Math.round(canvasHeight / 2 - 40),
      rotation: -10,
      opacity: 0.95,
      width: 200,
      height: 80,
    };
    const updated = [...layers, newSticker];
    setLayers(updated);
    setSelectedLayerId(newSticker.id);
    setToolMode('select');
    pushHistory(updated);
  };

  const handleAddBrushStroke = (stroke: BrushStrokeLayer) => {
    const updated = [...layers, stroke];
    setLayers(updated);
    pushHistory(updated);
  };

  const handleUpdateLayer = (id: string, updatedProps: Partial<EditorLayer>) => {
    setLayers((prev) =>
      prev.map((l) => (l.id === id ? ({ ...l, ...updatedProps } as EditorLayer) : l))
    );
  };

  const handleCommitLayerUpdate = () => {
    pushHistory(layers);
  };

  const handleDeleteLayer = (id: string) => {
    const updated = layers.filter((l) => l.id !== id);
    setLayers(updated);
    if (selectedLayerId === id) setSelectedLayerId(null);
    pushHistory(updated);
  };

  const handleDuplicateLayer = (id: string) => {
    const target = layers.find((l) => l.id === id);
    if (!target) return;
    const duplicated: EditorLayer = {
      ...JSON.parse(JSON.stringify(target)),
      id: `${target.type}-${Date.now()}`,
      x: target.x + 20,
      y: target.y + 20,
    };
    const updated = [...layers, duplicated];
    setLayers(updated);
    setSelectedLayerId(duplicated.id);
    pushHistory(updated);
  };

  const handleMoveLayerUp = (id: string) => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx === -1 || idx === layers.length - 1) return;
    const updated = [...layers];
    const temp = updated[idx];
    updated[idx] = updated[idx + 1];
    updated[idx + 1] = temp;
    setLayers(updated);
    pushHistory(updated);
  };

  const handleMoveLayerDown = (id: string) => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx <= 0) return;
    const updated = [...layers];
    const temp = updated[idx];
    updated[idx] = updated[idx - 1];
    updated[idx - 1] = temp;
    setLayers(updated);
    pushHistory(updated);
  };

  const handleToggleHide = (id: string) => {
    const updated = layers.map((l) => (l.id === id ? { ...l, hidden: !l.hidden } : l));
    setLayers(updated);
    pushHistory(updated);
  };

  const handleToggleLock = (id: string) => {
    const updated = layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l));
    setLayers(updated);
    pushHistory(updated);
  };

  const handleTriggerEyedropper = (targetProp: string) => {
    setEyedropperTarget(targetProp);
    setToolMode('eyedropper');
  };

  const handleColorPicked = (color: string) => {
    if (selectedLayerId && eyedropperTarget) {
      handleUpdateLayer(selectedLayerId, { [eyedropperTarget]: color });
      handleCommitLayerUpdate();
    }
    setEyedropperTarget(null);
  };

  const handleSelectTemplate = (template: MemeTemplate) => {
    setCurrentTemplate(template);

    if (template.imageSrc) {
      const img = new Image();
      img.onload = () => {
        setUploadedImage(img);
        setCanvasWidth(img.width);
        setCanvasHeight(img.height);
        setZoom(getResponsiveZoom(img.width));
      };
      img.src = template.imageSrc;
    } else {
      setUploadedImage(null);
      let w = 1280;
      let h = 720;
      if (template.aspectRatio === '1:1') {
        w = 1000;
        h = 1000;
      } else if (template.aspectRatio === '9:16') {
        w = 720;
        h = 1280;
      } else if (template.aspectRatio === '4:3') {
        w = 1000;
        h = 750;
      }
      setCanvasWidth(w);
      setCanvasHeight(h);
      setZoom(getResponsiveZoom(w));
    }

    const initial = (template.initialLayers as EditorLayer[]) || [];
    setLayers(initial);
    setSelectedLayerId(null);
    setHistory([initial]);
    setHistoryIndex(0);
  };

  const handleLoadImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        setUploadedImage(img);
        setCanvasWidth(img.width);
        setCanvasHeight(img.height);
        const targetZoom = Math.min(1, Math.min(900 / img.width, 600 / img.height));
        setZoom(Math.max(0.2, targetZoom));
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleLoadImageFile(e.target.files[0]);
    }
  };

  const generateExportDataUrl = useCallback(
    (format: 'image/png' | 'image/jpeg', quality: number): string => {
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = canvasWidth;
      exportCanvas.height = canvasHeight;
      const ctx = exportCanvas.getContext('2d');
      if (!ctx) return '';

      if (uploadedImage) {
        ctx.drawImage(uploadedImage, 0, 0, canvasWidth, canvasHeight);
      } else if (currentTemplate) {
        currentTemplate.generateBaseCanvas(ctx, canvasWidth, canvasHeight);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      }

      layers.forEach((l) => renderLayer(ctx, l, false));

      if (currentFilter !== 'none') {
        applyCanvasFilter(ctx, canvasWidth, canvasHeight, currentFilter);
      }

      return exportCanvas.toDataURL(format, quality);
    },
    [canvasWidth, canvasHeight, uploadedImage, currentTemplate, layers, currentFilter]
  );

  const handleQuickCopy = async () => {
    const url = generateExportDataUrl('image/png', 1.0);
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      setIsQuickCopied(true);
      setTimeout(() => setIsQuickCopied(false), 2000);
    } catch {
      navigator.clipboard.writeText(url);
      setIsQuickCopied(true);
      setTimeout(() => setIsQuickCopied(false), 2000);
    }
  };

  // Keyboard shortcuts active only inside Edit Meme tab
  useEffect(() => {
    if (activeTab !== 'edit' || isDeveloperDrawerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedLayerId) {
          e.preventDefault();
          handleDeleteLayer(selectedLayerId);
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }

      if (e.key === 'Escape') {
        setSelectedLayerId(null);
        setToolMode('select');
      }

      if (e.key.toLowerCase() === 'v') setToolMode('select');
      if (e.key.toLowerCase() === 't') handleAddText();
      if (e.key.toLowerCase() === 'p') handleAddPatch();
      if (e.key.toLowerCase() === 'b') setToolMode('brush');

      if (selectedLayerId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        setLayers((prev) =>
          prev.map((l) => {
            if (l.id !== selectedLayerId) return l;
            let nx = l.x;
            let ny = l.y;
            if (e.key === 'ArrowUp') ny -= step;
            if (e.key === 'ArrowDown') ny += step;
            if (e.key === 'ArrowLeft') nx -= step;
            if (e.key === 'ArrowRight') nx += step;
            return { ...l, x: nx, y: ny };
          })
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, isDeveloperDrawerOpen, selectedLayerId, layers, historyIndex, history]);

  // Transfer image from Cek Foto directly into Edit Meme
  const handleOpenInEditor = (img: HTMLImageElement) => {
    setUploadedImage(img);
    setCanvasWidth(img.width);
    setCanvasHeight(img.height);
    setZoom(getResponsiveZoom(img.width));
    setLayers([]);
    setSelectedLayerId(null);
    setHistory([[]]);
    setHistoryIndex(0);
    setActiveTab('edit');
  };

  const activeLayer = layers.find((l) => l.id === selectedLayerId);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100">
      {/* Minimal 2-Tab Header + Mode Pengembang Gear */}
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenDeveloperDrawer={() => setIsDeveloperDrawerOpen(true)}
      />

      {/* Main Content Area */}
      <div className={activeTab === 'check' ? 'flex-1 flex flex-col overflow-hidden' : 'hidden'}>
        <PhotoCheckerView
          modelWeights={modelWeights}
          onOpenInEditor={handleOpenInEditor}
        />
      </div>

      {activeTab === 'edit' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Contextual Studio Action Bar */}
          <div className="h-12 bg-zinc-950 border-b border-zinc-800/80 px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 select-none overflow-x-auto">
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyIndex <= 0}
                aria-label="Urungkan"
                title="Undo (Ctrl+Z)"
                className={`p-2 rounded-lg transition-colors ${
                  historyIndex > 0
                    ? 'text-zinc-300 hover:bg-zinc-900'
                    : 'text-zinc-600 cursor-not-allowed'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyIndex >= history.length - 1}
                aria-label="Ulangi"
                title="Redo (Ctrl+Y)"
                className={`p-2 rounded-lg transition-colors ${
                  historyIndex < history.length - 1
                    ? 'text-zinc-300 hover:bg-zinc-900'
                    : 'text-zinc-600 cursor-not-allowed'
                }`}
              >
                <RotateCw className="w-4 h-4" />
              </button>

              <div className="h-4 w-px bg-zinc-800 mx-1" />

              <button
                type="button"
                onClick={() => setIsTemplateModalOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <LayoutTemplate className="w-3.5 h-3.5 text-zinc-400" />
                <span>Template</span>
              </button>

              <input
                ref={studioFileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleUploadImage}
              />
              <button
                type="button"
                onClick={() => studioFileInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-zinc-400" />
                <span>Foto</span>
              </button>

              <button
                type="button"
                onClick={() => setIsLayersModalOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="w-3.5 h-3.5 text-zinc-400" />
                <span className="tabular-nums">Layer ({layers.length})</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsShortcutsModalOpen(true)}
                aria-label="Pintasan keyboard"
                title="Pintasan Keyboard"
                className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition-colors"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleQuickCopy}
                className="hidden sm:inline-flex px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                {isQuickCopied ? (
                  <Check className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-zinc-400" />
                )}
                <span>{isQuickCopied ? 'Tersalin' : 'Salin'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsExportModalOpen(true)}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh</span>
              </button>
            </div>
          </div>

          {/* Studio Editor Workspace */}
          <div className="flex-1 flex overflow-hidden relative">
            <Toolbar
              currentMode={toolMode}
              onSetMode={setToolMode}
              onAddText={handleAddText}
              onAddPatch={handleAddPatch}
              onAddSticker={handleAddSticker}
              currentFilter={currentFilter}
              onSetFilter={setCurrentFilter}
              zoom={zoom}
              onZoomIn={() => setZoom((z) => Math.min(2.5, z + 0.15))}
              onZoomOut={() => setZoom((z) => Math.max(0.2, z - 0.15))}
              onResetZoom={() => setZoom(getResponsiveZoom(canvasWidth))}
            />

            <CanvasWorkspace
              currentTemplate={currentTemplate}
              uploadedImage={uploadedImage}
              canvasWidth={canvasWidth}
              canvasHeight={canvasHeight}
              layers={layers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={setSelectedLayerId}
              onUpdateLayer={handleUpdateLayer}
              onAddBrushStroke={handleAddBrushStroke}
              toolMode={toolMode}
              onSetToolMode={setToolMode}
              eyedropperTarget={eyedropperTarget}
              onColorPicked={handleColorPicked}
              currentFilter={currentFilter}
              zoom={zoom}
              onPasteImage={handleLoadImageFile}
            />

            {activeLayer && activeLayer.type === 'text' && (
              <TextPropertiesPanel
                layer={activeLayer as TextLayer}
                onChange={(upd) => handleUpdateLayer(activeLayer.id, upd)}
                onDelete={() => handleDeleteLayer(activeLayer.id)}
                onDuplicate={() => handleDuplicateLayer(activeLayer.id)}
                onBringForward={() => handleMoveLayerUp(activeLayer.id)}
                onSendBackward={() => handleMoveLayerDown(activeLayer.id)}
                onTriggerEyedropper={handleTriggerEyedropper}
                onClose={() => setSelectedLayerId(null)}
              />
            )}

            {activeLayer && activeLayer.type === 'patch' && (
              <PatchPropertiesPanel
                layer={activeLayer as PatchLayer}
                onChange={(upd) => handleUpdateLayer(activeLayer.id, upd)}
                onDelete={() => handleDeleteLayer(activeLayer.id)}
                onDuplicate={() => handleDuplicateLayer(activeLayer.id)}
                onBringForward={() => handleMoveLayerUp(activeLayer.id)}
                onSendBackward={() => handleMoveLayerDown(activeLayer.id)}
                onTriggerEyedropper={handleTriggerEyedropper}
                onClose={() => setSelectedLayerId(null)}
              />
            )}

            {activeLayer && activeLayer.type === 'sticker' && (
              <StickerPropertiesPanel
                layer={activeLayer as StickerLayer}
                onChange={(upd) => handleUpdateLayer(activeLayer.id, upd)}
                onDelete={() => handleDeleteLayer(activeLayer.id)}
                onDuplicate={() => handleDuplicateLayer(activeLayer.id)}
                onBringForward={() => handleMoveLayerUp(activeLayer.id)}
                onSendBackward={() => handleMoveLayerDown(activeLayer.id)}
                onClose={() => setSelectedLayerId(null)}
              />
            )}
          </div>
        </div>
      )}

      {/* Developer Mode Drawer (Data Lake & Scraper + MLOps) */}
      <DeveloperDrawer
        isOpen={isDeveloperDrawerOpen}
        onClose={() => setIsDeveloperDrawerOpen(false)}
        onModelUpdated={(weights) => setModelWeights(weights)}
      />

      {/* Studio Modals */}
      <TemplateModal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        onSelectTemplate={handleSelectTemplate}
        currentTemplateId={currentTemplate.id}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        getExportDataUrl={generateExportDataUrl}
        width={canvasWidth}
        height={canvasHeight}
      />

      <LayerListModal
        isOpen={isLayersModalOpen}
        onClose={() => setIsLayersModalOpen(false)}
        layers={layers}
        selectedLayerId={selectedLayerId}
        onSelectLayer={setSelectedLayerId}
        onToggleHide={handleToggleHide}
        onToggleLock={handleToggleLock}
        onDeleteLayer={handleDeleteLayer}
        onDuplicateLayer={handleDuplicateLayer}
        onMoveUp={handleMoveLayerUp}
        onMoveDown={handleMoveLayerDown}
      />

      <ShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />
    </div>
  );
};

export default App;
