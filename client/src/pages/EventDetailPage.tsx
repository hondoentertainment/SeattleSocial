import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, BookmarkCheck, Calendar, CalendarPlus, ExternalLink, MapPin, Share2, Users } from 'lucide-react';
import AuthModal from '../components/AuthModal';
import { FomoBadge, SourceTag } from '../components/EventCard';
import EventImage from '../components/EventImage';
import { Empty, ErrorNote, Spinner } from '../components/ui';
import { useApp } from '../context/AppContext';
import { getCategory } from '../data/options';
import type { Event } from '../types';
import { api, ApiError, errorText } from '../utils/api';
import { downloadIcs, getGoogleCalendarUrl, getMapUrl } from '../utils/calendar';
import { formatDay, formatTime, formatWhen, seattleNow } from '../utils/dates';
import { priceText } from '../utils/price';
import { getFomo, spotsLeft } from '../utils/fomoIndex';

export default function EventDetailPage() {
  const { id = '' } = useParams();
  const { events } = useApp();
  const [loaded, setLoaded] = useState<{ id: string; event?: Event; error?: string }>({ id: '' });

  useEffect(() => {
    let current = true;
    api.event(id)
      .then(({ event }) => { if (current) setLoaded({ id, event }); })
      .catch(err => { if (current) setLoaded({ id, error: err instanceof ApiError && err.status === 404 ? '' : errorText(err) }); });
    return () => { current = false; };
  }, [id]);

  // The shared list holds the live "going" count. Past and hidden events are only in the direct answer.
  const event = events.find(e => e.id === id) ?? (loaded.id === id ? loaded.event : undefined);
  if (event) return <EventDetail key={id} event={event} />;
  if (loaded.id !== id) return <Spinner label="Loading event..." />;
  return (
    <main className="max-w-xl mx-auto px-4 py-20">
      <Empty icon="🎟️" title={loaded.error ? "This event didn't load" : 'Event not found'}>
        <p>{loaded.error || 'It may have been called off or taken down.'}</p>
        <Link to="/" className="btn-primary inline-block">See what's on</Link>
      </Empty>
    </main>
  );
}

function EventDetail({ event }: { event: Event }) {
  const { user, rsvps, waits, savedIds, join, leave, wait, stopWaiting, refreshPlans, toggleSaved } = useApp();
  const [showAuth, setShowAuth] = useState(false);
  const [spots, setSpots] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => { if (user) void refreshPlans().catch(() => {}); }, [user, refreshPlans]);

  const now = seattleNow();
  const over = event.endTime <= now;
  const rsvp = rsvps.find(r => r.eventId === event.id);
  const waiting = waits.find(w => w.eventId === event.id);
  const isSaved = savedIds.has(event.id);
  const left = spotsLeft(event);
  const fomo = over ? null : getFomo(event, now);
  const mostSpots = Math.min(10, left ?? 10);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError('');
    setNote('');
    try { await action(); setNote(done); } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  };

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: event.title, url }).catch(() => {}); // closing the share sheet is not an error
    } else {
      await run(() => navigator.clipboard.writeText(url), 'Link copied.');
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {showAuth && <AuthModal defaultMode="register" onClose={() => setShowAuth(false)} />}
      <Link to="/" className="inline-flex items-center gap-2 text-gray-700 hover:text-primary-700 mb-5"><ArrowLeft className="w-5 h-5" aria-hidden />All events</Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <EventImage event={event} className="w-full h-56 md:h-72 rounded-2xl text-7xl" />
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="bg-gray-200 text-gray-800 px-3 py-1 rounded-full text-sm font-semibold">{getCategory(event.category).label}</span>
              <SourceTag event={event} />
              {!over && <FomoBadge event={event} />}
              {!event.isPublished && <span className="bg-gray-800 text-white px-3 py-1 rounded-full text-sm font-semibold">Hidden: only you can see this</span>}
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 break-words">{event.title}</h1>
            <p className="text-gray-600 mt-2">Hosted by {event.organizerName}</p>
          </div>

          {event.source === 'sample' && (
            <p className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-lg">This is a made-up event that shows how the site works. The host and venue aren't real.</p>
          )}

          <section className="bg-white rounded-xl shadow-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-3">About this event</h2>
            <p className="text-gray-700 leading-relaxed whitespace-pre-line break-words">{event.description}</p>
            {event.url && (
              <a href={event.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 mt-4 text-primary-700 font-medium hover:underline">
                See the city's permit list<ExternalLink className="w-4 h-4" aria-hidden />
              </a>
            )}
            {event.tags.length > 0 && (
              <ul aria-label="Tags" className="mt-5 flex flex-wrap gap-2">{event.tags.map(t => <li key={t} className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm">#{t}</li>)}</ul>
            )}
          </section>

          {fomo && (
            <section className="bg-white rounded-xl shadow-md p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-1">FOMO score: {fomo.score} of 100</h2>
              <p className="text-gray-600 text-sm">{fomo.fill} of 75 for how full it is, and {fomo.soon} of 25 for how soon it starts.</p>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 self-start bg-white rounded-xl shadow-xl p-6 space-y-5">
          <div>
            <div className={`text-3xl font-bold ${event.price === 0 ? 'text-green-700' : 'text-gray-900'}`}>{priceText(event.price)}</div>
            {event.price !== null && event.price > 0 && <p className="text-sm text-gray-600">Per person, paid to the organizer. Nothing is charged here.</p>}
          </div>
          <ul className="space-y-4 text-gray-900">
            <li className="flex gap-3"><Calendar className="w-5 h-5 text-gray-500 mt-0.5 shrink-0" aria-hidden />
              {event.allDay
                ? <div className="font-semibold">{formatWhen(event)}<div className="text-sm font-normal text-gray-600">Start time not listed</div></div>
                : <div className="font-semibold">{formatDay(event.startTime, true)}<div className="text-sm font-normal text-gray-600">{formatTime(event.startTime)} to {formatTime(event.endTime)}</div></div>}
            </li>
            <li className="flex gap-3"><MapPin className="w-5 h-5 text-gray-500 mt-0.5 shrink-0" aria-hidden />
              <div className="min-w-0"><div className="font-semibold break-words">{event.venue.name}</div>
                <div className="text-sm text-gray-600">{[event.venue.address, event.venue.neighborhood].filter(Boolean).join(', ')}</div>
                {event.source !== 'sample' && <a href={getMapUrl(event)} target="_blank" rel="noopener noreferrer" className="text-sm text-primary-700 hover:underline">Open in Google Maps</a>}
              </div>
            </li>
            <li className="flex gap-3"><Users className="w-5 h-5 text-gray-500 mt-0.5 shrink-0" aria-hidden />
              <div className="font-semibold">{event.going} going from SeattleSocial{left !== null && <div className="text-sm font-normal text-gray-600">{left} of {event.capacity} spots left</div>}</div>
            </li>
          </ul>

          <ErrorNote>{error}</ErrorNote>
          <p role="status" className={note ? 'bg-green-50 border border-green-200 text-green-900 px-4 py-3 rounded-lg text-sm' : 'sr-only'}>{note}</p>

          {over ? <p className="font-semibold text-gray-700">This event has ended.</p>
            : rsvp ? (
              <div className="space-y-3">
                <p className="font-semibold text-green-800">You're going{rsvp.spots > 1 && ` with ${rsvp.spots} spots`}.{rsvp.dueAtDoor > 0 && ` Bring $${rsvp.dueAtDoor} for the organizer.`}</p>
                <button disabled={busy} onClick={() => void run(() => leave(event.id), "You're off the list.")} className="w-full btn-secondary">Can't make it</button>
              </div>
            ) : left === 0 ? (
              <div className="space-y-3">
                <p className="font-semibold text-gray-900">{waiting ? `You're number ${waiting.place} in line${waiting.spots > 1 ? ` for ${waiting.spots} spots` : ''}.` : 'This event is full.'}</p>
                {event.startTime > now && (waiting ? (
                  <>
                    <p className="text-sm text-gray-600">If a spot opens you're signed up straight away, and it shows in your notifications. There's no email, so check back here.</p>
                    <button disabled={busy} onClick={() => void run(() => stopWaiting(event.id), "You're out of the line.")} className="w-full btn-secondary">Stop waiting</button>
                  </>
                ) : (
                  <div className="flex gap-3">
                    <select aria-label="Spots" value={Math.min(spots, event.capacity)} onChange={e => setSpots(Number(e.target.value))} className="input !w-20">
                      {Array.from({ length: Math.min(10, event.capacity) }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
                    </select>
                    <button disabled={busy} className="flex-1 btn-primary" onClick={() => (user ? void run(() => wait(event.id, Math.min(spots, event.capacity)), "You're on the waitlist.") : setShowAuth(true))}>Join the waitlist</button>
                  </div>
                ))}
              </div>
            )
            : event.isPublished && (
              <div className="flex gap-3">
                <select aria-label="Spots" value={Math.min(spots, mostSpots)} onChange={e => setSpots(Number(e.target.value))} className="input !w-20">
                  {Array.from({ length: mostSpots }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
                </select>
                <button disabled={busy} className="flex-1 btn-primary"
                  onClick={() => (user ? void run(() => join(event.id, Math.min(spots, mostSpots)), event.source === 'city' ? "Added to your events. This isn't a ticket, so check with the organizer." : "You're on the list.") : setShowAuth(true))}>
                  I'm going
                </button>
              </div>
            )}
          {event.source === 'member' && !over && <p className="text-sm text-gray-600">The host sees the name on your profile, not your email.</p>}

          <div className="grid grid-cols-2 gap-3">
            <button disabled={busy} aria-pressed={isSaved} onClick={() => void run(() => toggleSaved(event.id), isSaved ? 'Removed from saved.' : 'Saved to My events.')} className="btn-small">
              {isSaved ? <BookmarkCheck className="w-4 h-4" aria-hidden /> : <Bookmark className="w-4 h-4" aria-hidden />}{isSaved ? 'Saved' : 'Save'}
            </button>
            <button onClick={() => void share()} className="btn-small"><Share2 className="w-4 h-4" aria-hidden />Share</button>
            <button onClick={() => downloadIcs([event], event.title)} className="btn-small"><CalendarPlus className="w-4 h-4" aria-hidden />Calendar file</button>
            <a href={getGoogleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" className="btn-small"><CalendarPlus className="w-4 h-4" aria-hidden />Google</a>
          </div>
        </aside>
      </div>
    </main>
  );
}
