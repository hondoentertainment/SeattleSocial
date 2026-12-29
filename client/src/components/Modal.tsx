import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

/** A native dialog: it keeps keyboard focus inside, closes on Escape, and returns focus afterwards. */
export default function Modal({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={e => { e.preventDefault(); onClose(); }}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 sm:p-8 shadow-2xl backdrop:bg-black/60`}>
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2 id={titleId} className="text-2xl font-bold text-gray-900">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-gray-500 hover:text-gray-800"><X className="w-6 h-6" /></button>
      </div>
      {children}
    </dialog>
  );
}
