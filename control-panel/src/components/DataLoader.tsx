import { Component } from 'solid-js';
import { loadFromServer, loadDemoData, isLoading, apiUrl, setApiUrl, rendererUrl, setRendererUrl } from '../store';

const DataLoader: Component = () => {
  const loading = isLoading();

  return (
    <div class="card">
      <h2>数据加载</h2>

      <div class="control-group">
        <label>API 服务器地址</label>
        <input
          type="text"
          value={apiUrl()}
          onInput={(e) => setApiUrl(e.target.value)}
          style="width: 100%; padding: 10px 14px; background: #1f2937; border: 1px solid #374151; border-radius: 8px; color: #e0e0e0; font-size: 13px;"
        />
      </div>

      <div class="control-group">
        <label>渲染器地址</label>
        <input
          type="text"
          value={rendererUrl()}
          onInput={(e) => setRendererUrl(e.target.value)}
          style="width: 100%; padding: 10px 14px; background: #1f2937; border: 1px solid #374151; border-radius: 8px; color: #e0e0e0; font-size: 13px;"
        />
      </div>

      <div class="btn-row">
        <button class="btn" onClick={loadFromServer} disabled={loading}>
          {loading ? <span class="loading"></span> : '从服务器加载'}
        </button>
        <button class="btn btn-secondary" onClick={loadDemoData} disabled={loading}>
          {loading ? <span class="loading"></span> : '加载演示数据'}
        </button>
      </div>
    </div>
  );
};

export { DataLoader };
