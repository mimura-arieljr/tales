import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link2, Pencil, X } from 'lucide-react';
import { TICKET_URL_ERROR, normalizeTicketUrl, parseTicketLink } from '../../../../shared/ticket';

interface Props {
  ticket: string | null;
  /** Returns false when the change could not be sent. */
  onSet(url: string | null): boolean;
}

/** The ticket being estimated: a link pill, or a paste field when empty or editing. */
export function TicketBar({ ticket, onSet }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pencil = useRef<HTMLButtonElement>(null);
  const errorId = useId();
  const noteId = useId();

  useEffect(() => { if (editing) input.current?.focus(); }, [editing]);

  const startEdit = () => { setValue(ticket ?? ''); setError(false); setEditing(true); };
  const cancel = () => {
    setEditing(false);
    setError(false);
    requestAnimationFrame(() => pencil.current?.focus());
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = normalizeTicketUrl(value);
    if (!res.ok) { setError(true); return; }
    if (onSet(res.url)) { setEditing(false); setValue(''); setError(false); }
  };

  if (ticket && !editing) {
    const { key, site } = parseTicketLink(ticket);
    return (
      <div className="inline-flex h-11 items-center rounded-full border border-border-strong bg-panel pl-1">
        <a
          href={ticket}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-full max-w-[60vw] items-center gap-2.5 rounded-full px-4 text-[15px]"
        >
          <span className="font-semibold text-accent">{key}</span>
          {site && <span className="truncate text-muted">{site}</span>}
        </a>
        <span aria-hidden="true" className="h-5 w-px bg-border-strong" />
        <button
          ref={pencil}
          type="button"
          aria-label="Change ticket link"
          onClick={startEdit}
          className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:bg-panel hover:text-foreground"
        >
          <Pencil className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    );
  }

  const empty = !ticket;
  return (
    <div className="flex w-full max-w-[520px] flex-col items-center">
      <form
        data-testid="ticket-field"
        data-empty={empty ? 'true' : undefined}
        onSubmit={submit}
        className={`flex h-[52px] w-full items-center gap-2 rounded-full border bg-panel pl-4 pr-1.5 focus-within:border-accent ${
          empty ? 'border-dashed border-[#4a4a54]' : 'border-border-strong'
        }`}
      >
        <Link2 aria-hidden="true" className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} />
        <input
          ref={input}
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          aria-label="Ticket link"
          aria-invalid={error || undefined}
          aria-describedby={error ? errorId : noteId}
          placeholder="Paste the ticket link"
          value={value}
          onChange={(e) => { setValue(e.target.value); setError(false); }}
          onKeyDown={(e) => { if (e.key === 'Escape' && !empty) { e.preventDefault(); cancel(); } }}
          className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground placeholder:text-muted focus:outline-none"
        />
        <button type="submit" className="h-10 shrink-0 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent transition-colors hover:bg-[#f8cad7]">
          Set
        </button>
        {!empty && (
          <button
            type="button"
            aria-label="Cancel editing the ticket link"
            onClick={cancel}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-panel hover:text-foreground"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </form>
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-[#ff9b9b]">{TICKET_URL_ERROR}</p>
      ) : (
        <p id={noteId} className="mt-1.5 text-xs text-muted">
          {empty ? 'Optional. Everyone in the room can click it.' : 'Clear the field and press Set to remove the ticket.'}
        </p>
      )}
    </div>
  );
}
