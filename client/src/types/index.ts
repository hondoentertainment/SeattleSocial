export type EventCategory =
  | 'music' | 'food-drink' | 'arts-culture' | 'sports-fitness'
  | 'networking' | 'learning' | 'nightlife' | 'community';

export interface Event {
  id: string;
  title: string;
  description: string;
  organizerName: string;
  venue: { name: string; address: string; neighborhood: string };
  /** Seattle wall-clock time, "YYYY-MM-DDTHH:MM". Format it with utils/dates, never `new Date`. */
  startTime: string;
  endTime: string;
  /** No start time is known. endTime is then midnight after the last day. */
  allDay: boolean;
  category: EventCategory;
  /** null when the source does not say. */
  price: number | null;
  /** 0 means no limit was given. */
  capacity: number;
  going: number;
  imageUrl: string;
  tags: string[];
  source: 'member' | 'city' | 'sample';
  url?: string;
  isPublished: boolean;
}

export interface AppUser {
  id: number;
  name: string;
  email: string;
  neighborhood: string;
  bio: string;
  membership_tier: 'free' | 'premium' | 'premium-plus';
  events_attended: number;
  interests: EventCategory[];
}

export interface RSVP {
  eventId: string;
  spots: number;
  dueAtDoor: number;
  event: Event;
}

/** A place in line for a full event. */
export interface Wait {
  eventId: string;
  title: string;
  startTime: string;
  spots: number;
  place: number;
}

export interface Guest { id: number; name: string; spots: number; arrived: number }

export interface GuestList {
  event: Event;
  guests: Guest[];
  waiting: { name: string; spots: number }[];
}

export interface Notification {
  id: number;
  type: 'rsvp_confirmed' | 'waitlist_in' | 'event_reminder' | 'event_changed' | 'event_cancelled';
  title: string;
  message: string;
  eventId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface OrganizerStats {
  totalEvents: number;
  upcomingEvents: number;
  totalGoing: number;
  expectedAtDoor: number;
}

export interface EventForm {
  title: string;
  description: string;
  venueName: string;
  venueAddress: string;
  venueNeighborhood: string;
  startTime: string;
  endTime: string;
  category: EventCategory;
  price: number;
  capacity: number;
  imageUrl: string;
  tags: string[];
}

export interface Plan { id: string; name: string; price: number }
