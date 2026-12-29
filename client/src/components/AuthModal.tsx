import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, errorText } from '../utils/api';
import { useApp } from '../context/AppContext';
import { NEIGHBORHOODS } from '../data/options';
import Modal from './Modal';
import { ErrorNote, Field } from './ui';

export type AuthMode = 'login' | 'register';

export default function AuthModal({ onClose, defaultMode = 'login' }: { onClose: () => void; defaultMode?: AuthMode }) {
  const { login } = useApp();
  const [mode, setMode] = useState(defaultMode);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', neighborhood: '' });
  const isNew = mode === 'register';

  const bind = (field: keyof typeof form) => ({
    value: form[field],
    onChange: (e: { target: { value: string } }) => setForm(f => ({ ...f, [field]: e.target.value })),
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(isNew ? await api.register(form) : await api.login(form));
      onClose();
    } catch (err) {
      setError(errorText(err));
      setLoading(false);
    }
  };

  return (
    <Modal title={isNew ? 'Create your account' : 'Welcome back'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {isNew && <Field label="Name"><input className="input" required maxLength={80} autoComplete="name" {...bind('name')} /></Field>}
        <Field label="Email"><input className="input" type="email" required autoComplete="email" {...bind('email')} /></Field>
        <Field label={isNew ? 'Password (at least 8 characters)' : 'Password'}>
          <input className="input" type="password" required minLength={isNew ? 8 : undefined}
            autoComplete={isNew ? 'new-password' : 'current-password'} {...bind('password')} />
        </Field>
        {isNew && (
          <Field label="Neighborhood (optional)">
            <select className="input" {...bind('neighborhood')}>
              <option value="">Choose one</option>
              {NEIGHBORHOODS.map(n => <option key={n}>{n}</option>)}
            </select>
          </Field>
        )}
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" disabled={loading} className="w-full btn-primary">
          {loading ? 'One moment...' : isNew ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-gray-600">
        {isNew ? 'Already have an account?' : 'New here?'}{' '}
        <button type="button" onClick={() => { setMode(isNew ? 'login' : 'register'); setError(''); }} className="text-primary-700 font-semibold hover:underline">
          {isNew ? 'Sign in instead' : 'Create an account'}
        </button>
      </p>
    </Modal>
  );
}
