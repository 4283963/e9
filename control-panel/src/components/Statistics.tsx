import { Component, onMount, createEffect } from 'solid-js';
import { stats, loadStats, isLoading } from '../store';
import { DEFECT_TYPE_INFO } from '../types';

const Statistics: Component = () => {
  const s = stats();
  const loading = isLoading();

  onMount(() => {
    loadStats();
  });

  return (
    <div class="card">
      <h2>统计信息</h2>

      {loading && <div style="text-align: center; padding: 20px;"><span class="loading"></span></div>}

      {!loading && s && (
        <>
          <div class="stats-grid">
            <div class="stat-item">
              <div class="stat-value">{s.totalPoints?.toLocaleString() || '--'}</div>
              <div class="stat-label">总点数</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{s.totalDefects?.toLocaleString() || '--'}</div>
              <div class="stat-label">总缺陷数</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{s.octreeNodes?.toLocaleString() || '--'}</div>
              <div class="stat-label">八叉树节点</div>
            </div>
            <div class="stat-item">
              <div class="stat-value">{s.totalDefects && s.totalPoints ? ((s.totalDefects / s.totalPoints) * 100).toFixed(2) + '%' : '--'}</div>
              <div class="stat-label">缺陷率</div>
            </div>
          </div>

          {s.defectCounts && (
            <div style="margin-top: 20px;">
              <div style="font-size: 12px; color: #9ca3af; margin-bottom: 12px;">缺陷分布</div>
              {Object.entries(s.defectCounts).map(([type, count]) => {
                const info = DEFECT_TYPE_INFO[Number(type)];
                if (!info) return null;
                const percentage = s.totalPoints ? ((count as number) / s.totalPoints) * 100 : 0;
                return (
                  <div style="margin-bottom: 8px;">
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 4px;">
                      <span style="display: flex; align-items: center; gap: 6px;">
                        <span class="color-dot" style={{ background: info.color }} />
                        {info.name}
                      </span>
                      <span>{(count as number).toLocaleString()} ({percentage.toFixed(2)}%)</span>
                    </div>
                    <div style="height: 6px; background: #1f2937; border-radius: 3px; overflow: hidden;">
                      <div
                        style={{
                          height: '100%',
                          background: info.color,
                          width: `${Math.min(percentage * 5, 100)}%`,
                          borderRadius: '3px',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {!loading && !s && (
        <div style="text-align: center; color: #6b7280; padding: 20px;">
          暂无数据，请先加载点云文件
        </div>
      )}
    </div>
  );
};

export { Statistics };
