import type { Event } from '../types';

const ZONE = 'America/Los_Angeles';
const stamp = (local: string) => `${local.replace(/[-:]/g, '')}00`;
const day = (local: string) => local.slice(0, 10).replace(/-/g, '');

const where = (e: Event) => [e.venue.name, e.venue.address, `${e.venue.neighborhood === 'Seattle' ? '' : `${e.venue.neighborhood}, `}Seattle`].filter(Boolean).join(', ');
const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');

/** Calendar lines may hold 75 bytes, so longer ones continue on the next line after a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const lines = [''];
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 74) { lines.push(''); size = 0; }
    lines[lines.length - 1] += char;
    size += bytes;
  }
  return lines.join('\r\n ');
}

export function getIcs(events: Event[], now = new Date()): string {
  const made = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const time = (name: string, e: Event, local: string) =>
    e.allDay ? `${name};VALUE=DATE:${day(local)}` : `${name};TZID=${ZONE}:${stamp(local)}`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SeattleSocial//EN', ...events.flatMap(e => [
    'BEGIN:VEVENT', `UID:${e.id}@seattlesocial`, `DTSTAMP:${made}`,
    time('DTSTART', e, e.startTime), time('DTEND', e, e.endTime),
    `SUMMARY:${escape(e.title)}`, `DESCRIPTION:${escape(e.description)}`, `LOCATION:${escape(where(e))}`, 'END:VEVENT',
  ]), 'END:VCALENDAR', ''].map(fold).join('\r\n');
}

export function getGoogleCalendarUrl(e: Event): string {
  const dates = e.allDay ? `${day(e.startTime)}/${day(e.endTime)}` : `${stamp(e.startTime)}/${stamp(e.endTime)}`;
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE', text: e.title, details: e.description, location: where(e), dates, ctz: ZONE,
  })}`;
}

export const getMapUrl = (e: Event) => `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: where(e) })}`;

export function downloadIcs(events: Event[], name: string): void {
  const url = URL.createObjectURL(new Blob([getIcs(events)], { type: 'text/calendar;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `${name.replace(/[^\w]+/g, '-').toLowerCase()}.ics` });
  link.click();
  URL.revokeObjectURL(url);
}
