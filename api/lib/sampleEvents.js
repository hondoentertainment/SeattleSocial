/**
 * Made-up events so a fresh copy has something to show. Hosts and venues are invented, nobody is
 * marked as going, and the site labels each one "Sample". Dates are set relative to today.
 */
const { seattleNow, addDays, addMinutes } = require('./dates');

// weekday: 0 = Sunday. The event lands on the next such day, plus `weeks`.
const SAMPLES = [
  { id: 'sample-synth', title: 'Rooftop Synth Night', description: 'Three local electronic sets as the sun goes down. Bring a layer: the roof is open to the sky.', organizer: 'Sample Host Collective', venue: 'The Sample Rooftop', neighborhood: 'Belltown', weekday: 5, time: '20:00', hours: 4, price: 25, capacity: 120, category: 'music', tags: ['electronic', 'rooftop', 'nightlife'] },
  { id: 'sample-brewery', title: 'Ballard Brewery Walk', description: 'A guided afternoon on foot through four taprooms, with a short tasting at each stop.', organizer: 'Sample Walking Tours', venue: 'Sample Taproom (meeting point)', neighborhood: 'Ballard', weekday: 6, time: '14:00', hours: 3, price: 35, capacity: 15, category: 'food-drink', tags: ['beer', 'walking', '21+'] },
  { id: 'sample-indie', title: 'Basement Indie Showcase', description: 'Three new bands, half an hour each, in a small all-ages room.', organizer: 'Sample Sounds', venue: 'The Sample Basement', neighborhood: 'Capitol Hill', weekday: 4, time: '19:30', hours: 3, price: 12, capacity: 60, category: 'music', tags: ['indie', 'live-music', 'all-ages'] },
  { id: 'sample-tacos', title: 'Tech & Tacos', description: 'A relaxed meetup for people who work in tech. Tacos first, introductions second, no slides.', organizer: 'Sample Meetup Group', venue: 'Sample Community Kitchen', neighborhood: 'Fremont', weekday: 3, time: '18:30', hours: 2, price: 0, capacity: 40, category: 'networking', tags: ['tech', 'meetup', 'free'] },
  { id: 'sample-salon', title: 'First Drafts Writing Salon', description: 'Bring two pages and read them out loud, or just listen. Fiction, poetry and essays are all welcome.', organizer: 'Sample Writers Group', venue: 'Sample Books & Cafe', neighborhood: 'Queen Anne', weekday: 2, time: '19:00', hours: 2, price: 0, capacity: 20, category: 'learning', tags: ['writing', 'free'] },
  { id: 'sample-gallery', title: 'Late Gallery Night', description: 'Student and emerging artists hang their own work and talk you through it.', organizer: 'Sample Arts Group', venue: 'Sample Gallery', neighborhood: 'University District', weekday: 5, weeks: 1, time: '18:00', hours: 3, price: 0, capacity: 80, category: 'arts-culture', tags: ['art', 'free'] },
  { id: 'sample-run', title: 'Beach Path Sunrise Run', description: 'An easy 5K along the water at a chatty pace. Coffee after for anyone who wants it.', organizer: 'Sample Run Club', venue: 'Sample Beach Path', neighborhood: 'West Seattle', weekday: 6, weeks: 1, time: '08:00', hours: 1, price: 0, capacity: 50, category: 'sports-fitness', tags: ['running', 'outdoors', 'free'] },
  { id: 'sample-vinyl', title: 'Soul & Vinyl Late Set', description: 'Two DJs, one crate each, all vinyl until close.', organizer: 'Sample Sounds', venue: 'The Sample Lounge', neighborhood: 'Capitol Hill', weekday: 6, time: '22:00', hours: 4, price: 10, capacity: 100, category: 'nightlife', tags: ['dance', 'vinyl', '21+'] },
  { id: 'sample-swap', title: 'Neighborhood Plant Swap', description: 'Trade cuttings, seeds and spare pots with people who live nearby.', organizer: 'Sample Neighbors Group', venue: 'Sample Community Hall', neighborhood: 'Georgetown', weekday: 0, time: '11:00', hours: 2, price: 0, capacity: 60, category: 'community', tags: ['plants', 'family', 'free'] }
];

function getSampleEvents(now = new Date()) {
  const midnight = `${seattleNow(now).slice(0, 10)}T00:00`;
  const today = new Date(`${midnight}:00Z`).getUTCDay();
  return SAMPLES.map(({ weekday, weeks = 0, time, hours, ...event }) => {
    // Always at least tomorrow, so nothing sampled has already started.
    const day = addDays(midnight, ((weekday - today + 6) % 7) + 1 + weeks * 7).slice(0, 10);
    const startTime = `${day}T${time}`;
    return { ...event, startTime, endTime: addMinutes(startTime, hours * 60) };
  });
}

module.exports = { getSampleEvents };
