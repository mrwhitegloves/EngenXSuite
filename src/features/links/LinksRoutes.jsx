import { Navigate, Route, Routes } from 'react-router-dom';
import LinkLoginsPage from './pages/LinkLoginsPage.jsx';
import LinksPage from './pages/LinksPage.jsx';
import LinkTrackingPage from './pages/LinkTrackingPage.jsx';

// /links: the cards; /links/tracking: who opened which software; /links/:id/logins: the login
// ids of one software (docs/LINK_LOGIN.md).
export default function LinksRoutes() {
  return (
    <Routes>
      <Route index element={<LinksPage />} />
      <Route path="tracking" element={<LinkTrackingPage />} />
      <Route path=":id/logins" element={<LinkLoginsPage />} />
      <Route path="*" element={<Navigate to="/links" replace />} />
    </Routes>
  );
}
