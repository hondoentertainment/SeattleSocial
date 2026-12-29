import { Link } from 'react-router-dom';
import { Bookmark, Calendar, MapPin, Users } from 'lucide-react';
import type { Event } from '../types';
import { useApp } from '../context/AppContext';
import { getCategory } from '../data/options';
import { formatWhen, seattleNow } from '../utils/dates';
import { priceText } from '../utils/price';
import { getFomo, getFomoStyle, spotsLeft } from '../utils/fomoIndex';
import EventImage from './EventImage';

const SOURCE: Record<Event['source'], string> = { member: '', city: 'City of Seattle permit', sample: 'Sample event' };

export function SourceTag({ event }: { event: Event }) {
  if (event.source === 'member') return null;
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${event.source === 'sample' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
      {SOURCE[event.source]}
    </span>
  );
}

export function FomoBadge({ event }: { event: Event }) {
  const fomo = getFomo(event, seattleNow());
  if (!fomo) return null;
  const { label, badge, flames } = getFomoStyle(fomo.score);
  return <span className={badge} title={`FOMO score ${fomo.score} of 100`}>{flames} {label}</span>;
}

export default function EventCard({ event }: { event: Event }) {
  const { savedIds } = useApp();
  const left = spotsLeft(event);
  return (
    <Link to={`/events/${event.id}`} className="card flex flex-col focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-400">
      <div className="relative">
        <EventImage event={event} className="w-full h-40" />
        <div className="absolute top-3 right-3"><FomoBadge event={event} /></div>
        <span className="absolute bottom-3 left-3 bg-black/70 text-white px-3 py-1 rounded-full text-sm font-medium">{getCategory(event.category).label}</span>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3 className="text-xl font-bold text-gray-900 mb-2 line-clamp-2">{event.title}</h3>
        <p className="text-gray-600 text-sm mb-4 line-clamp-2">{event.description}</p>
        <ul className="space-y-2 text-sm text-gray-700">
          <li className="flex gap-2"><Calendar className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />{formatWhen(event)}</li>
          <li className="flex gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />{event.venue.name}, {event.venue.neighborhood}</li>
          {event.going > 0 && (
            <li className="flex gap-2"><Users className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />{event.going} going{left !== null && `, ${left} ${left === 1 ? 'spot' : 'spots'} left`}</li>
          )}
        </ul>
        <div className="flex items-center justify-between gap-2 mt-auto pt-4">
          <span className={`text-xl font-bold ${event.price === 0 ? 'text-green-700' : 'text-gray-900'} ${event.price === null ? '!text-base !font-semibold' : ''}`}>{priceText(event.price)}</span>
          <span className="flex items-center gap-2">
            {savedIds.has(event.id) && <Bookmark className="w-5 h-5 fill-primary-600 text-primary-600" aria-label="Saved" />}
            <SourceTag event={event} />
          </span>
        </div>
      </div>
    </Link>
  );
}
