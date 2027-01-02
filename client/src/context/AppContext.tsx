import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { api, ApiError, errorText, getToken, setToken } from '../utils/api';
import type { AppUser, Event, Notification, RSVP, Wait } from '../types';

const SAVED_KEY = 'ss_saved';

/** Events saved in this browser before signing in. */
function readLocalSaved(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function useAppState() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [isAuthLoading, setAuthLoading] = useState(() => Boolean(getToken()));
  const [events, setEvents] = useState<Event[]>([]);
  const [eventsState, setEventsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [eventsError, setEventsError] = useState('');
  const [rsvps, setRsvps] = useState<RSVP[]>([]);
  const [waits, setWaits] = useState<Wait[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set(readLocalSaved()));
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const refreshEvents = useCallback(() => api.events().then(({ events: list }) => {
    setEvents(list);
    setEventsState('ready');
  }, err => {
    setEventsError(errorText(err));
    setEventsState('error');
  }), []);

  const refreshNotifications = useCallback(() => api.notifications().then(r => setNotifications(r.notifications)), []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setRsvps([]);
    setWaits([]);
    setNotifications([]);
    setSavedIds(new Set());
  }, []);

  /** Loads everything that belongs to the signed-in member, and moves events saved in this browser to the account. */
  const loadAccount = useCallback(async (known?: AppUser) => {
    const local = readLocalSaved();
    await Promise.all(local.map(id => api.save(id).catch(() => null))); // an event may be gone by now
    localStorage.removeItem(SAVED_KEY);
    const [me, mine, saved, notes] = await Promise.all([
      known ? { user: known } : api.me(), api.rsvps(), api.saved(), api.notifications(),
    ]);
    setRsvps(mine.rsvps);
    setWaits(mine.waits);
    setSavedIds(new Set(saved.events.map(e => e.id)));
    setNotifications(notes.notifications);
    setUser(me.user);
  }, []);

  useEffect(() => { void refreshEvents(); }, [refreshEvents]);

  useEffect(() => {
    if (!getToken()) return;
    api.me()
      .then(({ user: me }) => loadAccount(me))
      // Only forget the sign-in when the server refuses it, not when the connection drops.
      .catch(err => { if (err instanceof ApiError && err.status === 401) logout(); })
      .finally(() => setAuthLoading(false));
  }, [loadAccount, logout]);

  const login = useCallback(async (session: { token: string; user: AppUser }) => {
    setToken(session.token);
    await loadAccount(session.user);
  }, [loadAccount]);

  /** Someone can get off the waitlist at any time, so pages that show plans ask again. */
  const refreshPlans = useCallback(() => api.rsvps().then(mine => { setRsvps(mine.rsvps); setWaits(mine.waits); }), []);

  const changeGoing = (eventId: string, by: number) =>
    setEvents(all => all.map(e => (e.id === eventId ? { ...e, going: Math.max(0, e.going + by) } : e)));

  const join = useCallback(async (eventId: string, spots: number) => {
    const { rsvp } = await api.join(eventId, spots);
    setRsvps(all => [...all, rsvp]);
    setWaits(all => all.filter(w => w.eventId !== eventId));
    changeGoing(eventId, spots);
    void refreshNotifications().catch(() => {});
    return rsvp;
  }, [refreshNotifications]);

  const wait = useCallback(async (eventId: string, spots: number) => setWaits((await api.wait(eventId, spots)).waits), []);
  const stopWaiting = useCallback(async (eventId: string) => setWaits((await api.stopWaiting(eventId)).waits), []);

  const leave = useCallback(async (eventId: string) => {
    await api.leave(eventId);
    setRsvps(all => all.filter(r => r.eventId !== eventId));
    await refreshEvents(); // someone waiting may already have the spot
  }, [refreshEvents]);

  const toggleSaved = useCallback(async (eventId: string) => {
    const next = new Set(savedIds);
    const saving = !next.delete(eventId);
    if (saving) next.add(eventId);
    if (user) await (saving ? api.save(eventId) : api.unsave(eventId));
    else localStorage.setItem(SAVED_KEY, JSON.stringify([...next]));
    setSavedIds(next);
  }, [savedIds, user]);

  const markNotificationsRead = useCallback(async () => {
    await api.markRead();
    setNotifications(all => all.map(n => ({ ...n, isRead: true })));
  }, []);

  return {
    user, setUser, isAuthLoading, events, eventsState, eventsError, rsvps, waits, savedIds, notifications, searchQuery,
    unreadCount: notifications.filter(n => !n.isRead).length,
    setSearchQuery, refreshEvents, refreshNotifications, login, logout, join, leave, wait, stopWaiting, refreshPlans, toggleSaved, markNotificationsRead,
  };
}

const AppContext = createContext<ReturnType<typeof useAppState> | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  return <AppContext.Provider value={useAppState()}>{children}</AppContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used within AppProvider');
  return value;
}
