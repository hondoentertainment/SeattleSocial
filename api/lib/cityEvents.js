/**
 * Real public events from the City of Seattle's open "Special Events Permits" dataset.
 * No key needed. https://data.seattle.gov/d/dm95-f8w5
 */
const { seattleNow, parseLocal, addDays } = require('./dates');

const DATASET = 'https://data.seattle.gov/resource/dm95-f8w5.json';
const PAGE = 'https://data.seattle.gov/d/dm95-f8w5';
const LIMIT = 200;

const NEIGHBORHOODS = [
  'Ballard', 'Belltown', 'Capitol Hill', 'Downtown', 'Eastlake', 'Fremont', 'Georgetown', 'Pioneer Square',
  'Queen Anne', 'Rainier Beach', 'SODO', 'South Lake Union', 'University District', 'West Seattle'
];

function toNeighborhood(raw = '') {
  const text = raw.toLowerCase();
  if (/u-?district|university/.test(text)) return 'University District';
  if (/alki/.test(text)) return 'West Seattle';
  return NEIGHBORHOODS.find(n => text.includes(n.toLowerCase())) || raw.trim() || 'Seattle';
}

function toCategory(row) {
  const text = `${row.event_category || ''} ${row.event_sub_category || ''} ${row.name_of_event || ''}`;
  if (/athletic|\brun\b|walk|5k|10k|marathon|\brace\b|\bride\b|triathlon/i.test(text)) return 'sports-fitness';
  if (/food|beer|wine|taste|brew/i.test(text)) return 'food-drink';
  if (/music|concert/i.test(text)) return 'music';
  if (/\bart|theat|film|cultur/i.test(text)) return 'arts-culture';
  return 'community';
}

function fromRow(row) {
  const title = (row.name_of_event || '').trim();
  const start = parseLocal(row.event_start_date);
  if (!title || !start || /cancel|denied|withdrawn/i.test(row.permit_status || '')) return null;
  const end = parseLocal(row.event_end_date);
  // The dataset gives midnight when no start time was recorded.
  const allDay = start.endsWith('T00:00');
  const endTime = allDay
    ? addDays(end && end > start ? `${end.slice(0, 10)}T00:00` : start, 1)
    : end && end > start ? end : addDays(`${start.slice(0, 10)}T00:00`, 1);
  const expected = Number(row.attendance);
  const venue = (row.event_location_park || row.event_location_neighborhood || '').trim();
  return {
    id: `city-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${start.slice(0, 10)}`,
    title,
    description: `From the City of Seattle's special event permits.${expected > 0 ? ` The organizer told the city to expect about ${expected.toLocaleString('en-US')} people.` : ''} Check times and tickets with the organizer before you go.`,
    organizer: (row.organization || '').trim() || 'Organizer not listed',
    venue: venue || 'Location on the permit',
    neighborhood: toNeighborhood(row.event_location_neighborhood),
    startTime: start, endTime, allDay,
    price: null, capacity: 0, category: toCategory(row), tags: ['public-event'], url: PAGE
  };
}

/** Throws if the city's service cannot be reached. `complete` is false when more rows exist than were asked for. */
async function fetchCityEvents(fetchImpl = fetch, now = new Date()) {
  const params = new URLSearchParams({
    $where: `permit_type='Special Event' AND event_start_date >= '${seattleNow(now).slice(0, 10)}T00:00:00'`,
    $order: 'event_start_date',
    $limit: String(LIMIT)
  });
  const res = await fetchImpl(`${DATASET}?${params}`, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`City events answered ${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error('City events answered with an unexpected format');
  const events = new Map(rows.map(fromRow).filter(Boolean).map(e => [e.id, e]));
  return { events: [...events.values()], complete: rows.length < LIMIT };
}

module.exports = { fetchCityEvents, fromRow };
