import { useState } from 'react';
import type { Event } from '../types';
import { getCategory } from '../data/options';

/** The event's own picture, or category artwork when there is none or it does not load. */
export default function EventImage({ event, className = '' }: { event: Pick<Event, 'imageUrl' | 'category'>; className?: string }) {
  const [failed, setFailed] = useState('');
  if (event.imageUrl && event.imageUrl !== failed) {
    return <img src={event.imageUrl} alt="" loading="lazy" onError={() => setFailed(event.imageUrl)} className={`object-cover ${className}`} />;
  }
  const { art, icon } = getCategory(event.category);
  return <div aria-hidden className={`bg-gradient-to-br ${art} flex items-center justify-center text-5xl ${className}`}>{icon}</div>;
}
