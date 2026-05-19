import { PointCloudRenderer } from './renderer/PointCloudRenderer';
import { DataLoader } from './data/DataLoader';
import vertexShader from './shaders/vertex.wgsl?raw';
import fragmentShader from './shaders/fragment.wgsl?raw';
import computeShader from './shaders/compute.wgsl?raw';
import clippingShader from './shaders/clipping.wgsl?raw';
import { RenderSettings, DefectType, DEFECT_TYPE_NAMES, DEFECT_TYPE_COLORS } from './types';

class PointCloudViewer {
  private renderer: PointCloudRenderer;
  private dataLoader: DataLoader;
  private canvas: HTMLCanvasElement;
  private stats: { totalPoints: number; totalDefects: number; defectCounts: Record<DefectType, number> } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new PointCloudRenderer(canvas, {
      vertex: vertexShader,
      fragment: fragmentShader,
      compute: computeShader,
      clipping: clippingShader,
    });
    this.dataLoader = new DataLoader();
  }

  async init(): Promise<void> {
    await this.renderer.init();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.animate();
  }

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = this.canvas.clientWidth * dpr;
    this.canvas.height = this.canvas.clientHeight * dpr;
    this.renderer.resize();
  }

  private animate(): void {
    this.renderer.render();
    requestAnimationFrame(() => this.animate());
  }

  async loadFromServer(): Promise<void> {
    const data = await this.dataLoader.loadAll();
    this.renderer.setPointCloudData(data);
    this.stats = await this.dataLoader.getStats();
  }

  loadDemoData(pointCount: number = 500000): void {
    const data = this.dataLoader.generateDemoData(pointCount);
    this.renderer.setPointCloudData(data);
    this.stats = null;
  }

  setSettings(settings: Partial<RenderSettings>): void {
    this.renderer.setSettings(settings);
  }

  getSettings(): RenderSettings {
    return this.renderer.getSettings();
  }

  getStats() {
    return this.stats;
  }

  async getVisibleCount(): Promise<number> {
    return await this.renderer.getVisibleCount();
  }

  exportReport(format: 'csv' | 'json'): string {
    if (!this.stats) {
      throw new Error('No data loaded');
    }

    const report = {
      totalPoints: this.stats.totalPoints,
      totalDefects: this.stats.totalDefects,
      defectCounts: this.stats.defectCounts,
      generatedAt: new Date().toISOString(),
    };

    if (format === 'json') {
      return JSON.stringify(report, null, 2);
    } else {
      let csv = '缺陷类型,数量,颜色\n';
      for (const [type, count] of Object.entries(report.defectCounts)) {
        const name = DEFECT_TYPE_NAMES[Number(type) as DefectType] || type;
        const color = DEFECT_TYPE_COLORS[Number(type) as DefectType] || [0, 0, 0];
        csv += `"${name}",${count},"rgb(${color.map(c => Math.round(c * 255)).join(', ')})"\n`;
      }
      csv += `\n总点数,${report.totalPoints}\n`;
      csv += `总缺陷数,${report.totalDefects}\n`;
      csv += `生成时间,${report.generatedAt}\n`;
      return csv;
    }
  }
}

const canvas = document.getElementById('canvas') as HTMLCanvasElement;
const viewer = new PointCloudViewer(canvas);

viewer.init().then(() => {
  viewer.loadDemoData(2000000);
  console.log('Viewer initialized with demo data');
});

(window as any).viewer = viewer;
