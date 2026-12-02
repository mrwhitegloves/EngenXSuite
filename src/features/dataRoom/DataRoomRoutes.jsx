import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import PageHeader from '../../components/layout/PageHeader.jsx';
import ContentTab from './pages/ContentTab.jsx';
import CustomersTab from './pages/CustomersTab.jsx';
import InvestorDetailPage from './pages/InvestorDetailPage.jsx';
import InvestorsTab from './pages/InvestorsTab.jsx';
import OverviewTab from './pages/OverviewTab.jsx';
import RoomSettingsTab from './pages/RoomSettingsTab.jsx';

// The investor data room (decision 0018, docs/DATA_ROOM.md): one screen with tabs.
const TABS = [
  { to: '', label: 'Overview', end: true },
  { to: 'investors', label: 'Investors' },
  { to: 'content', label: 'Content' },
  { to: 'customers', label: 'Customers' },
  { to: 'settings', label: 'Room settings' },
];

function Tabs() {
  return (
    <nav
      aria-label="Data room sections"
      className="mb-4 flex gap-1 overflow-x-auto border-b border-border"
    >
      {TABS.map((tab) => (
        <NavLink
          key={tab.label}
          to={tab.to ? `/data-room/${tab.to}` : '/data-room'}
          end={tab.end}
          className={({ isActive }) =>
            `-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brand ${
              isActive
                ? 'border-brand text-text'
                : 'border-transparent text-text-muted hover:text-text'
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}

function Layout({ children }) {
  return (
    <>
      <PageHeader
        title="Data room"
        description="Documents for investors, each with a personal link, an NDA and a watermark."
      />
      <Tabs />
      {children}
    </>
  );
}

export default function DataRoomRoutes() {
  return (
    <Routes>
      <Route
        index
        element={
          <Layout>
            <OverviewTab />
          </Layout>
        }
      />
      <Route
        path="investors"
        element={
          <Layout>
            <InvestorsTab />
          </Layout>
        }
      />
      <Route path="investors/:id" element={<InvestorDetailPage />} />
      <Route
        path="content"
        element={
          <Layout>
            <ContentTab />
          </Layout>
        }
      />
      <Route
        path="customers"
        element={
          <Layout>
            <CustomersTab />
          </Layout>
        }
      />
      <Route
        path="settings"
        element={
          <Layout>
            <RoomSettingsTab />
          </Layout>
        }
      />
      <Route path="*" element={<Navigate to="/data-room" replace />} />
    </Routes>
  );
}
