import { describe, expect, it } from 'vitest';
import type { Event } from '../types';
import { formatWhen, isInRange, rangeDays, seattleNow, timeAgo } from './dates';
import { filterEvents, NO_FILTERS } from './filterEvents';
import { getFomo, getFomoStyle, spotsLeft } from './fomoIndex';
import { getGoogleCalendarUrl, getIcs } from './calendar';

const NOW = '2027-03-10T12:00'; // a Wednesday
const make = (over: Partial<Event> = {}): Event => ({
  id: 'a', title: 'Jazz Night', description: 'Three sets', organizerName: 'Host', venue: { name: 'Hall', address: '1 Pike St', neighborhood: 'Ballard' },
  startTime: '2027-03-20T19:00', endTime: '2027-03-20T22:00', allDay: false, category: 'music', price: 10, capacity: 100, going: 0,
  imageUrl: '', tags: ['live'], source: 'member', isPublished: true, ...over,
});
const allDay = make({ startTime: '2027-03-12T00:00', endTime: '2027-03-15T00:00', allDay: true });

describe('dates', () => {
  it('uses Seattle time wherever the visitor is', () => {
    expect(seattleNow(new Date('2027-01-01T07:30:00Z'))).toBe('2026-12-31T23:30');
    expect(formatWhen(make())).toBe('Sat, Mar 20, 7:00 PM');
  });
  it('shows days, not midnight, when no start time is known', () => {
    expect(formatWhen(allDay)).toBe('Fri, Mar 12 to Sun, Mar 14');
    expect(formatWhen({ ...allDay, endTime: '2027-03-13T00:00' })).toBe('Fri, Mar 12');
  });
  it('knows which weekend is meant', () => {
    expect(rangeDays('weekend', NOW)).toEqual(['2027-03-12', '2027-03-14']);
    expect(rangeDays('weekend', '2027-03-13T09:00')).toEqual(['2027-03-13', '2027-03-14']);
    expect(rangeDays('weekend', '2027-03-14T09:00')).toEqual(['2027-03-14', '2027-03-14']);
  });
  it('keeps an event that is already running in "today"', () => {
    expect(isInRange(allDay, 'today', '2027-03-14T09:00')).toBe(true);
    expect(isInRange(allDay, 'today', '2027-03-15T09:00')).toBe(false);
    expect(isInRange(make(), 'week', NOW)).toBe(false);
    expect(isInRange(make(), 'month', NOW)).toBe(true);
  });
  it('says how long ago', () => {
    expect(timeAgo('2027-03-10T10:00:00Z', Date.parse('2027-03-10T12:30:00Z'))).toBe('2h ago');
  });
});

describe('FOMO score', () => {
  it('is not shown when there is nothing to measure', () => {
    expect(getFomo(make(), NOW)).toBeNull();
    expect(getFomo(make({ capacity: 0, going: 5 }), NOW)).toBeNull();
    expect(spotsLeft(make({ capacity: 0 }))).toBeNull();
  });
  it('rises as an event fills and gets close', () => {
    expect(getFomo(make({ going: 50 }), NOW)?.score).toBe(43);
    expect(getFomo(make({ going: 100, startTime: '2027-03-10T20:00' }), NOW)?.score).toBe(100);
    expect(getFomo(make({ going: 100, startTime: '2027-03-10T11:00' }), NOW)?.soon).toBe(0);
    expect(getFomoStyle(100).label).toBe('Almost full');
  });
});

describe('search and filters', () => {
  const free = make({ id: 'free', title: 'Park Run', price: 0, category: 'sports-fitness', startTime: '2027-03-11T08:00', endTime: '2027-03-11T09:00' });
  const unknown = make({ id: 'city', title: 'Fun Fair', price: null, going: 3, capacity: 4 });
  const events = [make(), unknown, free];
  const ids = (over: Partial<typeof NO_FILTERS>) => filterEvents(events, { ...NO_FILTERS, ...over }, NOW).map(e => e.id);
  it('sorts by date, how full, or price, with unknown prices last', () => {
    expect(ids({})).toEqual(['free', 'a', 'city']);
    expect(ids({ sort: 'fomo' })).toEqual(['city', 'free', 'a']);
    expect(ids({ sort: 'price' })).toEqual(['free', 'a', 'city']);
  });
  it('matches every word, in any field', () => {
    expect(ids({ search: 'ballard jazz' })).toEqual(['a']);
    expect(ids({ search: 'free' })).toEqual(['free']);
    expect(ids({ search: 'jazz polka' })).toEqual([]);
  });
  it('does not call an unknown price free', () => {
    expect(ids({ maxPrice: 0 })).toEqual(['free']);
    expect(ids({ maxPrice: 10 })).toEqual(['free', 'a']);
  });
});

describe('calendar files', () => {
  it('writes Seattle times, escapes text and folds long lines', () => {
    const ics = getIcs([make({ title: 'Rock, Paper; Scissors', description: 'é'.repeat(100) }), allDay]);
    expect(ics).toContain('DTSTART;TZID=America/Los_Angeles:20270320T190000');
    expect(ics).toContain('DTEND;VALUE=DATE:20270315');
    expect(ics).toContain('SUMMARY:Rock\\, Paper\\; Scissors');
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
  it('builds a Google Calendar link', () => {
    expect(new URL(getGoogleCalendarUrl(make())).searchParams.get('dates')).toBe('20270320T190000/20270320T220000');
  });
});
