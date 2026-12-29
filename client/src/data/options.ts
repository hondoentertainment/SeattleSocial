import type { EventCategory } from '../types';

export const CATEGORIES: { id: EventCategory; label: string; icon: string; art: string }[] = [
  { id: 'music', label: 'Music', icon: '🎵', art: 'from-fuchsia-700 to-indigo-900' },
  { id: 'food-drink', label: 'Food & Drink', icon: '🍽️', art: 'from-amber-600 to-rose-900' },
  { id: 'arts-culture', label: 'Arts & Culture', icon: '🎨', art: 'from-teal-600 to-indigo-900' },
  { id: 'sports-fitness', label: 'Sports & Fitness', icon: '🏃', art: 'from-emerald-600 to-cyan-900' },
  { id: 'networking', label: 'Networking', icon: '🤝', art: 'from-sky-600 to-slate-800' },
  { id: 'nightlife', label: 'Nightlife', icon: '🌙', art: 'from-violet-700 to-slate-900' },
  { id: 'learning', label: 'Learning', icon: '📚', art: 'from-cyan-700 to-blue-950' },
  { id: 'community', label: 'Community', icon: '🏘️', art: 'from-lime-700 to-emerald-950' },
];

export const getCategory = (id: string) => CATEGORIES.find(c => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

export const NEIGHBORHOODS = [
  'Ballard', 'Belltown', 'Capitol Hill', 'Downtown', 'Eastlake', 'Fremont', 'Georgetown', 'Pioneer Square',
  'Queen Anne', 'Rainier Beach', 'SODO', 'South Lake Union', 'University District', 'West Seattle',
];
