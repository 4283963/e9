import { Component } from 'solid-js';
import { exportReport, stats } from '../store';

const ExportPanel: Component = () => {
  const s = stats();

  return (
    <div class="card">
      <h2>导出报告</h2>

      <div style="margin-bottom: 16px; font-size: 12px; color: #9ca3af;">
        导出缺陷分析报告，支持 JSON 和 CSV 格式
      </div>

      <div class="btn-row">
        <button
          class="btn"
          onClick={() => exportReport('json')}
          disabled={!s}
        >
          导出 JSON
        </button>
        <button
          class="btn btn-secondary"
          onClick={() => exportReport('csv')}
          disabled={!s}
        >
          导出 CSV
        </button>
      </div>

      {!s && (
        <div style="font-size: 11px; color: #6b7280; text-align: center; margin-top: 8px;">
          请先加载数据后再导出报告
        </div>
      )}
    </div>
  );
};

export { ExportPanel };
