import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TicketBar } from './TicketBar';

const JIRA = 'https://acme.atlassian.net/browse/PAY-214';

describe('TicketBar', () => {
  it('with a ticket, shows one link with the key and site that opens in a new tab', () => {
    render(<TicketBar ticket={JIRA} onSet={vi.fn(() => true)} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', JIRA);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent('PAY-214');
    expect(link).toHaveTextContent('acme.atlassian.net');
    expect(screen.getByRole('button', { name: 'Change ticket link' })).toBeInTheDocument();
  });

  it('the pencil swaps in a prefilled field; Escape cancels', async () => {
    const user = userEvent.setup();
    render(<TicketBar ticket={JIRA} onSet={vi.fn(() => true)} />);
    await user.click(screen.getByRole('button', { name: 'Change ticket link' }));
    const field = screen.getByRole('textbox', { name: 'Ticket link' });
    expect(field).toHaveValue(JIRA);
    expect(field).toHaveFocus();
    expect(screen.getByText('Clear the field and press Set to remove the ticket.')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('link')).toBeInTheDocument();
  });

  it('the close button cancels editing', async () => {
    const user = userEvent.setup();
    const onSet = vi.fn(() => true);
    render(<TicketBar ticket={JIRA} onSet={onSet} />);
    await user.click(screen.getByRole('button', { name: 'Change ticket link' }));
    await user.click(screen.getByRole('button', { name: 'Cancel editing the ticket link' }));
    expect(screen.getByRole('link')).toBeInTheDocument();
    expect(onSet).not.toHaveBeenCalled();
  });

  it('Enter saves a valid link', async () => {
    const user = userEvent.setup();
    const onSet = vi.fn(() => true);
    render(<TicketBar ticket={JIRA} onSet={onSet} />);
    await user.click(screen.getByRole('button', { name: 'Change ticket link' }));
    await user.clear(screen.getByRole('textbox', { name: 'Ticket link' }));
    await user.type(screen.getByRole('textbox', { name: 'Ticket link' }), 'https://github.com/acme/app/issues/7{Enter}');
    expect(onSet).toHaveBeenCalledWith('https://github.com/acme/app/issues/7');
  });

  it('clearing the field and pressing Set removes the ticket', async () => {
    const user = userEvent.setup();
    const onSet = vi.fn(() => true);
    render(<TicketBar ticket={JIRA} onSet={onSet} />);
    await user.click(screen.getByRole('button', { name: 'Change ticket link' }));
    await user.clear(screen.getByRole('textbox', { name: 'Ticket link' }));
    await user.click(screen.getByRole('button', { name: 'Set' }));
    expect(onSet).toHaveBeenCalledWith(null);
  });

  it('rejects anything but http(s) with a message', async () => {
    const user = userEvent.setup();
    const onSet = vi.fn(() => true);
    render(<TicketBar ticket={null} onSet={onSet} />);
    await user.type(screen.getByRole('textbox', { name: 'Ticket link' }), 'javascript:alert(1){Enter}');
    expect(onSet).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a full link starting with http:// or https://');
  });

  it('empty state: dashed paste field, no close button, optional note', () => {
    render(<TicketBar ticket={null} onSet={vi.fn(() => true)} />);
    const field = screen.getByRole('textbox', { name: 'Ticket link' });
    expect(field).toHaveAttribute('placeholder', 'Paste the ticket link');
    expect(screen.getByTestId('ticket-field')).toHaveAttribute('data-empty', 'true');
    expect(screen.queryByRole('button', { name: 'Cancel editing the ticket link' })).not.toBeInTheDocument();
    expect(screen.getByText('Optional. Everyone in the room can click it.')).toBeInTheDocument();
  });
});
