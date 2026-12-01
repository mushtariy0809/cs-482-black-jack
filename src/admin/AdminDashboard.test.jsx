import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockFetch } from '../test/setup.js';
import AdminDashboard from './AdminDashboard.jsx';

const { mockIo, mockSockets } = vi.hoisted(() => {
  const sockets = [];
  const io = (...args) => {
    const handlers = {};
    const socket = {
      on(event, handler) {
        handlers[event] = handler;
        return this;
      },
      timeout() {
        return this;
      },
      emit(event, callback) {
        if (event === 'admin:presence:subscribe') {
          callback(null, { ok: true, onlinePlayerIds: ['p1'] });
        }
        return this;
      },
      connect() {
        queueMicrotask(() => handlers.connect?.());
        return this;
      },
      disconnect() {},
      trigger(event, payload) {
        handlers[event]?.(payload);
      },
      listeners() {
        return Object.keys(handlers);
      }
    };
    sockets.push(socket);
    return socket;
  };
  return { mockIo: io, mockSockets: sockets };
});

vi.mock('socket.io-client', () => ({ io: mockIo }));

beforeEach(() => {
  mockSockets.length = 0;
});

const overview = {
  metrics: { players: 4, rounds: 8, onlineNow: 2, activeTables: 1 },
  results: { win: 5, loss: 2, push: 1 },
  leaderboard: [
    { playerId: 'p1', username: 'Mush', wins: 5 },
    { playerId: 'p2', username: 'Ace', wins: 3 },
    { playerId: 'p3', username: 'Queen', wins: 2 }
  ],
  dailyRounds: [{ _id: '2026-11-12', count: 4 }],
  tables: [{
    id: 't1',
    name: 'Green Room',
    visibility: 'public',
    mode: 'people',
    isSystem: true,
    players: 2,
    maxSeats: 5,
    status: 'waiting',
    seats: []
  }]
};

const players = [{
  id: 'p1',
  username: 'Mush',
  email: 'mush@example.com',
  role: 'player',
  profilePicture: '/assets/avatar2.jpg',
  online: true,
  createdAt: '2026-11-01T00:00:00.000Z'
}, {
  id: 'p2',
  username: 'Ace',
  email: 'ace@example.com',
  role: 'player',
  online: false,
  createdAt: '2026-10-30T00:00:00.000Z'
}];

describe('AdminDashboard', () => {
  it('shows operational overview metrics and live tables', async () => {
    mockFetch([{ url: /\/api\/admin\/overview$/, body: overview }]);
    render(<AdminDashboard player={{ name: 'Admin', token: 'admin-token' }} onLogout={vi.fn()} />);

    expect(await screen.findByText('The club at a glance.')).toBeInTheDocument();
    expect(screen.getByText('Green Room')).toBeInTheDocument();
    expect(screen.getByText('Saved rounds over the last 7 days')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '🏆 Leaderboard' })).toBeInTheDocument();
    expect(screen.getByText('🥇')).toBeInTheDocument();
    expect(screen.getByText('🥈')).toBeInTheDocument();
    expect(screen.getByText('🥉')).toBeInTheDocument();
    expect(screen.getByText('Mush')).toBeInTheDocument();
    expect(screen.getByText('5 wins')).toBeInTheDocument();
    expect(screen.queryByText('Live operations')).not.toBeInTheDocument();
  });

  it('loads player accounts and allows role selection', async () => {
    const fetch = mockFetch([
      { url: /\/api\/admin\/overview$/, body: overview },
      { url: /\/api\/admin\/players$/, body: players },
      {
        url: /\/api\/admin\/players\/p1\/role$/,
        method: 'PATCH',
        body: { ...players[0], role: 'admin' }
      }
    ]);
    const user = userEvent.setup();
    render(<AdminDashboard player={{ name: 'Admin', token: 'admin-token' }} onLogout={vi.fn()} />);

    await user.click(await screen.findByRole('button', { name: 'Players' }));
    const mushRow = await screen.findByRole('row', { name: /Mush mush@example\.com/ });
    await user.click(mushRow);
    expect(await screen.findByText('Online')).toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();
    const profilePicture = screen.getByRole('img', { name: "Mush's profile picture" });
    expect(profilePicture).toHaveAttribute('src', '/assets/avatar2.jpg');
    await user.selectOptions(screen.getByLabelText('Role'), 'admin');
    await user.click(screen.getByRole('button', { name: 'Save role' }));

    expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({ role: 'admin' });
    expect(await screen.findByText('Account role updated.')).toBeInTheDocument();
    const presenceSocket = mockSockets.find(socket => socket.listeners().includes('players:presence'));
    expect(presenceSocket).toBeDefined();
    act(() => presenceSocket.trigger('players:presence', { playerId: 'p1', online: false }));
    expect(screen.getByRole('row', { name: /Mush mush@example\.com/ })).toHaveTextContent('Offline');
  });
});
