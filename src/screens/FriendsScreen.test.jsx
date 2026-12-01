import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FriendsScreen from './FriendsScreen.jsx';
import { mockFetch } from '../test/setup.js';

const me = { type: 'registered', id: 'me', name: 'Mush', token: 'test-token' };
const FRIENDS = 'http://localhost:5000/api/friends';

const lists = (friends, friendRequests) => ({ url: `${FRIENDS}/me`, body: { friends, friendRequests } });

describe('FriendsScreen', () => {
  beforeEach(() => {
    vi.stubGlobal('alert', vi.fn());
  });

  it('shows friends and pending requests', async () => {
    mockFetch([lists(
      [{ _id: 'f1', username: 'jorge', profilePicture: '/assets/avatar2.jpg' }],
      [{ _id: 'r1', username: 'michele' }]
    )]);
    const { container } = render(<FriendsScreen player={me} onBack={() => {}} />);

    expect(await screen.findByText('jorge')).toBeInTheDocument();
    expect(screen.getByText('michele')).toBeInTheDocument();
    expect(container.querySelector('.friend-avatar img')).toHaveAttribute('src', '/assets/avatar2.jpg');
  });

  it('refreshes friend profile pictures while the friends view is open', async () => {
    vi.useFakeTimers();
    let requestCount = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      requestCount += 1;
      const profilePicture = requestCount === 1 ? '/assets/avatar1.jpg' : '/assets/avatar3.jpg';
      return {
        ok: true,
        json: async () => ({
          friends: [{ _id: 'f1', username: 'jorge', profilePicture }],
          friendRequests: []
        })
      };
    }));

    const { container, unmount } = render(<FriendsScreen player={me} onBack={() => {}} />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.querySelector('.friend-avatar img')).toHaveAttribute('src', '/assets/avatar1.jpg');

    await act(async () => {
      vi.advanceTimersByTime(3000);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.querySelector('.friend-avatar img')).toHaveAttribute('src', '/assets/avatar3.jpg');

    unmount();
    vi.useRealTimers();
  });

  it('shows empty states', async () => {
    mockFetch([lists([], [])]);
    render(<FriendsScreen player={me} onBack={() => {}} />);

    expect(await screen.findByText('No pending friend requests.')).toBeInTheDocument();
    expect(screen.getByText("You haven't added any friends yet.")).toBeInTheDocument();
  });

  it('shows an error when the friends list cannot load', async () => {
    mockFetch([{ url: `${FRIENDS}/me`, status: 500, body: {} }]);
    render(<FriendsScreen player={me} onBack={() => {}} />);
    expect(await screen.findByText('Unable to load your friends.')).toBeInTheDocument();
  });

  it('accepting a request refreshes both lists', async () => {
    let accepted = false;
    const fetch = vi.fn(async (url, options = {}) => {
      if (options.method === 'POST') {
        accepted = true;
        return { ok: true, json: async () => ({ message: 'Friend request accepted!' }) };
      }
      const body = accepted
        ? { friends: [{ _id: 'r1', username: 'michele' }], friendRequests: [] }
        : { friends: [], friendRequests: [{ _id: 'r1', username: 'michele' }] };
      return { ok: true, json: async () => body };
    });
    vi.stubGlobal('fetch', fetch);
    const user = userEvent.setup();
    render(<FriendsScreen player={me} onBack={() => {}} />);

    await user.click(await screen.findByRole('button', { name: 'Accept' }));

    expect(fetch).toHaveBeenCalledWith(`${FRIENDS}/accept`, expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ playerId: 'me', requesterId: 'r1' });
    expect(alert).toHaveBeenCalledWith('Friend request accepted!');
    expect(await screen.findByText('No pending friend requests.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chat with michele' })).toBeInTheDocument();
  });

  it('shows the server message when an action is refused', async () => {
    mockFetch([
      lists([{ _id: 'f1', username: 'jorge' }], []),
      { url: `${FRIENDS}/remove`, method: 'DELETE', status: 404, body: { message: 'Player not found.' } }
    ]);
    const user = userEvent.setup();
    render(<FriendsScreen player={me} onBack={() => {}} />);

    await user.click(await screen.findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Player not found.'));
  });

  it('searching hides the player themself and sends a friend request', async () => {
    const fetch = mockFetch([
      lists([], []),
      { url: /search\?username=/, body: [{ _id: 'me', username: 'Mush' }, { _id: 'j1', username: 'jim' }] },
      { url: `${FRIENDS}/request`, method: 'POST', body: { message: 'ok' } }
    ]);
    const user = userEvent.setup();
    render(<FriendsScreen player={me} onBack={() => {}} />);

    const search = screen.getByRole('searchbox', { name: 'Search players by username' });
    await user.type(search, 'ji');
    const results = await screen.findByText('jim');
    const row = results.closest('.search-result');
    expect(screen.queryAllByText('Mush')).toHaveLength(0);

    await user.click(within(row).getByRole('button', { name: '+ Add Friend' }));
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Friend request sent successfully!'));
    const request = fetch.mock.calls.find(([url]) => url === `${FRIENDS}/request`);
    expect(JSON.parse(request[1].body)).toEqual({ senderId: 'me', receiverId: 'j1' });
  });

  it('says so when a search finds nobody', async () => {
    mockFetch([lists([], []), { url: /search\?username=/, body: [] }]);
    const user = userEvent.setup();
    render(<FriendsScreen player={me} onBack={() => {}} />);

    await user.type(screen.getByPlaceholderText('Search username...'), 'zz');
    expect(await screen.findByText('No players found.')).toBeInTheDocument();
  });

  it('opens a chat with the friend profile picture', async () => {
    mockFetch([
      lists([{ _id: 'f1', username: 'jorge', profilePicture: '/assets/avatar2.jpg' }], []),
      { url: 'http://localhost:5000/api/messages/me/f1', body: [] }
    ]);
    const user = userEvent.setup();
    const { container } = render(<FriendsScreen player={me} messageCounts={{ f1: 4 }} onBack={() => {}} />);

    await user.click(await screen.findByRole('button', { name: 'Chat with jorge, 4 unread messages' }));
    expect(await screen.findByText('No messages yet. Say hello!')).toBeInTheDocument();
    const friendPictures = container.querySelectorAll('.chat-header-avatar img, .chat-large-avatar img');
    expect(friendPictures).toHaveLength(2);
    friendPictures.forEach(image => expect(image).toHaveAttribute('src', '/assets/avatar2.jpg'));
  });

  it('opens at the latest messages and scrolls down after sending', async () => {
    let resolveMessages;
    let messageRequestCount = 0;
    vi.stubGlobal('fetch', vi.fn(url => {
      if (url === `${FRIENDS}/me`) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ friends: [{ _id: 'f1', username: 'jorge' }], friendRequests: [] })
        });
      }

      if (url === 'http://localhost:5000/api/messages/me/f1') {
        messageRequestCount += 1;
        if (messageRequestCount > 1) {
          return Promise.resolve({
            ok: true,
            json: async () => [
              { _id: 'm1', sender: { _id: 'f1' }, message: 'Latest message' },
              { _id: 'm2', sender: { _id: 'me' }, message: 'My reply' }
            ]
          });
        }
        return new Promise(resolve => {
          resolveMessages = resolve;
        });
      }

      if (url === 'http://localhost:5000/api/messages/send') {
        return Promise.resolve({ ok: true, json: async () => ({}) });
      }

      throw new Error(`Unexpected fetch: ${url}`);
    }));

    const user = userEvent.setup();
    render(<FriendsScreen player={me} onBack={() => {}} />);
    await user.click(await screen.findByRole('button', { name: 'Chat with jorge' }));

    const loadingMessage = await screen.findByText('Loading messages...');
    const messagesContainer = loadingMessage.closest('.instagram-chat-messages');
    Object.defineProperty(messagesContainer, 'scrollHeight', { configurable: true, value: 900 });

    await act(async () => {
      resolveMessages({
        ok: true,
        json: async () => [{ _id: 'm1', sender: { _id: 'f1' }, message: 'Latest message' }]
      });
    });

    expect(await screen.findByText('Latest message')).toBeInTheDocument();
    expect(messagesContainer.scrollTop).toBe(900);

    messagesContainer.scrollTop = 0;
    await user.type(screen.getByPlaceholderText('Message jorge...'), 'My reply');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('My reply')).toBeInTheDocument();
    expect(messagesContainer.scrollTop).toBe(900);
  });
});
