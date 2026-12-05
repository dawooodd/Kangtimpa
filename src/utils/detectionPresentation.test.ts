import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSampleDisplay,
  getLaymanVerdict,
  computeRetrainedWeights,
  computeDatasetComposition,
  mergeSuspectedRegions,
} from './detectionPresentation';
import type { MLAnalysisResult } from './mlDetector';

test('formatSampleDisplay returns short everyday labels without technical provider names', () => {
  const igun = formatSampleDisplay({
    id: 'ds-igun',
    title: 'Ivan Gunawan: "Kalo Nimpa Dipikir Mas!"',
  });
  assert.equal(igun.shortTitle, 'Ivan Gunawan');
  assert.equal(igun.ariaLabel, 'Coba foto contoh Ivan Gunawan');

  const fallback = formatSampleDisplay({
    id: 'ds-custom',
    title: 'Wikimedia: Contoh Foto (CC0)',
  });
  assert.equal(fallback.shortTitle, 'Contoh Foto');
  assert.ok(!fallback.shortTitle.toLowerCase().includes('wikimedia'));
});

test('getLaymanVerdict produces clear Indonesian status and Ivan Gunawan / Reza Arap quote', () => {
  const baseResult: MLAnalysisResult = {
    isTampered: true,
    tamperScore: 88,
    confidence: 94.2,
    label: 'HASIL TIMPAAN (TERDETEKSI KARYA KANG TIMPA)',
    verdictTitle: 'Ivan Gunawan: "Kalo Nimpa Dipikir Mas!"',
    verdictMemeQuote: 'Raw quote',
    suspectedRegions: [
      { x: 10, y: 10, width: 50, height: 20, suspicionScore: 90, tamperType: 'teks_impact_tajam' },
    ],
    heatmapDataUrl: '',
    elaDataUrl: '',
    edgeDataUrl: '',
    engineerLog: [],
    humorousVerdict: '',
    metrics: {
      entropyVariance: 12,
      colorUniformitySpike: 20,
      edgeInconsistency: 45,
      jpegArtifactDelta: 4.2,
      sobelEdgeGradient: 60,
      rectangularityIndex: 30,
    },
  };

  const tamperedVerdict = getLaymanVerdict(baseResult);
  assert.equal(tamperedVerdict.statusLabel, 'Terindikasi Timpaan');
  assert.equal(tamperedVerdict.confidencePercent, 94);
  assert.equal(tamperedVerdict.commentSpeaker, 'Ivan Gunawan');
  assert.equal(tamperedVerdict.regionCount, 1);

  const authenticVerdict = getLaymanVerdict({
    ...baseResult,
    isTampered: false,
    confidence: 97.4,
    verdictTitle: 'Reza Arap: "Approved by Gamers Ganteng!"',
    suspectedRegions: [],
  });
  assert.equal(authenticVerdict.statusLabel, 'Foto Asli');
  assert.equal(authenticVerdict.confidencePercent, 97);
  assert.equal(authenticVerdict.commentSpeaker, 'Reza Arap');
  assert.equal(authenticVerdict.regionCount, 0);
});

test('computeRetrainedWeights returns bounded accuracy and updated weights', () => {
  const weights = computeRetrainedWeights(15050, 5, '04/12/2026', '1234');
  assert.equal(weights.version, 'v2.4-OpenScraped-1234');
  assert.equal(weights.trainingSamples, 15050);
  assert.ok((weights.accuracy ?? 0) >= 99.2 && (weights.accuracy ?? 0) <= 99.6);
  assert.equal(weights.solidPatchWeight, 375);
});

test('computeDatasetComposition preserves exact total sum', () => {
  const comp = computeDatasetComposition(12650);
  assert.equal(comp.tamperedCount + comp.authenticCount, 12650);
  assert.equal(comp.tamperedRatioPercent, 62);
  assert.equal(comp.authenticRatioPercent, 38);
});

test('mergeSuspectedRegions consolidates adjacent blocks while keeping distant regions separate', () => {
  const merged = mergeSuspectedRegions([
    { x: 10, y: 10, width: 20, height: 20 },
    { x: 35, y: 12, width: 20, height: 20 },
    { x: 300, y: 300, width: 40, height: 30 },
  ]);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0], { x: 10, y: 10, width: 45, height: 22 });
  assert.deepEqual(merged[1], { x: 300, y: 300, width: 40, height: 30 });
});
