import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { RoomSnapshot } from '../../../shared/protocol';
import { summarize } from '../lib/summary';
import { RoundTable } from './RoundTable';

const snap = (s: Partial<RoomSnapshot>): RoomSnapshot => ({ participants: [], users: {}, revealed: false, ...s });

describe('RoundTable', () => {
  it('renders one seat per summarize().seats entry with the name visible', () => {
    const s = snap({ participants: ['Ana', 'Ben'], users: { Cai: 5 } });
    render(<RoundTable snapshot={s} />);
    for (const name of summarize(s).seats) expect(screen.getByText(name)).toBeInTheDocument();
    expect(screen.getAllByTestId('seat')).toHaveLength(3);
  });

  it('before reveal, voted seats show the mask and empty seats show the dashed outline', () => {
    render(<RoundTable snapshot={snap({ participants: ['Ana', 'Ben'], users: { Ana: 5 } })} />);
    expect(screen.getByLabelText('Ana has voted')).toBeInTheDocument();
    expect(screen.getByLabelText('Ben has not voted')).toHaveAttribute('data-empty', 'true');
    expect(screen.queryByText('5')).not.toBeInTheDocument();
  });

  it('after reveal, seats show values and the center shows the average', () => {
    const users = { a: 5, b: 5, c: 8, d: 3, e: 5, f: 8, g: 5, h: 8 };
    render(<RoundTable snapshot={snap({ participants: Object.keys(users), users, revealed: true })} />);
    expect(screen.getByLabelText('a voted 5')).toBeInTheDocument();
    expect(screen.getByTestId('table-center')).toHaveTextContent('5.9');
  });

  it('agreement adds the glow', () => {
    const { container } = render(<RoundTable snapshot={snap({ users: { Ana: 5, Ben: 5 }, revealed: true })} />);
    expect(container.firstChild).toHaveAttribute('data-agreement', 'true');
  });

  it('status line text comes from summarize().status', () => {
    const s = snap({ participants: ['Ana', 'Ben'], users: { Ana: 5 } });
    render(<RoundTable snapshot={s} />);
    expect(screen.getByRole('status')).toHaveTextContent(summarize(s).status);
  });

  it('marks your own seat', () => {
    render(<RoundTable snapshot={snap({ participants: ['Ana', 'Ben'] })} me="Ana" />);
    expect(screen.getByText('Ana')).toHaveAttribute('data-me', 'true');
  });
});
