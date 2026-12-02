import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { snap } from '../../test/snap';
import { RoundLine } from './RoundLine';

describe('RoundLine', () => {
  it('before reveal and before voting, asks for a card', () => {
    render(<RoundLine snapshot={snap({ participants: ['Me', 'Ana'] })} me="Me" onAccept={vi.fn()} />);
    expect(screen.getByText('Pick a card from your hand.')).toBeInTheDocument();
  });

  it('before reveal and after voting, names who is left', () => {
    render(<RoundLine snapshot={snap({ participants: ['Me', 'Ana', 'Ben'], users: { Me: 5 } })} me="Me" onAccept={vi.fn()} />);
    expect(screen.getByText('Waiting on Ana and Ben.')).toBeInTheDocument();
  });

  it('after reveal, shows the spread and an Accept button for the most likely value', async () => {
    const user = userEvent.setup();
    const onAccept = vi.fn();
    render(<RoundLine snapshot={snap({ users: { a: 3, b: 5, c: 13 }, revealed: true })} me="a" onAccept={onAccept} />);
    expect(screen.getByText('Spread 3 to 13. Ask the lowest and highest voter to explain.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Accept 5' }));
    expect(onAccept).toHaveBeenCalledWith(5);
    expect(screen.queryByText(/average/i)).not.toBeInTheDocument();
  });

  it('after accepting, the button is gone', () => {
    render(<RoundLine snapshot={snap({ users: { a: 3, b: 5 }, revealed: true, accepted: 3 })} me="a" onAccept={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /accept/i })).not.toBeInTheDocument();
  });

  it('when everyone agrees, says so instead of a spread', () => {
    render(<RoundLine snapshot={snap({ users: { a: 5, b: 5 }, revealed: true })} me="a" onAccept={vi.fn()} />);
    expect(screen.getByText('Everyone picked 5.')).toBeInTheDocument();
  });
});
