import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import Navigation from './components/Navigation';
import { Empty } from './components/ui';
import { AppProvider } from './context/AppContext';
import CalendarPage from './pages/CalendarPage';
import EventDetailPage from './pages/EventDetailPage';
import GuestListPage from './pages/GuestListPage';
import HomePage from './pages/HomePage';
import NotificationsPage from './pages/NotificationsPage';
import OrganizerDashboard from './pages/OrganizerDashboard';
import ProfilePage from './pages/ProfilePage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <main className="max-w-xl mx-auto px-4 py-20">
      <Empty icon="🧭" title="Page not found"><p>That address doesn't lead anywhere.</p><Link to="/" className="btn-primary inline-block">See what's on</Link></Empty>
    </main>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="min-h-screen flex flex-col">
          <Navigation />
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/events" element={<HomePage />} />
              <Route path="/events/:id" element={<EventDetailPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/organizer" element={<OrganizerDashboard />} />
              <Route path="/organizer/:id/guests" element={<GuestListPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
          <footer className="bg-gray-900 text-gray-300 text-sm px-4 py-8 text-center">
            Public events come from the{' '}
            <a href="https://data.seattle.gov/d/dm95-f8w5" className="underline hover:text-white">City of Seattle's permit data</a>. Always check with the organizer before you go.
          </footer>
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
