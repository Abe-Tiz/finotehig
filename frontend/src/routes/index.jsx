import { Routes, Route } from 'react-router-dom';
import { PublicSiteRoutes } from '../public-site/routes/publicRoutes';
import { PlatformRoutes } from '../platform/routes/platformRoutes';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/app/*" element={<PlatformRoutes />} />
      <Route path="/*" element={<PublicSiteRoutes />} />
    </Routes>
  );
}