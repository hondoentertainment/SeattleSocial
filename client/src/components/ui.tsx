import type { ReactNode } from 'react';

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block text-sm font-medium text-gray-700 ${className}`}>
      <span className="block mb-1">{label}</span>
      {children}
    </label>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{children}</p> : null;
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="py-20 text-center text-gray-600">
      <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
      {label}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
  return (
    <div className="text-center py-14 px-6 bg-white rounded-xl shadow-md">
      <div className="text-5xl mb-4" aria-hidden>{icon}</div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">{title}</h2>
      <div className="text-gray-600 space-y-5">{children}</div>
    </div>
  );
}
