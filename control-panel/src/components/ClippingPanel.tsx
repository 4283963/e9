import { Component, Show } from 'solid-js';
import { renderSettings, updateClippingPlane } from '../store';

const ClippingPanel: Component = () => {
  const settings = renderSettings();

  return (
    <div class="card">
      <h2>截面切片分析</h2>

      <div class="toggle-row">
        <label style="font-size: 13px; color: #d1d5db;">启用裁剪平面</label>
        <div
          class={`toggle ${settings.clippingPlane.enabled ? 'active' : ''}`}
          onClick={() => updateClippingPlane({ enabled: !settings.clippingPlane.enabled })}
        />
      </div>

      <Show when={settings.clippingPlane.enabled}>
        <div style="margin-top: 16px;">
          <div class="control-group">
            <label>X 轴角度</label>
            <input
              type="range"
              min="-1"
              max="1"
              step="0.01"
              value={settings.clippingPlane.normalX}
              onInput={(e) => updateClippingPlane({ normalX: parseFloat(e.target.value) })}
            />
            <div class="value-display">
              <span>{settings.clippingPlane.normalX.toFixed(2)}</span>
            </div>
          </div>

          <div class="control-group">
            <label>Y 轴角度</label>
            <input
              type="range"
              min="-1"
              max="1"
              step="0.01"
              value={settings.clippingPlane.normalY}
              onInput={(e) => updateClippingPlane({ normalY: parseFloat(e.target.value) })}
            />
            <div class="value-display">
              <span>{settings.clippingPlane.normalY.toFixed(2)}</span>
            </div>
          </div>

          <div class="control-group">
            <label>Z 轴角度</label>
            <input
              type="range"
              min="-1"
              max="1"
              step="0.01"
              value={settings.clippingPlane.normalZ}
              onInput={(e) => updateClippingPlane({ normalZ: parseFloat(e.target.value) })}
            />
            <div class="value-display">
              <span>{settings.clippingPlane.normalZ.toFixed(2)}</span>
            </div>
          </div>

          <div class="control-group">
            <label>截面位置</label>
            <input
              type="range"
              min="-200"
              max="200"
              step="1"
              value={settings.clippingPlane.distance}
              onInput={(e) => updateClippingPlane({ distance: parseFloat(e.target.value) })}
            />
            <div class="value-display">
              <span>{settings.clippingPlane.distance.toFixed(0)}</span>
            </div>
          </div>

          <div class="toggle-row" style="margin-top: 16px;">
            <label style="font-size: 13px; color: #d1d5db;">显示缺陷密度热力图</label>
            <div
              class={`toggle ${settings.clippingPlane.showIsolines ? 'active' : ''}`}
              onClick={() => updateClippingPlane({ showIsolines: !settings.clippingPlane.showIsolines })}
            />
          </div>

          <Show when={settings.clippingPlane.showIsolines}>
            <div class="control-group" style="margin-top: 16px;">
              <label>热力图阈值</label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={settings.clippingPlane.isolineLevel}
                onInput={(e) => updateClippingPlane({ isolineLevel: parseFloat(e.target.value) })}
              />
              <div class="value-display">
                <span>{settings.clippingPlane.isolineLevel.toFixed(2)}</span>
              </div>
            </div>

            <div style="margin-top: 16px; padding: 12px; background: rgba(31, 41, 55, 0.5); border-radius: 6px;">
              <div style="font-size: 11px; color: #9ca3af; margin-bottom: 8px;">颜色图例</div>
              <div style="height: 12px; border-radius: 6px; background: linear-gradient(to right, #0000ff, #0080ff, #00ff80, #ffff00, #ff0000);" />
              <div style="display: flex; justify-content: space-between; font-size: 10px; color: #6b7280; margin-top: 4px;">
                <span>低</span>
                <span>中</span>
                <span>高</span>
              </div>
            </div>
          </Show>
        </div>
      </Show>
    </div>
  );
};

export { ClippingPanel };
