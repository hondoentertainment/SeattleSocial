const { addMinutes, seattleToUtc } = require('./dates');

const stamp = date => date.toISOString().replace(/[-:]|\.\d+/g, '');
const day = local => local.slice(0, 10).replace(/-/g, '');
const escape = text => text.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');

/** Calendar lines may hold 75 bytes, so longer ones continue on the next line after a space. */
function fold(line) {
  const lines = [''];
  let size = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (size + bytes > 74) { lines.push(''); size = 0; }
    lines[lines.length - 1] += char;
    size += bytes;
  }
  return lines.join('\r\n ');
}

/** A calendar that phone and computer calendars can follow. Takes events as toEvent returns them. */
function toCalendarFeed(events, now = new Date()) {
  const time = (name, e, local) => (e.allDay ? `${name};VALUE=DATE:${day(local)}` : `${name}:${stamp(seattleToUtc(local))}`);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SeattleSocial//EN', 'X-WR-CALNAME:SeattleSocial',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    ...events.flatMap(e => [
      'BEGIN:VEVENT', `UID:${e.id}@seattlesocial`, `DTSTAMP:${stamp(now)}`, time('DTSTART', e, e.startTime),
      // Some calendars drop an event that ends when it starts.
      time('DTEND', e, e.endTime > e.startTime ? e.endTime : addMinutes(e.startTime, 60)),
      `SUMMARY:${escape(e.title)}`, `DESCRIPTION:${escape(e.description)}`,
      `LOCATION:${escape([e.venue.name, e.venue.address, 'Seattle'].filter(Boolean).join(', '))}`, 'END:VEVENT'
    ]),
    'END:VCALENDAR', ''
  ].map(fold).join('\r\n');
}

module.exports = { toCalendarFeed };
