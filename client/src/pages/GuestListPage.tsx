import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Minus, Plus } from 'lucide-react';
import MembersOnly from '../components/MembersOnly';
import { Empty, ErrorNote, Field, Spinner } from '../components/ui';
import type { Guest, GuestList } from '../types';
import { api, errorText } from '../utils/api';
import { formatWhen } from '../utils/dates';

const sum = (list: Guest[], key: 'spots' | 'arrived') => list.reduce((total, g) => total + g[key], 0);

function DoorList({ id }: { id: string }) {
  const [list, setList] = useState<GuestList | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(0);

  const load = useCallback(() => api.organizer.guests(id).then(data => { setList(data); setError(''); }, err => setError(errorText(err))), [id]);
  useEffect(() => {
    void load();
    // People sign up and drop out until the doors open.
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 30_000);
    return () => clearInterval(timer);
  }, [load]);

  const arrive = async (guest: Guest, arrived: number) => {
    setBusyId(guest.id);
    try { setList(await api.organizer.arrive(id, guest.id, arrived)); setError(''); } catch (err) { setError(errorText(err)); } finally { setBusyId(0); }
  };

  if (!list) return error ? <main className="max-w-xl mx-auto px-4 py-20"><ErrorNote>{error}</ErrorNote></main> : <Spinner label="Loading the guest list..." />;
  const { event, guests, waiting } = list;
  const shown = guests.filter(g => g.name.toLowerCase().includes(search.trim().toLowerCase()));
  const expected = sum(guests, 'spots');
  const here = sum(guests, 'arrived');

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to="/organizer" className="inline-flex items-center gap-2 text-gray-700 hover:text-primary-700"><ArrowLeft className="w-5 h-5" aria-hidden />Your listings</Link>
      <div>
        <h1 className="text-3xl font-bold text-gray-900 break-words">{event.title}</h1>
        <p className="text-gray-600">{formatWhen(event)}, {event.venue.name}</p>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {guests.length === 0 ? <Empty icon="🎈" title="No guests yet"><p>People appear here as they sign up.</p></Empty> : (
        <>
          <section className="bg-white rounded-xl shadow-md p-5">
            <p role="status" className="text-2xl font-bold text-gray-900">{here} of {expected} here</p>
            <div className="mt-3 h-2 rounded-full bg-gray-200 overflow-hidden" aria-hidden><div className="h-full bg-green-700" style={{ width: `${(here / expected) * 100}%` }} /></div>
            {event.price !== null && event.price > 0 && <p className="mt-3 text-sm text-gray-600">${event.price} each, paid to you. ${here * event.price} due from the people here.</p>}
          </section>
          <Field label="Find a guest"><input type="search" className="input" value={search} onChange={e => setSearch(e.target.value)} /></Field>
          <ul aria-label="Guests" className="space-y-3">
            {shown.map(g => (
              <li key={g.id} className="bg-white rounded-xl shadow-md p-4 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-900 break-words">{g.name}</p>
                  <p className="text-sm text-gray-600">{g.spots === 1 ? (g.arrived ? 'Here' : 'Not here yet') : `${g.arrived} of ${g.spots} here`}</p>
                </div>
                {g.spots > 1 && g.arrived > 0 && g.arrived < g.spots && (
                  <button disabled={busyId === g.id} onClick={() => void arrive(g, g.arrived + 1)} aria-label={`One more with ${g.name}`} className="btn-small min-h-11 min-w-11"><Plus className="w-4 h-4" aria-hidden /></button>
                )}
                {g.arrived > 0
                  ? <button disabled={busyId === g.id} onClick={() => void arrive(g, g.arrived - 1)} aria-label={`${g.spots > 1 ? 'One fewer with' : 'Undo check-in for'} ${g.name}`} className="btn-small min-h-11 min-w-11">{g.spots > 1 ? <Minus className="w-4 h-4" aria-hidden /> : 'Undo'}</button>
                  : g.spots > 1 && <button disabled={busyId === g.id} onClick={() => void arrive(g, 1)} aria-label={`Check in 1 with ${g.name}`} className="btn-small min-h-11">Just 1</button>}
                {g.arrived === g.spots
                  ? <Check className="w-6 h-6 text-green-700" aria-hidden />
                  : g.arrived === 0 && <button disabled={busyId === g.id} onClick={() => void arrive(g, g.spots)} aria-label={`Check in ${g.name}`} className="btn-primary !px-4 !py-2 min-h-11">{g.spots > 1 ? `All ${g.spots}` : 'Check in'}</button>}
              </li>
            ))}
            {shown.length === 0 && <li className="text-gray-700">Nobody on the list matches "{search.trim()}".</li>}
          </ul>
        </>
      )}
      {waiting.length > 0 && (
        <section className="bg-white rounded-xl shadow-md p-5">
          <h2 className="text-xl font-bold text-gray-900">Waiting for a spot</h2>
          <p className="text-sm text-gray-600 mb-3">They get in by themselves, in this order, when someone drops out or you raise the capacity.</p>
          <ol className="list-decimal pl-5 text-gray-900">{waiting.map((w, i) => <li key={i} className="break-words">{w.name}{w.spots > 1 && `, ${w.spots} spots`}</li>)}</ol>
        </section>
      )}
    </main>
  );
}

export default function GuestListPage() {
  const { id = '' } = useParams();
  return <MembersOnly title="Guest list" reason="Sign in to see who's coming to your event."><DoorList key={id} id={id} /></MembersOnly>;
}
