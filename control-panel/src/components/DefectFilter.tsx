import { Component } from 'solid-js';
import { renderSettings, toggleDefectType, selectAllDefects, deselectAllDefects } from '../store';
import { DefectType, DEFECT_TYPE_INFO } from '../types';

const DefectFilter: Component = () => {
  const settings = renderSettings();

  return (
    <div class="card">
      <h2>缺陷类型过滤</h2>

      <div class="btn-row" style="margin-bottom: 16px;">
        <button class="btn btn-secondary" onClick={selectAllDefects}>全选</button>
        <button class="btn btn-secondary" onClick={deselectAllDefects}>全不选</button>
      </div>

      <div class="checkbox-grid">
        {Object.entries(DEFECT_TYPE_INFO).map(([id, info]) => {
          const defectId = Number(id) as DefectType;
          const isChecked = settings.visibleDefectTypes.has(defectId);
          return (
            <label class="checkbox-item">
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleDefectType(defectId)}
              />
              <span class="color-dot" style={{ background: info.color }} />
              <span>{info.name}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
};

export { DefectFilter };
