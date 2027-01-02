/**
 * Event times are Seattle wall-clock strings ("YYYY-MM-DDTHH:MM"), so they sort and compare as text
 * and never shift with the server's or the visitor's time zone.
 */
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function seattleNow(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
    }).formatToParts(now).map(p => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** Accepts "YYYY-MM-DDTHH:MM" with optional seconds. Returns the normal form, or null if it is not a real time. */
function parseLocal(value) {
  if (typeof value !== 'string') return null;
  const text = value.replace(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}):\d{2}(\.\d+)?$/, '$1');
  const match = LOCAL.exec(text);
  if (!match) return null;
  const [, y, m, d, h, min] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, h, min));
  return date.toISOString().slice(0, 16) === text ? text : null;
}

function addMinutes(local, minutes) {
  return new Date(Date.parse(`${local}:00Z`) + minutes * 60000).toISOString().slice(0, 16);
}

/** The moment a Seattle clock time happens. */
function seattleToUtc(local) {
  const wall = Date.parse(`${local}:00Z`);
  // Seattle is 7 or 8 hours behind. A time skipped when clocks go forward matches neither and uses 8.
  return [7, 8].map(hours => new Date(wall + hours * 3600000)).find(date => seattleNow(date) === local) || new Date(wall + 8 * 3600000);
}

const addDays = (local, days) => addMinutes(local, days * 1440);

function formatDay(local) {
  return new Date(`${local}:00Z`).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'
  });
}

module.exports = { seattleNow, seattleToUtc, parseLocal, addMinutes, addDays, formatDay };
