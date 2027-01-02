import { useState } from 'react';
import { CalendarSync } from 'lucide-react';
import { api, errorText } from '../utils/api';
import { ErrorNote } from './ui';

/** A private address that calendar apps check by themselves, so changes and cancellations show up there. */
export default function CalendarFeed() {
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const get = async (action: () => Promise<{ path: string }>, done = '') => {
    setError('');
    setNote('');
    try { setUrl(window.location.origin + (await action()).path); setNote(done); } catch (err) { setError(errorText(err)); }
  };
  const copy = () => navigator.clipboard.writeText(url).then(() => setNote('Address copied.'), () => setNote('Select the address and copy it.'));

  return (
    <section className="bg-white rounded-xl shadow-md p-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Keep your own calendar up to date</h2>
        <p className="text-gray-700 mt-1">Follow your SeattleSocial events from Apple, Google or Outlook. New plans, changed times and cancellations show up there by themselves.</p>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {url ? (
        <>
          <input readOnly aria-label="Your calendar address" value={url} onFocus={e => e.target.select()} className="input text-sm" />
          <div className="flex flex-wrap gap-3">
            <button onClick={() => void copy()} className="btn-small">Copy address</button>
            <a href={url.replace(/^https?/, 'webcal')} className="btn-small">Open in my calendar app</a>
            <button onClick={() => { if (window.confirm('Calendars using the old address will stop updating. Make a new one?')) void get(api.resetCalendar, 'This is your new address. The old one no longer works.'); }} className="btn-small">Make a new address</button>
          </div>
          <p className="text-sm text-gray-600">In Google Calendar, choose Other calendars, then From URL, and paste the address. Google can take up to a day to pick up a change. Anyone with this address can see your plans, so keep it to yourself.</p>
        </>
      ) : <button onClick={() => void get(api.calendar)} className="btn-small"><CalendarSync className="w-4 h-4" aria-hidden />Get my calendar address</button>}
      <p role="status" className="text-sm text-green-800">{note}</p>
    </section>
  );
}
