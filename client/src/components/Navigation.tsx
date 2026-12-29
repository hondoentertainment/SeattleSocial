import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Bell, Calendar, LayoutDashboard, Menu, Search, User, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import AuthModal from './AuthModal';
import type { AuthMode } from './AuthModal';

const LINKS = [
  { to: '/', label: 'Discover', Icon: Search },
  { to: '/calendar', label: 'My events', Icon: Calendar },
  { to: '/organizer', label: 'List an event', Icon: LayoutDashboard },
];

export default function Navigation() {
  const { user, unreadCount, isAuthLoading } = useApp();
  const [open, setOpen] = useState(false);
  const [auth, setAuth] = useState<AuthMode | null>(null);
  const links = user ? [
    ...LINKS,
    { to: '/notifications', label: unreadCount ? `Notifications (${unreadCount})` : 'Notifications', Icon: Bell },
    { to: '/profile', label: 'Profile', Icon: User },
  ] : LINKS;

  const signInButtons = !user && !isAuthLoading && (
    <>
      <button onClick={() => { setAuth('login'); setOpen(false); }} className="text-gray-700 hover:text-primary-700 font-medium px-3 py-2">Sign in</button>
      <button onClick={() => { setAuth('register'); setOpen(false); }} className="btn-primary !px-4 !py-2">Join free</button>
    </>
  );
  const items = links.map(({ to, label, Icon }) => (
    <NavLink key={to} to={to} end onClick={() => setOpen(false)}
      className={({ isActive }) => `flex items-center gap-1.5 py-2 font-medium transition-colors ${isActive ? 'text-primary-700' : 'text-gray-700 hover:text-primary-700'}`}>
      <Icon className="w-5 h-5" aria-hidden />{label}
    </NavLink>
  ));

  return (
    <header className="bg-white shadow-md sticky top-0 z-40">
      {auth && <AuthModal defaultMode={auth} onClose={() => setAuth(null)} />}
      <nav aria-label="Main" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/" className="text-2xl font-bold text-primary-700"><span aria-hidden>🔥 </span>SeattleSocial</Link>
          <div className="hidden lg:flex items-center gap-6">{items}{signInButtons}</div>
          <button className="lg:hidden p-2 text-gray-700" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
        {open && <div className="lg:hidden border-t border-gray-200 py-3 flex flex-col items-start gap-1">{items}{signInButtons}</div>}
      </nav>
    </header>
  );
}
