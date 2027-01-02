import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import MembersOnly from '../components/MembersOnly';
import Modal from '../components/Modal';
import { Empty, ErrorNote, Field, Spinner } from '../components/ui';
import { useApp } from '../context/AppContext';
import { CATEGORIES, NEIGHBORHOODS } from '../data/options';
import type { Event, EventCategory, EventForm, OrganizerStats } from '../types';
import { api, errorText } from '../utils/api';
import { formatWhen, seattleNow } from '../utils/dates';

const NEW_EVENT: EventForm = {
  title: '', description: '', venueName: '', venueAddress: '', venueNeighborhood: 'Capitol Hill',
  startTime: '', endTime: '', category: 'music', price: 0, capacity: 50, imageUrl: '', tags: [],
};

const toForm = (e: Event): EventForm => ({
  title: e.title, description: e.description, venueName: e.venue.name, venueAddress: e.venue.address, venueNeighborhood: e.venue.neighborhood,
  startTime: e.startTime, endTime: e.endTime, category: e.category, price: e.price ?? 0, capacity: e.capacity, imageUrl: e.imageUrl, tags: e.tags,
});

function EventEditor({ event, onClose, onSaved }: { event: Event | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(event ? toForm(event) : NEW_EVENT);
  const [tags, setTags] = useState(form.tags.join(', '));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (change: Partial<EventForm>) => setForm(f => ({ ...f, ...change }));
  const bind = (field: 'title' | 'description' | 'venueName' | 'venueAddress' | 'venueNeighborhood' | 'startTime' | 'endTime' | 'imageUrl') => ({
    className: 'input', value: form[field], onChange: (e: { target: { value: string } }) => set({ [field]: e.target.value }),
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const body = { ...form, tags: tags.split(',').map(t => t.trim()).filter(Boolean) };
      await (event ? api.organizer.update(event.id, body) : api.organizer.create(body));
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  return (
    <Modal wide title={event ? 'Edit event' : 'New event'} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Title" className="sm:col-span-2"><input required maxLength={120} {...bind('title')} /></Field>
        <Field label="Description" className="sm:col-span-2"><textarea required rows={3} maxLength={4000} {...bind('description')} /></Field>
        <Field label="Starts (Seattle time)"><input required type="datetime-local" {...bind('startTime')} /></Field>
        <Field label="Ends"><input required type="datetime-local" min={form.startTime} {...bind('endTime')} /></Field>
        <Field label="Venue"><input required maxLength={120} {...bind('venueName')} /></Field>
        <Field label="Street address"><input maxLength={200} {...bind('venueAddress')} /></Field>
        <Field label="Neighborhood"><select {...bind('venueNeighborhood')}>{[...new Set([...NEIGHBORHOODS, form.venueNeighborhood])].map(n => <option key={n}>{n}</option>)}</select></Field>
        <Field label="Category">
          <select className="input" value={form.category} onChange={e => set({ category: e.target.value as EventCategory })}>{CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
        </Field>
        <Field label="Price in dollars (0 for free)"><input className="input" type="number" min={0} step="0.01" required value={form.price} onChange={e => set({ price: Number(e.target.value) })} /></Field>
        <Field label="Capacity (0 for no limit)"><input className="input" type="number" min={0} step={1} required value={form.capacity} onChange={e => set({ capacity: Number(e.target.value) })} /></Field>
        <Field label="Picture address (optional)" className="sm:col-span-2"><input type="url" pattern="https://.*" title="Start with https://" {...bind('imageUrl')} /></Field>
        <Field label="Tags, separated by commas (optional)" className="sm:col-span-2"><input className="input" value={tags} onChange={e => setTags(e.target.value)} /></Field>
        <div className="sm:col-span-2 space-y-4">
          <ErrorNote>{error}</ErrorNote>
          <p className="text-sm text-gray-600">SeattleSocial takes no payment. If you set a price, collect it from guests yourself.</p>
          <button disabled={saving} className="w-full btn-primary">{saving ? 'Saving...' : event ? 'Save changes' : 'Publish event'}</button>
        </div>
      </form>
    </Modal>
  );
}

function Dashboard() {
  const { refreshEvents } = useApp();
  const [data, setData] = useState<{ events: Event[]; stats: OrganizerStats } | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Event | 'new' | null>(null);

  const load = useCallback(() => api.organizer.events().then(setData, err => setError(errorText(err))), []);
  useEffect(() => { void load(); }, [load]);

  const change = async (action: () => Promise<unknown>) => {
    setError('');
    try { await action(); await Promise.all([load(), refreshEvents()]); } catch (err) { setError(errorText(err)); }
  };
  const remove = (event: Event) => {
    const warning = event.going > 0 ? ` ${event.going} going will be told it's off.` : '';
    if (window.confirm(`Delete ${event.title}?${warning} This can't be undone.`)) void change(() => api.organizer.remove(event.id));
  };

  if (!data) return error ? <main className="max-w-xl mx-auto px-4 py-20"><ErrorNote>{error}</ErrorNote></main> : <Spinner label="Loading your events..." />;
  const { events, stats } = data;
  const now = seattleNow();
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {editing && (
        <EventEditor event={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); void change(async () => {}); }} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-gray-900">Your listings</h1>
        <button onClick={() => setEditing('new')} className="btn-primary flex items-center gap-2"><Plus className="w-5 h-5" aria-hidden />New event</button>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {events.length === 0
        ? <Empty icon="🎪" title="No listings yet"><p>Your event appears on the front page as soon as you publish it.</p></Empty>
        : (
          <>
            <dl className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {([['Listings', stats.totalEvents], ['Upcoming', stats.upcomingEvents], ['People going', stats.totalGoing], ['Expected at the door', `$${stats.expectedAtDoor}`]] as const).map(([label, value]) => (
                <div key={label} className="bg-white rounded-xl shadow-md p-4 flex flex-col-reverse"><dt className="text-sm text-gray-600">{label}</dt><dd className="text-2xl font-bold text-gray-900">{value}</dd></div>
              ))}
            </dl>
            <ul className="space-y-3">
              {events.map(e => (
                <li key={e.id} className="bg-white rounded-xl shadow-md p-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <div className="flex-1 min-w-[12rem]">
                    <Link to={`/events/${e.id}`} className="font-semibold text-gray-900 hover:text-primary-700">{e.title}</Link>
                    <p className="text-sm text-gray-600">{formatWhen(e)}</p>
                  </div>
                  <div className="text-sm text-gray-700"><p>{e.going}{e.capacity > 0 && ` of ${e.capacity}`} going</p>
                    <Link to={`/organizer/${e.id}/guests`} aria-label={`Guest list for ${e.title}`} className="inline-block py-1 font-medium text-primary-700 hover:underline">Guest list</Link></div>
                  <span className={`px-2 py-1 rounded-full text-xs font-semibold ${e.endTime <= now || !e.isPublished ? 'bg-gray-200 text-gray-800' : 'bg-green-100 text-green-900'}`}>
                    {e.endTime <= now ? 'Ended' : e.isPublished ? 'Published' : 'Hidden'}
                  </span>
                  <div className="flex gap-1">
                    <button aria-label={`${e.isPublished ? 'Hide' : 'Publish'} ${e.title}`} onClick={() => void change(() => api.organizer.publish(e.id, !e.isPublished))} className="btn-icon">{e.isPublished ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>
                    <button aria-label={`Edit ${e.title}`} onClick={() => setEditing(e)} className="btn-icon"><Edit2 className="w-5 h-5" /></button>
                    <button aria-label={`Delete ${e.title}`} onClick={() => remove(e)} className="btn-icon hover:text-red-700"><Trash2 className="w-5 h-5" /></button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
    </main>
  );
}

export default function OrganizerDashboard() {
  return <MembersOnly title="List an event" reason="Sign in to publish an event and see who's going."><Dashboard /></MembersOnly>;
}
