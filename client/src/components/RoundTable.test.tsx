import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { snap } from '../test/snap';
import { RoundTable } from './RoundTable';

describe('RoundTable', () => {
  it('renders one seat per person with the name visible', () => {
    render(<RoundTable snapshot={snap({ participants: ['Ana', 'Ben'], users: { Cai: 5 } })} />);
    for (const name of ['Ana', 'Ben', 'Cai']) expect(screen.getByText(name)).toBeInTheDocument();
    expect(screen.getAllByTestId('seat')).toHaveLength(3);
  });

  it('before reveal, voted seats are face down and empty seats are dashed', () => {
    render(<RoundTable snapshot={snap({ participants: ['Ana', 'Ben'], users: { Ana: 5 } })} />);
    expect(screen.getByLabelText('Ana has voted')).toBeInTheDocument();
    expect(screen.getByLabelText('Ben has not voted')).toHaveAttribute('data-empty', 'true');
    expect(screen.queryByText('5')).not.toBeInTheDocument();
  });

  it('a face-down card shows the mask, like Fibonifty', () => {
    render(<RoundTable snapshot={snap({ participants: ['Ana'], users: { Ana: 5 } })} />);
    expect(screen.getByLabelText('Ana has voted').querySelector('[data-testid="card-back"] svg')).not.toBeNull();
  });

  it('before reveal, the center shows n/total voted, leaving coffee out of n', () => {
    render(<RoundTable snapshot={snap({ participants: ['A', 'B', 'C'], users: { A: 5, B: 'coffee' } })} />);
    const center = screen.getByTestId('table-center');
    expect(center).toHaveTextContent('1/3');
    expect(center).toHaveTextContent(/voted/i);
  });

  it('after reveal, seats show values and the center shows the most likely value', () => {
    const users = { a: 3, b: 5, c: 8, d: 13 };
    render(<RoundTable snapshot={snap({ participants: Object.keys(users), users, revealed: true })} />);
    expect(screen.getByLabelText('a voted 3')).toBeInTheDocument();
    const center = screen.getByTestId('table-center');
    expect(center).toHaveTextContent('5');
    expect(center).toHaveTextContent(/most likely/i);
  });

  it('once accepted, the center shows the locked value', () => {
    render(<RoundTable snapshot={snap({ users: { a: 3, b: 8 }, revealed: true, accepted: 8 })} />);
    const center = screen.getByTestId('table-center');
    expect(center).toHaveTextContent('8');
    expect(center).toHaveTextContent(/locked/i);
  });

  it('agreement adds the glow', () => {
    const { container } = render(<RoundTable snapshot={snap({ users: { Ana: 5, Ben: 5 }, revealed: true })} />);
    expect(container.firstChild).toHaveAttribute('data-agreement', 'true');
  });

  it('marks your own seat and puts it first, at the bottom', () => {
    render(<RoundTable snapshot={snap({ participants: ['Ana', 'Ben', 'Cy'] })} me="Ben" />);
    expect(screen.getByText('Ben')).toHaveAttribute('data-me', 'true');
    expect(screen.getAllByTestId('seat')[0]).toHaveTextContent('Ben');
  });
});
