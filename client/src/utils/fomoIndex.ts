import type { Event } from '../types';
import { addDays } from './dates';

/**
 * How likely you are to miss out, 0 to 100, from two things the site really knows: how full the event
 * is (up to 75) and how soon it starts (up to 25). Returns null when there is nothing to measure:
 * no capacity was given, or nobody has signed up yet.
 */
export function getFomo(event: Event, now: string): { score: number; fill: number; soon: number } | null {
  if (event.capacity <= 0 || event.going <= 0) return null;
  const fill = Math.round(Math.min(1, event.going / event.capacity) * 75);
  const soon = event.startTime <= now ? 0
    : event.startTime <= addDays(now, 1) ? 25
    : event.startTime <= addDays(now, 3) ? 18
    : event.startTime <= addDays(now, 7) ? 10 : 5;
  return { score: fill + soon, fill, soon };
}

export const spotsLeft = (event: Event) => (event.capacity > 0 ? Math.max(0, event.capacity - event.going) : null);

export function getFomoStyle(score: number): { label: string; badge: string; flames: string } {
  if (score >= 80) return { label: 'Almost full', badge: 'fomo-badge-extreme', flames: '🔥🔥🔥' };
  if (score >= 60) return { label: 'Filling up', badge: 'fomo-badge-high', flames: '🔥🔥' };
  if (score >= 40) return { label: 'Popular', badge: 'fomo-badge-moderate', flames: '🔥' };
  return { label: 'Plenty of room', badge: 'fomo-badge-low', flames: '' };
}
