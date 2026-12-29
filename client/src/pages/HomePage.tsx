import { useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import EventCard from '../components/EventCard';
import Hero from '../components/Hero';
import { Empty, Field, Spinner } from '../components/ui';
import { useApp } from '../context/AppContext';
import { CATEGORIES } from '../data/options';
import { seattleNow } from '../utils/dates';
import type { DateRange } from '../utils/dates';
import { filterEvents, NO_FILTERS } from '../utils/filterEvents';
import type { Filters } from '../utils/filterEvents';

const DATE_RANGES: { id: DateRange; label: string }[] = [
  { id: 'all', label: 'Any date' }, { id: 'today', label: 'Today' }, { id: 'weekend', label: 'This weekend' },
  { id: 'week', label: 'Next 7 days' }, { id: 'month', label: 'Next 30 days' },
];
const PRICES = [{ value: '', label: 'Any price' }, { value: '0', label: 'Free' }, { value: '20', label: '$20 or less' }, { value: '50', label: '$50 or less' }];

export default function HomePage() {
  const { events, eventsState, eventsError, refreshEvents, searchQuery, setSearchQuery } = useApp();
  const [options, setOptions] = useState<Omit<Filters, 'search'>>(NO_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const set = (change: Partial<Filters>) => setOptions(o => ({ ...o, ...change }));

  const shown = useMemo(() => filterEvents(events, { ...options, search: searchQuery }, seattleNow()), [events, options, searchQuery]);
  const neighborhoods = useMemo(() => [...new Set(events.map(e => e.venue.neighborhood))].sort(), [events]);
  const active = [options.neighborhood, options.dateRange !== 'all', options.maxPrice !== null].filter(Boolean).length;
  const reset = () => { setOptions(NO_FILTERS); setSearchQuery(''); };

  return (
    <>
      <Hero />
      <main id="events" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 scroll-mt-16">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="text-3xl font-bold text-gray-900">{searchQuery.trim() ? `Results for "${searchQuery.trim()}"` : 'Coming up'}</h2>
          <button onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border font-medium ${active ? 'bg-primary-700 text-white border-primary-700' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}>
            <SlidersHorizontal className="w-5 h-5" aria-hidden />Filters{active > 0 && ` (${active})`}
          </button>
        </div>

        <div role="group" aria-label="Category" className="flex gap-2 mb-6 overflow-x-auto pb-2 sm:flex-wrap sm:pb-0">
          {[{ id: 'all', label: 'All', icon: '🎯' }, ...CATEGORIES].map(c => (
            <button key={c.id} onClick={() => set({ category: c.id })} aria-pressed={options.category === c.id}
              className={`shrink-0 px-4 py-2 rounded-full font-semibold border ${options.category === c.id ? 'bg-primary-700 text-white border-primary-700' : 'bg-white text-gray-700 hover:bg-gray-100 border-gray-300'}`}>
              <span aria-hidden>{c.icon} </span>{c.label}
            </button>
          ))}
        </div>

        {showFilters && (
          <div className="bg-white rounded-xl shadow-md p-5 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field label="Date">
              <select className="input" value={options.dateRange} onChange={e => set({ dateRange: e.target.value as DateRange })}>
                {DATE_RANGES.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </Field>
            <Field label="Neighborhood">
              <select className="input" value={options.neighborhood} onChange={e => set({ neighborhood: e.target.value })}>
                <option value="">All neighborhoods</option>
                {neighborhoods.map(n => <option key={n}>{n}</option>)}
              </select>
            </Field>
            <Field label="Price">
              <select className="input" value={options.maxPrice ?? ''} onChange={e => set({ maxPrice: e.target.value === '' ? null : Number(e.target.value) })}>
                {PRICES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </Field>
            <Field label="Sort by">
              <select className="input" value={options.sort} onChange={e => set({ sort: e.target.value as Filters['sort'] })}>
                <option value="date">Soonest</option>
                <option value="fomo">FOMO score</option>
                <option value="price">Lowest price</option>
              </select>
            </Field>
          </div>
        )}

        {eventsState === 'loading' && <Spinner label="Loading events..." />}
        {eventsState === 'error' && (
          <Empty icon="📡" title="Events didn't load"><p role="alert">{eventsError}</p><button onClick={() => void refreshEvents()} className="btn-primary">Try again</button></Empty>
        )}
        {eventsState === 'ready' && (
          <>
            <p role="status" className="text-sm text-gray-600 mb-4">{shown.length} {shown.length === 1 ? 'event' : 'events'}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{shown.map(e => <EventCard key={e.id} event={e} />)}</div>
            {shown.length === 0 && (events.length > 0
              ? <Empty icon="🔍" title="Nothing matches"><p>Try fewer words or filters.</p><button onClick={reset} className="btn-secondary">Clear search and filters</button></Empty>
              : <Empty icon="🗓️" title="No events listed yet"><p>Be the first to add one from "List an event".</p></Empty>)}
          </>
        )}
      </main>
    </>
  );
}
