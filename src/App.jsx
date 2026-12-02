import { Route, Routes, useLocation } from 'react-router-dom';
import AppRoutes from './routes.jsx';
import ForgotPasswordPage from './features/auth/pages/ForgotPasswordPage.jsx';
import { useAuth } from './hooks/useAuth.js';
import { useBranding } from './hooks/useBranding.js';
import { useRealtime } from './hooks/useRealtime.js';
import { useTheme } from './hooks/useTheme.js';
import LoginPage from './features/auth/pages/LoginPage.jsx';
import BookingPage from './features/public/pages/BookingPage.jsx';
import StopMailPage from './features/public/pages/StopMailPage.jsx';
import InvestorRoomPage from './features/public/pages/InvestorRoomPage.jsx';

// Decides what to show from the sign-in state: loading, an error, the sign-in pages, or the app.
export default function App() {
  const { status, user, error, retry } = useAuth();
  const { productName } = useBranding();
  // Live updates run only while someone is signed in.
  useRealtime(status === 'signedIn' ? user.id : null);
  // Called here so the theme is applied on every screen, including the sign-in page.
  useTheme();
  const { pathname } = useLocation();

  // A customer's page: shown to anyone, signed in or not.
  if (
    pathname.startsWith('/book/') ||
    pathname.startsWith('/stop-mail/') ||
    pathname.startsWith('/room/')
  ) {
    return (
      <Routes>
        <Route path="/book/:slug" element={<BookingPage />} />
        <Route path="/stop-mail/:token" element={<StopMailPage />} />
        {/* An investor's personal data-room link (decision 0018). */}
        <Route path="/room/:code" element={<InvestorRoomPage />} />
      </Routes>
    );
  }

  if (status === 'loading') {
    return (
      <p className="p-8 text-text-muted" role="status">
        Loading…
      </p>
    );
  }

  if (status === 'error') {
    return (
      <div className="p-8">
        <p className="text-danger" role="alert">
          {error}
        </p>
        <button
          type="button"
          className="mt-4 rounded-md border border-border bg-surface px-3 py-1.5"
          onClick={() => retry()}
        >
          Try again
        </button>
      </div>
    );
  }

  if (status === 'signedOut') {
    return (
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        {/* Any other address shows the sign-in page, so a deep link still works after signing in. */}
        <Route path="*" element={<LoginPage productName={productName} />} />
      </Routes>
    );
  }

  return <AppRoutes productName={productName} />;
}
