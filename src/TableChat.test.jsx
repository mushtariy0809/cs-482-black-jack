import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TableChat from './TableChat.jsx';

const chatState = vi.hoisted(() => ({
  chatMessages: [],
  privateMessages: [],
  sendTableChat: vi.fn(),
  sendPrivateTableChat: vi.fn()
}));

vi.mock('./realtime/useTables.js', () => ({
  useTables: () => ({
    chatMessages: chatState.chatMessages,
    privateMessages: chatState.privateMessages,
    tableState: {
      tableId: 'table-1',
      seats: [
        { index: 0, name: 'Me' },
        { index: 1, name: 'Alice' }
      ]
    },
    mySeat: { seat: 0 }
  }),
  sendTableChat: chatState.sendTableChat,
  sendPrivateTableChat: chatState.sendPrivateTableChat
}));

describe('TableChat', () => {
  beforeEach(() => {
    chatState.chatMessages = [];
    chatState.privateMessages = [];
    chatState.sendTableChat.mockReset();
    chatState.sendPrivateTableChat.mockReset();
  });

  it('shows unread counts on sender tabs and marks the selected chat read', async () => {
    const onActiveChatChange = vi.fn();
    render(
      <TableChat
        player={{ id: 'me', token: 'token' }}
        table={{ id: 'table-1' }}
        unreadPrivateBySeat={{ 1: 3 }}
        onActiveChatChange={onActiveChatChange}
      />
    );

    const aliceTab = screen.getByRole('button', { name: 'Alice, 3 unread messages' });
    expect(aliceTab).toBeInTheDocument();

    await userEvent.setup().click(aliceTab);

    expect(onActiveChatChange).toHaveBeenCalledWith(1);
  });

  it('switching back to table chat updates the active conversation', async () => {
    const onActiveChatChange = vi.fn();
    const user = userEvent.setup();
    render(
      <TableChat
        player={{ id: 'me', token: 'token' }}
        table={{ id: 'table-1' }}
        onActiveChatChange={onActiveChatChange}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Alice' }));
    await user.click(screen.getByRole('button', { name: 'Table Chat' }));

    expect(onActiveChatChange).toHaveBeenLastCalledWith(null);
  });

  it('scrolls to the latest table message after sending', async () => {
    chatState.sendTableChat.mockImplementation(async text => {
      chatState.chatMessages = [{
        tableId: 'table-1',
        sentAt: '2026-11-24T00:00:00.000Z',
        senderName: 'Me',
        text
      }];
      return { ok: true };
    });

    const user = userEvent.setup();
    const { container } = render(
      <TableChat player={{ id: 'me', token: 'token' }} table={{ id: 'table-1' }} />
    );
    const messagesContainer = container.querySelector('.table-chat-messages');
    Object.defineProperty(messagesContainer, 'scrollHeight', { configurable: true, value: 720 });

    messagesContainer.scrollTop = 0;
    await user.type(screen.getByPlaceholderText('Message table...'), 'Hello');
    await user.click(screen.getByTitle('Send message'));

    expect(await screen.findByText('Hello')).toBeInTheDocument();
    expect(messagesContainer.scrollTop).toBe(720);
  });
});
