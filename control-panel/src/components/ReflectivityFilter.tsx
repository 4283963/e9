import { Component } from 'solid-js';
import { renderSettings, updateSettings } from '../store';

const ReflectivityFilter: Component = () => {
  const settings = renderSettings();

  return (
    <div class="card">
      <h2>反射率过滤</h2>

      <div class="control-group">
        <label>最小反射率</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={settings.minReflectivity}
          onInput={(e) => updateSettings({ minReflectivity: parseFloat(e.target.value) })}
        />
        <div class="value-display">
          <span>{settings.minReflectivity.toFixed(2)}</span>
        </div>
      </div>

      <div class="control-group">
        <label>最大反射率</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={settings.maxReflectivity}
          onInput={(e) => updateSettings({ maxReflectivity: parseFloat(e.target.value) })}
        />
        <div class="value-display">
          <span>{settings.maxReflectivity.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
};

export { ReflectivityFilter };
