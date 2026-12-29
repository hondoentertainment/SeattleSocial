import { useState } from 'react';
import type { ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import AuthModal from './AuthModal';
import type { AuthMode } from './AuthModal';
import { Spinner } from './ui';

/** Shows its children to signed-in members, and a way to sign in to everyone else. */
export default function MembersOnly({ title, reason, children }: { title: string; reason: string; children: ReactNode }) {
  const { user, isAuthLoading } = useApp();
  const [auth, setAuth] = useState<AuthMode | null>(null);
  if (isAuthLoading) return <Spinner label="Signing you in..." />;
  if (user) return children;
  return (
    <main className="max-w-md mx-auto px-4 py-24 text-center">
      {auth && <AuthModal defaultMode={auth} onClose={() => setAuth(null)} />}
      <h1 className="text-3xl font-bold text-gray-900 mb-3">{title}</h1>
      <p className="text-gray-600 mb-6">{reason}</p>
      <div className="flex justify-center gap-3">
        <button onClick={() => setAuth('login')} className="btn-primary">Sign in</button>
        <button onClick={() => setAuth('register')} className="btn-secondary">Create an account</button>
      </div>
    </main>
  );
}
