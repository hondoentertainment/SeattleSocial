import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarCheck, CalendarClock, CalendarX } from 'lucide-react';
import MembersOnly from '../components/MembersOnly';
import { Empty } from '../components/ui';
import { useApp } from '../context/AppContext';
import { timeAgo } from '../utils/dates';

const ICONS = { rsvp_confirmed: CalendarCheck, waitlist_in: CalendarCheck, event_reminder: Bell, event_changed: CalendarClock, event_cancelled: CalendarX };

function Notifications() {
  const { notifications, unreadCount, refreshNotifications, markNotificationsRead } = useApp();
  useEffect(() => { void refreshNotifications().catch(() => {}); }, [refreshNotifications]);
  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex items-center justify-between gap-4 mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
        {unreadCount > 0 && <button onClick={() => void markNotificationsRead().catch(() => {})} className="btn-small">Mark all read</button>}
      </div>
      {notifications.length === 0
        ? <Empty icon="🔔" title="All caught up"><p>Reminders and changes for events you're going to show up here.</p></Empty>
        : (
          <ul className="space-y-2">
            {notifications.map(n => {
              const Icon = ICONS[n.type] ?? Bell;
              return (
                <li key={n.id} className={`rounded-xl p-4 shadow-sm border flex gap-3 ${n.isRead ? 'bg-white border-transparent' : 'bg-primary-50 border-primary-300'}`}>
                  <Icon className="w-5 h-5 mt-0.5 shrink-0 text-primary-700" aria-hidden />
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-3"><p className="font-semibold text-gray-900">{!n.isRead && <span className="sr-only">Unread: </span>}{n.title}</p><span className="text-xs text-gray-600 shrink-0">{timeAgo(n.createdAt)}</span></div>
                    <p className="text-sm text-gray-700">{n.message}</p>
                    {n.eventId && <Link to={`/events/${n.eventId}`} className="text-sm text-primary-700 font-medium hover:underline">View event</Link>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
    </main>
  );
}

export default function NotificationsPage() {
  return <MembersOnly title="Notifications" reason="Sign in to see reminders and changes for your events."><Notifications /></MembersOnly>;
}
