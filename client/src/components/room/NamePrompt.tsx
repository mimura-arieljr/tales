import { useState, type FormEvent } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';

/** Asks for a name once; the caller saves it locally. */
export function NamePrompt({ onSubmit }: { onSubmit(name: string): void }) {
  const [name, setName] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) onSubmit(name.trim());
  };
  return (
    <Dialog open onClose={() => {}} className="relative z-50">
      <div aria-hidden="true" className="fixed inset-0 bg-black/60" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="w-full max-w-sm rounded-2xl border border-border-strong bg-panel p-6 text-foreground">
          <DialogTitle className="text-lg font-semibold">What should we call you?</DialogTitle>
          <p className="mt-1 text-sm text-muted">Your name shows under your seat. You can change it later.</p>
          <form onSubmit={submit} className="mt-4 flex gap-2">
            <input
              autoFocus
              aria-label="Your name"
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 min-w-0 flex-1 rounded-full border border-border-strong bg-background px-4 text-sm focus:border-accent focus:outline-none"
            />
            <button type="submit" className="h-11 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent transition-colors hover:bg-[#f8cad7]">
              Take a seat
            </button>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
