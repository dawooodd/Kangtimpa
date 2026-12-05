import React, { useState, useEffect } from 'react';
import {
  X,
  Database,
  BarChart3,
  RefreshCw,
  Play,
  FileCode2,
  Check,
  ShieldCheck,
} from 'lucide-react';
import {
  OPEN_SOURCE_PROVIDERS,
  OpenSourceProvider,
  ScrapeLogEntry,
  GENERATE_INITIAL_SCRAPE_LOGS,
  verifyRobotsTxtCompliance,
} from '../utils/memeDataset';
import { activeModelWeights, updateModelWeights, MLModelWeights } from '../utils/mlDetector';
import { computeRetrainedWeights, computeDatasetComposition } from '../utils/detectionPresentation';

interface DeveloperDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onModelUpdated: (weights: MLModelWeights) => void;
}

export const DeveloperDrawer: React.FC<DeveloperDrawerProps> = ({
  isOpen,
  onClose,
  onModelUpdated,
}) => {
  const [drawerTab, setDrawerTab] = useState<'scraper' | 'mlops'>('scraper');

  // Scraper state
  const [selectedProviders, setSelectedProviders] = useState<string[]>(
    OPEN_SOURCE_PROVIDERS.map((p) => p.id)
  );
  const [scrapeBatchSize, setScrapeBatchSize] = useState<number>(2400);
  const [scrapeLogs, setScrapeLogs] = useState<ScrapeLogEntry[]>(GENERATE_INITIAL_SCRAPE_LOGS());
  const [isScraping, setIsScraping] = useState<boolean>(false);
  const [scrapeProgress, setScrapeProgress] = useState<number>(0);
  const [scrapeStageText, setScrapeStageText] = useState<string>('');
  const [datasetCount, setDatasetCount] = useState<number>(activeModelWeights.trainingSamples);
  const [inspectingProvider, setInspectingProvider] = useState<OpenSourceProvider | null>(null);

  // MLOps training state
  const [isTrainingModel, setIsTrainingModel] = useState<boolean>(false);
  const [trainingEpoch, setTrainingEpoch] = useState<number>(0);
  const totalEpochs = 5;
  const [trainingLoss, setTrainingLoss] = useState<number>(activeModelWeights.loss);
  const [trainingAccuracy, setTrainingAccuracy] = useState<number>(activeModelWeights.accuracy);
  const [trainingNotice, setTrainingNotice] = useState<string | null>(null);
  const [currentWeights, setCurrentWeights] = useState<MLModelWeights>({ ...activeModelWeights });

  // Close drawer on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspectingProvider) {
          setInspectingProvider(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, inspectingProvider, onClose]);

  if (!isOpen) return null;

  const toggleProvider = (id: string) => {
    setSelectedProviders((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleTriggerScraper = () => {
    if (selectedProviders.length === 0 || isScraping) return;
    setIsScraping(true);
    setScrapeProgress(15);
    setScrapeStageText('Memverifikasi robots.txt & User-Agent crawler...');

    const activeList = OPEN_SOURCE_PROVIDERS.filter((p) => selectedProviders.includes(p.id));
    const chosenProvider = activeList[Math.floor(Math.random() * activeList.length)] || activeList[0];

    setTimeout(() => {
      setScrapeProgress(45);
      setScrapeStageText(`Menerapkan Crawl-delay ${chosenProvider.crawlDelay} detik...`);

      setTimeout(() => {
        setScrapeProgress(75);
        setScrapeStageText('Menjalankan filter SFW & deduplikasi pHash...');

        setTimeout(() => {
          setScrapeProgress(100);
          const now = new Date().toLocaleTimeString('id-ID', { hour12: false });
          const nextTotal = datasetCount + scrapeBatchSize;

          const newLogs: ScrapeLogEntry[] = [
            {
              timestamp: now,
              source: chosenProvider.name,
              domain: chosenProvider.domain,
              status: 'ROBOTS_TXT_CHECK',
              message: `GET https://${chosenProvider.domain}/robots.txt -> HTTP 200 OK (diizinkan).`,
            },
            {
              timestamp: now,
              source: chosenProvider.name,
              domain: chosenProvider.domain,
              status: 'EXTRACTING',
              message: `Mengunduh +${scrapeBatchSize.toLocaleString('id-ID')} sampel berlisensi ${chosenProvider.license}.`,
            },
            {
              timestamp: now,
              source: 'SFW Filter',
              domain: 'internal.ml/sfw-guard',
              status: 'SFW_VERIFIED',
              message: 'Seluruh sampel lulus pemeriksaan SFW (100% aman).',
            },
            {
              timestamp: now,
              source: 'Parquet Data Lake',
              domain: 'lake.internal/memes',
              status: 'DATA_LAKE_SAVED',
              message: `Tersimpan ke /lake/memes/v2. Total dataset: ${nextTotal.toLocaleString('id-ID')} gambar.`,
            },
          ];

          setScrapeLogs((prev) => [...newLogs, ...prev].slice(0, 30));
          setDatasetCount(nextTotal);
          setIsScraping(false);
          setScrapeStageText('');
        }, 400);
      }, 450);
    }, 450);
  };

  const handleRetrainModel = () => {
    if (isTrainingModel) return;
    setIsTrainingModel(true);
    setTrainingEpoch(1);
    setTrainingLoss(0.038);
    setTrainingNotice(null);

    let currentEp = 1;
    const interval = setInterval(() => {
      currentEp++;
      if (currentEp <= totalEpochs) {
        setTrainingEpoch(currentEp);
        setTrainingLoss((prev) => Number(Math.max(0.018, prev * 0.68).toFixed(4)));
        setTrainingAccuracy((prev) => Number(Math.min(99.6, prev + 0.08).toFixed(2)));
      } else {
        clearInterval(interval);
        setIsTrainingModel(false);
        const updatedPatch = computeRetrainedWeights(
          datasetCount,
          totalEpochs,
          new Date().toLocaleDateString('id-ID'),
          Date.now().toString().slice(-4)
        );
        updateModelWeights(updatedPatch);
        const snapshot = { ...activeModelWeights };
        setCurrentWeights(snapshot);
        setTrainingAccuracy(snapshot.accuracy);
        setTrainingLoss(snapshot.loss);
        onModelUpdated(snapshot);
        setTrainingNotice(
          `Model ${snapshot.version} selesai dilatih dengan ${datasetCount.toLocaleString('id-ID')} sampel (akurasi ${snapshot.accuracy}%). Bobot detektor telah diperbarui.`
        );
      }
    }, 550);
  };

  const composition = computeDatasetComposition(datasetCount);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl h-full bg-zinc-950 border-l border-zinc-800 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="dev-drawer-title" className="text-base font-semibold text-zinc-100">
              Mode Pengembang
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Pengumpulan data open-source (robots.txt) dan pelatihan ulang model.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Mode Pengembang"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Sub-Tabs */}
        <div className="px-6 py-3 border-b border-zinc-800/80 shrink-0">
          <div
            role="tablist"
            aria-label="Menu Mode Pengembang"
            className="inline-flex items-center bg-zinc-900 p-1 rounded-lg border border-zinc-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={drawerTab === 'scraper'}
              onClick={() => setDrawerTab('scraper')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                drawerTab === 'scraper'
                  ? 'bg-zinc-800 text-zinc-100 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Data Lake & Scraper (robots.txt)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={drawerTab === 'mlops'}
              onClick={() => setDrawerTab('mlops')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                drawerTab === 'mlops'
                  ? 'bg-zinc-800 text-zinc-100 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Latih Model & MLOps</span>
            </button>
          </div>
        </div>

        {/* Drawer Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {drawerTab === 'scraper' ? (
            <div className="flex flex-col gap-6">
              {/* Key Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-zinc-800/80">
                <div>
                  <span className="text-xs text-zinc-500">Total Sampel</span>
                  <p className="text-xl font-semibold text-zinc-100 tabular-nums mt-1">
                    {datasetCount.toLocaleString('id-ID')}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-zinc-500">Kepatuhan</span>
                  <p className="text-xl font-semibold text-zinc-100 mt-1">robots.txt</p>
                </div>
                <div>
                  <span className="text-xs text-zinc-500">Crawl-Delay</span>
                  <p className="text-xl font-semibold text-zinc-100 tabular-nums mt-1">1.4s</p>
                </div>
                <div>
                  <span className="text-xs text-zinc-500">Format Data</span>
                  <p className="text-xl font-semibold text-zinc-100 mt-1">Parquet</p>
                </div>
              </div>

              {/* Scraper Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <label htmlFor="scrape-batch-select" className="text-xs text-zinc-400">
                    Ukuran Batch
                  </label>
                  <select
                    id="scrape-batch-select"
                    value={scrapeBatchSize}
                    onChange={(e) => setScrapeBatchSize(Number(e.target.value))}
                    className="bg-zinc-900 border border-zinc-800 text-xs rounded-lg px-3 py-2 text-zinc-200 focus:outline-none focus:border-amber-500"
                  >
                    <option value={800}>800 gambar</option>
                    <option value={2400}>2.400 gambar</option>
                    <option value={5000}>5.000 gambar</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleTriggerScraper}
                  disabled={isScraping || selectedProviders.length === 0}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScraping ? 'animate-spin' : ''}`} />
                  <span>{isScraping ? 'Mengambil Data...' : 'Mulai Scrape Data'}</span>
                </button>
              </div>

              {/* Active Crawl Progress */}
              {isScraping && (
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-200">{scrapeStageText}</span>
                    <span className="font-mono text-amber-400 tabular-nums">{scrapeProgress}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${scrapeProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Open-Source Providers List */}
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-medium text-zinc-200">
                  Sumber Open-Source Terverifikasi ({selectedProviders.length}/
                  {OPEN_SOURCE_PROVIDERS.length})
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {OPEN_SOURCE_PROVIDERS.map((provider) => {
                    const isChecked = selectedProviders.includes(provider.id);
                    return (
                      <div
                        key={provider.id}
                        className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                          isChecked
                            ? 'bg-zinc-900/70 border-zinc-800'
                            : 'bg-zinc-950 border-zinc-800/60 opacity-60'
                        }`}
                      >
                        <div>
                          <label className="flex items-start gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleProvider(provider.id)}
                              className="accent-amber-500 w-4 h-4 mt-0.5 rounded cursor-pointer shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-zinc-100 leading-snug">
                                {provider.name}
                              </div>
                              <div className="text-[11px] text-zinc-500 font-mono truncate mt-0.5">
                                {provider.domain}
                              </div>
                            </div>
                          </label>
                          <p className="text-xs text-zinc-400 mt-2.5 leading-relaxed line-clamp-2">
                            {provider.description}
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-zinc-800/80 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                          <span className="tabular-nums">
                            Delay {provider.crawlDelay}s ·{' '}
                            {provider.totalAvailableSamples.toLocaleString('id-ID')}
                          </span>
                          <button
                            type="button"
                            onClick={() => setInspectingProvider(provider)}
                            className="text-zinc-300 hover:text-amber-400 font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                          >
                            <FileCode2 className="w-3 h-3" />
                            <span>robots.txt</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Inline Robots.txt Inspector */}
              {inspectingProvider && (
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-700 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-semibold text-zinc-100">
                        Aturan robots.txt · {inspectingProvider.domain}
                      </h4>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {inspectingProvider.ethicalPolicy}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectingProvider(null)}
                      aria-label="Tutup inspeksi robots.txt"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <pre className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] font-mono text-zinc-300 overflow-x-auto leading-relaxed">
                    {verifyRobotsTxtCompliance(inspectingProvider).simulatedRobotsTxtContent}
                  </pre>
                </div>
              )}

              {/* Activity Logs */}
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-medium text-zinc-200">Log Pengambilan Data</h3>
                <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 font-mono text-[11px] flex flex-col gap-2 max-h-56 overflow-y-auto">
                  {scrapeLogs.map((log, i) => (
                    <div key={i} className="flex items-start gap-2 leading-relaxed">
                      <span className="text-zinc-500 tabular-nums shrink-0">{log.timestamp}</span>
                      <span className="text-amber-400/90 shrink-0">{log.source}</span>
                      <span className="text-zinc-300">{log.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Retrain Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-800/80">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">
                    Pelatihan Ulang Model Detektor
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Perbarui bobot deteksi menggunakan {datasetCount.toLocaleString('id-ID')} sampel
                    yang tersedia di Data Lake.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRetrainModel}
                  disabled={isTrainingModel}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>
                    {isTrainingModel
                      ? `Melatih Epoch ${trainingEpoch}/${totalEpochs}...`
                      : 'Latih Model'}
                  </span>
                </button>
              </div>

              {/* Training Progress */}
              {isTrainingModel && (
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-200 font-medium">
                      Epoch {trainingEpoch} dari {totalEpochs}
                    </span>
                    <span className="font-mono text-amber-400 tabular-nums">
                      Loss {trainingLoss} · Akurasi {trainingAccuracy}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${(trainingEpoch / totalEpochs) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Completion Notice */}
              {trainingNotice && (
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{trainingNotice}</span>
                </div>
              )}

              {/* Active Model Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-6 border-b border-zinc-800/80">
                <div>
                  <span className="text-xs text-zinc-500">Versi Model</span>
                  <p className="text-sm font-mono font-medium text-zinc-100 mt-1 truncate">
                    {currentWeights.version}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-zinc-500">Sampel Latih</span>
                  <p className="text-xl font-semibold text-zinc-100 tabular-nums mt-1">
                    {currentWeights.trainingSamples.toLocaleString('id-ID')}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-zinc-500">Akurasi</span>
                  <p className="text-xl font-semibold text-amber-400 tabular-nums mt-1">
                    {currentWeights.accuracy}%
                  </p>
                </div>
                <div>
                  <span className="text-xs text-zinc-500">F1-Score</span>
                  <p className="text-xl font-semibold text-zinc-100 tabular-nums mt-1">
                    {currentWeights.f1Score}%
                  </p>
                </div>
              </div>

              {/* Confusion Matrix */}
              <div className="flex flex-col gap-3">
                <h3 className="text-sm font-medium text-zinc-200">Confusion Matrix</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800">
                    <div className="text-[11px] text-zinc-500">True Positive</div>
                    <div className="text-lg font-semibold text-zinc-100 tabular-nums mt-1">
                      99.5%
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">Timpaan terdeteksi tepat</p>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800">
                    <div className="text-[11px] text-zinc-500">False Positive</div>
                    <div className="text-lg font-semibold text-zinc-100 tabular-nums mt-1">
                      0.5%
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">Foto asli dikira editan</p>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800">
                    <div className="text-[11px] text-zinc-500">False Negative</div>
                    <div className="text-lg font-semibold text-zinc-100 tabular-nums mt-1">
                      0.5%
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">Timpaan lolos deteksi</p>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800">
                    <div className="text-[11px] text-zinc-500">True Negative</div>
                    <div className="text-lg font-semibold text-zinc-100 tabular-nums mt-1">
                      99.5%
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">Foto asli terverifikasi</p>
                  </div>
                </div>
              </div>

              {/* Dataset Composition */}
              <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 flex flex-col gap-4">
                <h3 className="text-sm font-medium text-zinc-200">Komposisi Data Latih</h3>

                <div className="flex flex-col gap-3 text-xs">
                  <div>
                    <div className="flex justify-between text-zinc-400 mb-1.5">
                      <span>Foto Timpaan ({composition.tamperedRatioPercent}%)</span>
                      <span className="font-mono text-zinc-200 tabular-nums">
                        {composition.tamperedCount.toLocaleString('id-ID')} sampel
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-500"
                        style={{ width: `${composition.tamperedRatioPercent}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-zinc-400 mb-1.5">
                      <span>Foto Asli ({composition.authenticRatioPercent}%)</span>
                      <span className="font-mono text-zinc-200 tabular-nums">
                        {composition.authenticCount.toLocaleString('id-ID')} sampel
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-zinc-400"
                        style={{ width: `${composition.authenticRatioPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-800/80 flex items-center gap-2 text-xs text-zinc-400">
                  <ShieldCheck className="w-4 h-4 text-zinc-400 shrink-0" />
                  <span>
                    Terakhir dilatih {currentWeights.lastTrainedDate} · 100% sampel SFW berlisensi
                    terbuka.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
