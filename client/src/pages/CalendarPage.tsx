import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus } from 'lucide-react';
import CalendarFeed from '../components/CalendarFeed';
import EventCard from '../components/EventCard';
import EventImage from '../components/EventImage';
import { Empty, ErrorNote } from '../components/ui';
import { useApp } from '../context/AppContext';
import type { RSVP } from '../types';
import { errorText } from '../utils/api';
import { downloadIcs } from '../utils/calendar';
import { formatDay, formatWhen, seattleNow } from '../utils/dates';

export default function CalendarPage() {
  const { user, events, rsvps, waits, savedIds, leave, refreshEvents, refreshPlans } = useApp();
  const [error, setError] = useState('');
  useEffect(() => { void refreshEvents(); }, [refreshEvents]);

  useEffect(() => { if (user) void refreshPlans().catch(() => {}); }, [user, refreshPlans]);

  const now = seattleNow();
  const upcoming = rsvps.filter(r => r.event.endTime > now).sort((a, b) => a.event.startTime.localeCompare(b.event.startTime));
  const past = rsvps.filter(r => r.event.endTime <= now).reverse();
  const saved = events.filter(e => savedIds.has(e.id));

  const cancel = async (rsvp: RSVP) => {
    if (!window.confirm(`Take yourself off the list for ${rsvp.event.title}?`)) return;
    setError('');
    try { await leave(rsvp.eventId); } catch (err) { setError(errorText(err)); }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-gray-900">My events</h1>
        {upcoming.length > 0 && (
          <button onClick={() => downloadIcs(upcoming.map(r => r.event), 'seattlesocial')} className="btn-small"><CalendarPlus className="w-4 h-4" aria-hidden />Add all to my calendar</button>
        )}
      </div>
      <ErrorNote>{error}</ErrorNote>
      {rsvps.length === 0 && waits.length === 0 && saved.length === 0 && (
        <Empty icon="🎟️" title="Nothing here yet"><p>Events you save or say you're going to show up here.</p><Link to="/" className="btn-primary inline-block">Find an event</Link></Empty>
      )}
      {upcoming.length > 0 && <Section title="Going">{upcoming.map(r => <Row key={r.eventId} rsvp={r} onCancel={() => void cancel(r)} />)}</Section>}
      {waits.length > 0 && (
        <Section title="Waiting for a spot">{waits.map(w => (
          <li key={w.eventId} className="bg-white rounded-xl shadow-md p-4">
            <Link to={`/events/${w.eventId}`} className="font-bold text-gray-900 hover:text-primary-700">{w.title}</Link>
            <p className="text-sm text-gray-600">{formatDay(w.startTime)}. You're number {w.place} in line{w.spots > 1 && ` for ${w.spots} spots`}.</p>
          </li>
        ))}</Section>
      )}
      {saved.length > 0 && (
        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-1">Saved</h2>
          {!user && <p className="text-sm text-gray-600 mb-4">Kept in this browser. Sign in to have them everywhere.</p>}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">{saved.map(e => <EventCard key={e.id} event={e} />)}</div>
        </section>
      )}
      {user && <CalendarFeed />}
      {past.length > 0 && <Section title="Past">{past.map(r => <Row key={r.eventId} rsvp={r} />)}</Section>}
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2 className="text-xl font-bold text-gray-900 mb-4">{title}</h2><ul className="space-y-4">{children}</ul></section>;
}

function Row({ rsvp: { event, spots, dueAtDoor }, onCancel }: { rsvp: RSVP; onCancel?: () => void }) {
  return (
    <li className="bg-white rounded-xl shadow-md overflow-hidden flex items-center">
      <EventImage event={event} className="w-24 self-stretch min-h-24 shrink-0 !text-3xl" />
      <div className="flex-1 min-w-0 p-4">
        <Link to={`/events/${event.id}`} className="font-bold text-gray-900 hover:text-primary-700">{event.title}</Link>
        <p className="text-sm text-gray-600">{formatWhen(event)}</p>
        <p className="text-sm text-gray-600">{event.venue.name}, {event.venue.neighborhood}</p>
        <p className="text-sm text-gray-600">{spots} {spots === 1 ? 'spot' : 'spots'}{dueAtDoor > 0 && `, $${dueAtDoor} to the organizer`}</p>
      </div>
      {onCancel && <button onClick={onCancel} aria-label={`Can't make it to ${event.title}`} className="p-4 text-sm font-medium text-gray-600 hover:text-red-700">Can't make it</button>}
    </li>
  );
}
