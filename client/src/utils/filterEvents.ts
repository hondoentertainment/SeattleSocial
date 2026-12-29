import type { Event } from '../types';
import { getCategory } from '../data/options';
import { isInRange } from './dates';
import type { DateRange } from './dates';
import { getFomo } from './fomoIndex';

export interface Filters {
  search: string;
  category: string;
  neighborhood: string;
  dateRange: DateRange;
  maxPrice: number | null;
  sort: 'date' | 'fomo' | 'price';
}

export const NO_FILTERS: Filters = { search: '', category: 'all', neighborhood: '', dateRange: 'all', maxPrice: null, sort: 'date' };

/** Every word must appear somewhere in the event. An event with no known price never passes a price filter. */
export function filterEvents(events: Event[], filters: Filters, now: string): Event[] {
  const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
  const kept = events.filter(e => {
    if (filters.category !== 'all' && e.category !== filters.category) return false;
    if (filters.neighborhood && e.venue.neighborhood !== filters.neighborhood) return false;
    if (filters.maxPrice !== null && (e.price === null || e.price > filters.maxPrice)) return false;
    if (!isInRange(e, filters.dateRange, now)) return false;
    if (words.length === 0) return true;
    const text = [
      e.title, e.description, e.venue.name, e.venue.neighborhood, e.organizerName,
      getCategory(e.category).label, e.price === 0 ? 'free' : '', ...e.tags,
    ].join(' ').toLowerCase();
    return words.every(w => text.includes(w));
  });
  const byDate = (a: Event, b: Event) => a.startTime.localeCompare(b.startTime);
  return kept.sort((a, b) => {
    if (filters.sort === 'fomo') return (getFomo(b, now)?.score ?? -1) - (getFomo(a, now)?.score ?? -1) || byDate(a, b);
    if (filters.sort === 'price') return (a.price ?? Infinity) - (b.price ?? Infinity) || byDate(a, b);
    return byDate(a, b);
  });
}
