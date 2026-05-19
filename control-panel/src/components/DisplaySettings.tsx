import { Component } from 'solid-js';
import { renderSettings, updateSettings } from '../store';

const DisplaySettings: Component = () => {
  const settings = renderSettings();

  return (
    <div class="card">
      <h2>显示设置</h2>

      <div class="control-group">
        <label>点大小</label>
        <input
          type="range"
          min="0.5"
          max="8"
          step="0.1"
          value={settings.pointSize}
          onInput={(e) => updateSettings({ pointSize: parseFloat(e.target.value) })}
        />
        <div class="value-display">
          <span>{settings.pointSize.toFixed(1)}</span>
        </div>
      </div>

      <div class="control-group">
        <label>混合模式</label>
        <select
          value={settings.blendMode}
          onChange={(e) => updateSettings({ blendMode: e.target.value as any })}
        >
          <option value="alpha">Alpha 混合</option>
          <option value="additive">加法混合</option>
          <option value="opaque">不透明</option>
        </select>
      </div>

      <div class="toggle-row">
        <label style="font-size: 13px; color: #d1d5db;">按反射率着色</label>
        <div
          class={`toggle ${settings.colorByReflectivity ? 'active' : ''}`}
          onClick={() => updateSettings({ colorByReflectivity: !settings.colorByReflectivity })}
        />
      </div>
    </div>
  );
};

export { DisplaySettings };
