import type { Event } from '../types';

/** The time in Seattle right now, in the same form as event times so the two compare as text. */
export function seattleNow(now = new Date()): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(now).map(p => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function addDays(local: string, days: number): string {
  return new Date(Date.parse(`${local}:00Z`) + days * 86400000).toISOString().slice(0, 16);
}

// Reading the text as UTC and printing it as UTC keeps Seattle's clock for visitors in any time zone.
const print = (local: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${local}:00Z`).toLocaleString('en-US', { ...options, timeZone: 'UTC' });

export const formatDay = (local: string, long = false) =>
  print(local, long ? { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' });

export const formatTime = (local: string) => print(local, { hour: 'numeric', minute: '2-digit' });

type When = Pick<Event, 'startTime' | 'endTime' | 'allDay'>;

/** The last calendar day the event runs, as a local time. */
const lastDay = (event: When) => (event.allDay ? addDays(event.endTime, -1) : event.endTime);

/** "Sat, Mar 20, 7:00 AM", or a day or a range of days when no start time is known. */
export function formatWhen(event: When): string {
  if (!event.allDay) return `${formatDay(event.startTime)}, ${formatTime(event.startTime)}`;
  const last = lastDay(event);
  return last > event.startTime ? `${formatDay(event.startTime)} to ${formatDay(last)}` : formatDay(event.startTime);
}

export type DateRange = 'all' | 'today' | 'weekend' | 'week' | 'month';

/** First and last day of a range as "YYYY-MM-DD", counting from today in Seattle. */
export function rangeDays(range: Exclude<DateRange, 'all'>, now: string): [string, string] {
  const plus = (days: number) => addDays(now, days).slice(0, 10);
  if (range === 'today') return [plus(0), plus(0)];
  if (range === 'week') return [plus(0), plus(6)];
  if (range === 'month') return [plus(0), plus(29)];
  const weekday = new Date(`${now}:00Z`).getUTCDay();
  if (weekday === 0) return [plus(0), plus(0)];
  return [plus(Math.max(0, 5 - weekday)), plus(7 - weekday)];
}

export function isInRange(event: When, range: DateRange, now: string): boolean {
  if (range === 'all') return true;
  const [from, to] = rangeDays(range, now);
  return event.startTime.slice(0, 10) <= to && lastDay(event).slice(0, 10) >= from;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}
