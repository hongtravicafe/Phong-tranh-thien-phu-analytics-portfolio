import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { CatalogPage, HomePage } from './features/storefront';
import { ConfiguratorPage } from './features/configurator';
import { VisualizerPage } from './features/visualizer';
import { InsightsPage } from './features/insights';
import { OpsPage } from './features/ops';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/configure" element={<ConfiguratorPage />} />
          <Route path="/visualizer" element={<VisualizerPage />} />
          <Route path="/insights" element={<InsightsPage />} />
          <Route path="/ops" element={<OpsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
