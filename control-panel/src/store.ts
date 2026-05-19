import { createSignal, createEffect } from 'solid-js';
import { RenderSettings, DefectType, PointCloudStats } from './types';

const [renderSettings, setRenderSettings] = createSignal<RenderSettings>({
  pointSize: 2.0,
  blendMode: 'alpha',
  visibleDefectTypes: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]),
  minReflectivity: 0.0,
  maxReflectivity: 1.0,
  colorByReflectivity: false,
  clippingPlane: {
    enabled: false,
    normalX: 0,
    normalY: 0,
    normalZ: 1,
    distance: 0,
    showIsolines: true,
    isolineLevel: 0.5,
  },
});

const [stats, setStats] = createSignal<PointCloudStats | null>(null);
const [isLoading, setIsLoading] = createSignal(false);
const [error, setError] = createSignal<string | null>(null);
const [rendererUrl, setRendererUrl] = createSignal('http://localhost:5173');
const [apiUrl, setApiUrl] = createSignal('http://localhost:8080');

function updateSettings(partial: Partial<RenderSettings>) {
  setRenderSettings(prev => {
    const next = { ...prev, ...partial };
    if (partial.clippingPlane) {
      next.clippingPlane = { ...prev.clippingPlane, ...partial.clippingPlane };
    }
    return next;
  });
}

function updateClippingPlane(partial: Partial<RenderSettings['clippingPlane']>) {
  setRenderSettings(prev => ({
    ...prev,
    clippingPlane: { ...prev.clippingPlane, ...partial },
  }));
}

function toggleDefectType(type: DefectType) {
  setRenderSettings(prev => {
    const newSet = new Set(prev.visibleDefectTypes);
    if (newSet.has(type)) {
      newSet.delete(type);
    } else {
      newSet.add(type);
    }
    return { ...prev, visibleDefectTypes: newSet };
  });
}

function selectAllDefects() {
  setRenderSettings(prev => ({
    ...prev,
    visibleDefectTypes: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]),
  }));
}

function deselectAllDefects() {
  setRenderSettings(prev => ({
    ...prev,
    visibleDefectTypes: new Set(),
  }));
}

async function loadStats() {
  setIsLoading(true);
  setError(null);
  try {
    const response = await fetch(`${apiUrl()}/api/stats`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    setStats(data);
  } catch (e) {
    setError(e instanceof Error ? e.message : '加载失败');
  } finally {
    setIsLoading(false);
  }
}

async function loadFromServer() {
  setIsLoading(true);
  setError(null);
  try {
    await fetch(`${rendererUrl()}/api/load`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'server' }),
    });
    await loadStats();
  } catch (e) {
    setError(e instanceof Error ? e.message : '加载失败');
  } finally {
    setIsLoading(false);
  }
}

function loadDemoData() {
  setIsLoading(true);
  setError(null);
  fetch(`${rendererUrl()}/api/load-demo`, {
    method: 'POST',
  }).then(() => {
    setIsLoading(false);
  }).catch(e => {
    setError(e.message);
    setIsLoading(false);
  });
}

function exportReport(format: 'json' | 'csv') {
  if (!stats()) {
    setError('没有数据可导出');
    return;
  }

  const s = stats()!;
  const report = {
    totalPoints: s.totalPoints,
    totalDefects: s.totalDefects,
    defectCounts: s.defectCounts,
    generatedAt: new Date().toISOString(),
  };

  let content: string;
  let filename: string;
  let mimeType: string;

  if (format === 'json') {
    content = JSON.stringify(report, null, 2);
    filename = `defect-report-${Date.now()}.json`;
    mimeType = 'application/json';
  } else {
    const DEFECT_NAMES: Record<number, string> = {
      0: '正常', 1: '颗粒污染', 2: '划痕', 3: '残留物', 4: '桥接',
      5: '开路', 6: '短路', 7: '图形缺失', 8: '铜残留'
    };
    let csv = '缺陷类型,数量\n';
    for (const [type, count] of Object.entries(report.defectCounts)) {
      csv += `"${DEFECT_NAMES[Number(type)] || type}",${count}\n`;
    }
    csv += `\n总点数,${report.totalPoints}\n`;
    csv += `总缺陷数,${report.totalDefects}\n`;
    csv += `生成时间,${report.generatedAt}\n`;
    content = csv;
    filename = `defect-report-${Date.now()}.csv`;
    mimeType = 'text/csv';
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

createEffect(() => {
  const settings = renderSettings();
  fetch(`${rendererUrl()}/api/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...settings,
      visibleDefectTypes: Array.from(settings.visibleDefectTypes),
    }),
  }).catch(() => {});
});

export {
  renderSettings,
  setRenderSettings,
  stats,
  setStats,
  isLoading,
  setIsLoading,
  error,
  setError,
  rendererUrl,
  setRendererUrl,
  apiUrl,
  setApiUrl,
  updateSettings,
  updateClippingPlane,
  toggleDefectType,
  selectAllDefects,
  deselectAllDefects,
  loadStats,
  loadFromServer,
  loadDemoData,
  exportReport,
};
