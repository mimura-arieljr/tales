import { useEffect, useState } from 'react';
import { formatElapsed } from '../../lib/fan';
import { TicketBar } from './TicketBar';

interface Props {
  roundStartedAt: number | null;
  revealedAt: number | null;
  ticket: string | null;
  onSetTicket(url: string | null): boolean;
}

/** "Now estimating" label with the round timer, and the ticket link. */
export function NowEstimating({ roundStartedAt, revealedAt, ticket, onSetTicket }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const running = roundStartedAt !== null && revealedAt === null;

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  const timer = roundStartedAt === null ? '' : ` · ${formatElapsed((revealedAt ?? now) - roundStartedAt)}`;

  return (
    <section aria-label="Now estimating" className="flex w-full flex-col items-center gap-2">
      <p className="text-sm font-medium uppercase tracking-[0.12em] text-muted tabular-nums">Now estimating{timer}</p>
      <TicketBar ticket={ticket} onSet={onSetTicket} />
    </section>
  );
}
