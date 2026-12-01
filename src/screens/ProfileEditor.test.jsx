import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProfileEditor from './ProfileEditor.jsx';
import { mockFetch } from '../test/setup.js';

const historyUrl = 'http://localhost:5000/api/history/p1';

describe('ProfileEditor', () => {
  it('shows the player card drawn most often in completed hands', async () => {
    mockFetch([{
      url: historyUrl,
      body: [
        { playerCards: [{ rank: 'A', suit: 'spades' }, { rank: 'K', suit: 'hearts' }] },
        { playerCards: [{ rank: 'A', suit: 'spades' }, { rank: 'K', suit: 'hearts' }] },
        { playerCards: [{ rank: 'A', suit: 'spades' }] }
      ]
    }]);

    render(
      <ProfileEditor
        player={{ id: 'p1', name: 'Michele' }}
        onSave={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(await screen.findByLabelText('A of spades')).toBeInTheDocument();
    expect(screen.queryByText(/Drawn/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your Favorite Card' })).toBeInTheDocument();
  });

  it('shows a helpful message when the player has no recorded cards', async () => {
    mockFetch([{ url: historyUrl, body: [] }]);
    render(
      <ProfileEditor
        player={{ id: 'p1', name: 'Michele' }}
        onSave={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(await screen.findByText('Play some hands to discover your most-drawn card.')).toBeInTheDocument();
  });

  it('shows the live chip total and saves the selected avatar with the username', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <ProfileEditor
        player={{ name: 'Michele' }}
        onSave={onSave}
        onCancel={vi.fn()}
      />
    );

    expect(screen.queryByText(/total chips/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText('21 Club member')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Change username'));
    await user.type(screen.getByLabelText('Change username'), 'Michele B');
    await user.click(screen.getByRole('button', { name: 'Choose avatar3' }));
    await user.click(screen.getByRole('button', { name: /Master/ }));
    expect(screen.getByRole('button', { name: /Master/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Apply Changes' }));

    expect(onSave).toHaveBeenCalledWith({
      name: 'Michele B',
      profilePicture: '/assets/avatar3.jpg',
      profileLevel: 'master'
    });
  });

  it('lets the player randomize an avatar and restore their saved profile defaults', async () => {
    const user = userEvent.setup();
    render(
      <ProfileEditor
        player={{ name: 'Michele', profilePicture: '/assets/avatar1.jpg' }}
        onSave={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Random Avatar' }));
    expect(screen.getByRole('button', { name: 'Choose avatar1' })).toHaveAttribute('aria-pressed', 'false');
    expect(within(screen.getByRole('group', { name: 'Choose an avatar' })).getAllByRole('button', { pressed: true })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /Master/ }));

    await user.clear(screen.getByLabelText('Change username'));
    await user.type(screen.getByLabelText('Change username'), 'Changed');
    await user.click(screen.getByRole('button', { name: 'Reset to Default' }));

    expect(screen.getByLabelText('Change username')).toHaveValue('Michele');
    expect(screen.getByRole('button', { name: 'Choose avatar1' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Rookie/ })).toHaveAttribute('aria-pressed', 'true');
  });
});
