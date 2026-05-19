import { Component } from 'solid-js';
import { DataLoader } from './components/DataLoader';
import { DisplaySettings } from './components/DisplaySettings';
import { DefectFilter } from './components/DefectFilter';
import { ReflectivityFilter } from './components/ReflectivityFilter';
import { ClippingPanel } from './components/ClippingPanel';
import { Statistics } from './components/Statistics';
import { ExportPanel } from './components/ExportPanel';
import { ErrorMessage } from './components/ErrorMessage';

const App: Component = () => {
  return (
    <div class="app">
      <header class="header">
        <h1>晶圆缺陷分析控制面板</h1>
        <p class="subtitle">半导体光刻缺陷 3D 点云可视化系统</p>
      </header>

      <main class="main-content">
        <ErrorMessage />
        <DataLoader />
        <DisplaySettings />
        <ReflectivityFilter />
        <ClippingPanel />
        <DefectFilter />
        <Statistics />
        <ExportPanel />
      </main>

      <footer class="footer">
        <p>© 2024 半导体制造缺陷分析系统</p>
      </footer>
    </div>
  );
};

export { App };
