import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { MapPin } from 'lucide-react';
import MembersOnly from '../components/MembersOnly';
import Modal from '../components/Modal';
import { ErrorNote, Field } from '../components/ui';
import { useApp } from '../context/AppContext';
import { CATEGORIES, getCategory, NEIGHBORHOODS } from '../data/options';
import type { AppUser, Plan } from '../types';
import { api, errorText } from '../utils/api';

const TIERS = { free: 'Free', premium: 'Premium', 'premium-plus': 'Premium Plus' };

function EditProfile({ user, onClose }: { user: AppUser; onClose: () => void }) {
  const { setUser } = useApp();
  const [form, setForm] = useState({ name: user.name, neighborhood: user.neighborhood, bio: user.bio, interests: user.interests });
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try { setUser((await api.updateProfile(form)).user); onClose(); } catch (err) { setError(errorText(err)); }
  };
  return (
    <Modal title="Edit profile" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name"><input className="input" required maxLength={80} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="About you"><textarea className="input" rows={3} maxLength={500} value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} /></Field>
        <Field label="Neighborhood">
          <select className="input" value={form.neighborhood} onChange={e => setForm({ ...form, neighborhood: e.target.value })}>
            <option value="">Choose one</option>
            {NEIGHBORHOODS.map(n => <option key={n}>{n}</option>)}
          </select>
        </Field>
        <fieldset>
          <legend className="text-sm font-medium text-gray-700 mb-2">Interests</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(c => {
              const on = form.interests.includes(c.id);
              return (
                <button key={c.id} type="button" aria-pressed={on}
                  onClick={() => setForm({ ...form, interests: on ? form.interests.filter(i => i !== c.id) : [...form.interests, c.id] })}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium ${on ? 'bg-primary-700 text-white' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'}`}>{c.label}</button>
              );
            })}
          </div>
        </fieldset>
        <ErrorNote>{error}</ErrorNote>
        <button className="w-full btn-primary">Save</button>
      </form>
    </Modal>
  );
}

/** Only appears when the server says plans are on sale. */
function Membership({ plans, tier }: { plans: Plan[]; tier: AppUser['membership_tier'] }) {
  const [error, setError] = useState('');
  const buy = async (id: string) => {
    try { window.location.assign((await api.checkout(id)).checkoutUrl); } catch (err) { setError(errorText(err)); }
  };
  return (
    <section className="bg-white rounded-2xl shadow-md p-6 space-y-4">
      <h2 className="text-xl font-bold text-gray-900">Membership: {TIERS[tier]}</h2>
      {tier === 'free' && plans.map(p => (
        <div key={p.id} className="flex items-center justify-between gap-4 border border-gray-200 rounded-xl p-4">
          <span className="font-semibold">{p.name}, ${(p.price / 100).toFixed(2)} a month</span>
          <button onClick={() => void buy(p.id)} className="btn-primary !py-2">Choose</button>
        </div>
      ))}
      <ErrorNote>{error}</ErrorNote>
    </section>
  );
}

function Profile() {
  const { user, rsvps, savedIds, logout } = useApp();
  const [editing, setEditing] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  useEffect(() => { api.plans().then(r => setPlans(r.plans)).catch(() => {}); }, []);
  if (!user) return null;
  const stats = [['Going or been', rsvps.length], ['Been to', user.events_attended], ['Saved', savedIds.size]] as const;
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      {editing && <EditProfile user={user} onClose={() => setEditing(false)} />}
      <section className="bg-white rounded-2xl shadow-md p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-gray-900 break-words">{user.name}</h1>
            <p className="text-gray-600 break-all">{user.email}</p>
            {user.neighborhood && <p className="flex items-center gap-1 text-gray-600 text-sm mt-1"><MapPin className="w-4 h-4" aria-hidden />{user.neighborhood}</p>}
          </div>
          <button onClick={() => setEditing(true)} className="btn-small">Edit profile</button>
        </div>
        {user.bio && <p className="text-gray-700 mb-5 whitespace-pre-line break-words">{user.bio}</p>}
        {user.interests.length > 0 && <ul aria-label="Interests" className="flex flex-wrap gap-2 mb-6">{user.interests.map(i => <li key={i} className="px-3 py-1 bg-primary-100 text-primary-900 rounded-full text-sm font-medium">{getCategory(i).label}</li>)}</ul>}
        <dl className="grid grid-cols-3 gap-3 text-center">
          {stats.map(([label, value]) => <div key={label} className="bg-gray-50 rounded-xl p-4 flex flex-col-reverse"><dt className="text-xs text-gray-600">{label}</dt><dd className="text-2xl font-bold text-primary-700">{value}</dd></div>)}
        </dl>
      </section>
      {(plans.length > 0 || user.membership_tier !== 'free') && <Membership plans={plans} tier={user.membership_tier} />}
      <button onClick={logout} className="btn-small mx-auto">Sign out</button>
    </main>
  );
}

export default function ProfilePage() {
  return <MembersOnly title="Your profile" reason="Sign in to see your profile and interests."><Profile /></MembersOnly>;
}
