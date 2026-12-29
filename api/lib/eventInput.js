const { CATEGORIES } = require('./constants');
const { parseLocal } = require('./dates');

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Checks an organizer's event form. Returns { error } or { event } with database column names. */
function readEventInput(body) {
  const event = {
    title: text(body.title, 120),
    description: text(body.description, 4000),
    venue_name: text(body.venueName, 120),
    venue_address: text(body.venueAddress, 200),
    venue_neighborhood: text(body.venueNeighborhood, 60) || 'Seattle',
    start_time: parseLocal(body.startTime),
    end_time: parseLocal(body.endTime),
    category: body.category,
    price: Number(body.price ?? 0),
    capacity: Number(body.capacity ?? 0),
    image_url: text(body.imageUrl, 1000),
    tags: JSON.stringify((Array.isArray(body.tags) ? body.tags : []).map(t => text(t, 30)).filter(Boolean).slice(0, 8))
  };
  if (!event.title || !event.description || !event.venue_name) return { error: 'Title, description and venue are required' };
  if (!event.start_time || !event.end_time) return { error: 'Enter a start and an end time' };
  if (event.end_time <= event.start_time) return { error: 'The event must end after it starts' };
  if (!CATEGORIES.includes(event.category)) return { error: 'Choose a category' };
  if (!Number.isFinite(event.price) || event.price < 0 || event.price > 10000) return { error: 'Enter a price of 0 or more' };
  if (!Number.isInteger(event.capacity) || event.capacity < 0 || event.capacity > 100000) {
    return { error: 'Capacity must be a whole number, or 0 for no limit' };
  }
  if (event.image_url && !/^https:\/\//.test(event.image_url)) return { error: 'The image address must start with https://' };
  return { event };
}

module.exports = { readEventInput };
