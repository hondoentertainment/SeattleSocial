import type { AppUser, Event, EventForm, GuestList, Notification, OrganizerStats, Plan, RSVP, Wait } from '../types';

const TOKEN_KEY = 'ss_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string | null) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach SeattleSocial. Check your connection and try again.", 0);
  }
  // A host without the API answers with a page instead of JSON.
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) throw new ApiError(data?.error ?? 'The SeattleSocial server is not answering.', res.status);
  return data as T;
}

type Session = { token: string; user: AppUser };
const at = encodeURIComponent;

export const api = {
  register: (body: { name: string; email: string; password: string; neighborhood: string }) => request<Session>('POST', '/auth/register', body),
  login: (body: { email: string; password: string }) => request<Session>('POST', '/auth/login', body),
  me: () => request<{ user: AppUser }>('GET', '/auth/me'),
  updateProfile: (body: Pick<AppUser, 'name' | 'neighborhood' | 'bio' | 'interests'>) => request<{ user: AppUser }>('PUT', '/users/profile', body),

  events: () => request<{ events: Event[] }>('GET', '/events'),
  event: (id: string) => request<{ event: Event }>('GET', `/events/${at(id)}`),

  rsvps: () => request<{ rsvps: RSVP[]; waits: Wait[] }>('GET', '/rsvps'),
  join: (eventId: string, spots: number) => request<{ rsvp: RSVP }>('POST', '/rsvps', { eventId, spots }),
  leave: (eventId: string) => request('DELETE', `/rsvps/${at(eventId)}`),

  wait: (eventId: string, spots: number) => request<{ waits: Wait[] }>('PUT', `/rsvps/waitlist/${at(eventId)}`, { spots }),
  stopWaiting: (eventId: string) => request<{ waits: Wait[] }>('DELETE', `/rsvps/waitlist/${at(eventId)}`),
  calendar: () => request<{ path: string }>('GET', '/users/calendar'),
  resetCalendar: () => request<{ path: string }>('POST', '/users/calendar/reset'),

  saved: () => request<{ events: Event[] }>('GET', '/users/saved'),
  save: (eventId: string) => request('PUT', `/users/saved/${at(eventId)}`),
  unsave: (eventId: string) => request('DELETE', `/users/saved/${at(eventId)}`),

  notifications: () => request<{ notifications: Notification[] }>('GET', '/users/notifications'),
  markRead: () => request('POST', '/users/notifications/read'),

  organizer: {
    events: () => request<{ events: Event[]; stats: OrganizerStats }>('GET', '/organizer/events'),
    create: (body: EventForm) => request<{ event: Event }>('POST', '/organizer/events', body),
    update: (id: string, body: EventForm) => request<{ event: Event }>('PUT', `/organizer/events/${at(id)}`, body),
    publish: (id: string, isPublished: boolean) => request<{ event: Event }>('PUT', `/organizer/events/${at(id)}/published`, { isPublished }),
    guests: (id: string) => request<GuestList>('GET', `/organizer/events/${at(id)}/guests`),
    arrive: (id: string, guestId: number, arrived: number) => request<GuestList>('PUT', `/organizer/events/${at(id)}/guests/${guestId}`, { arrived }),
    remove: (id: string) => request('DELETE', `/organizer/events/${at(id)}`),
  },

  plans: () => request<{ plans: Plan[] }>('GET', '/payments/plans'),
  checkout: (tier: string) => request<{ checkoutUrl: string }>('POST', '/payments/create-checkout', { tier }),
};

export const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong');
