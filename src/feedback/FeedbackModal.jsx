import React, { useLayoutEffect, useRef, useState } from 'react';
import { API_URL } from '../apiUrl.js';

function MessageTime({ value }) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return (
    <time className="feedback-message-time" dateTime={date.toISOString()}>
      {date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
    </time>
  );
}

export default function FeedbackModal({ player, onClose }) {
  const [view, setView] = useState('new');
  const [title, setTitle] = useState('');
  const [importance, setImportance] = useState('medium');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const conversationRef = useRef(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [replyError, setReplyError] = useState('');
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketError, setTicketError] = useState('');

  const selectedTicket = tickets.find(ticket => ticket._id === selectedTicketId) ?? null;

  useLayoutEffect(() => {
    if (selectedTicketId && conversationRef.current) {
      conversationRef.current.scrollTop = conversationRef.current.scrollHeight;
    }
  }, [selectedTicketId, selectedTicket?.replies?.length]);

  async function showMyFeedback() {
    setView('mine');
    setSelectedTicketId('');
    setReplyMessage('');
    setReplyError('');
    setTicketError('');
    setLoadingTickets(true);

    try {
      const response = await fetch(`${API_URL}/api/feedback/mine`, {
        headers: { Authorization: `Bearer ${player.token}` }
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load your feedback.');
      }

      setTickets(data);
    } catch (requestError) {
      setTicketError(requestError.message);
    } finally {
      setLoadingTickets(false);
    }
  }

  async function sendReply(event) {
    event.preventDefault();
    const message = replyMessage.trim();
    if (!selectedTicket || !message) return;

    setReplyError('');
    setSendingReply(true);

    try {
      const response = await fetch(`${API_URL}/api/feedback/${selectedTicket._id}/replies`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${player.token}`
        },
        body: JSON.stringify({ message })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to send your message.');
      }

      setTickets(current => current.map(ticket => ticket._id === data._id ? data : ticket));
      setReplyMessage('');
    } catch (requestError) {
      setReplyError(requestError.message);
    } finally {
      setSendingReply(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSending(true);

    try {
      const response = await fetch(`${API_URL}/api/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${player.token}`
        },
        body: JSON.stringify({ title, importance, description })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Unable to send feedback.');
      }

      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="feedback-overlay"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`feedback-dialog${view === 'mine' && selectedTicket ? ' feedback-dialog-chat' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-dialog-title"
      >
        <button className="feedback-close" type="button" onClick={onClose} aria-label="Close feedback form">
          ×
        </button>
        <p className="feedback-eyebrow">PLAYER SUPPORT</p>
        <h2 id="feedback-dialog-title">{view === 'new' ? 'Send feedback' : 'My feedback'}</h2>
        <div className="feedback-tabs" role="tablist" aria-label="Feedback options">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'new'}
            className={view === 'new' ? 'active' : ''}
            onClick={() => setView('new')}
          >
            New ticket
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'mine'}
            className={view === 'mine' ? 'active' : ''}
            onClick={showMyFeedback}
          >
            My tickets
          </button>
        </div>
        {view === 'mine' ? (
          <section
            className={`feedback-history${selectedTicket ? ' feedback-history-chat' : ''}`}
            aria-label="Your feedback tickets"
          >
            {ticketError && <p className="feedback-form-error" role="alert">{ticketError}</p>}
            {loadingTickets ? (
              <p className="feedback-history-empty">Loading your tickets…</p>
            ) : tickets.length ? (
              selectedTicket ? (
                <div className="feedback-chat">
                  <div className="feedback-chat-header">
                    <button
                      className="feedback-back-to-tickets"
                      type="button"
                      aria-label="Back to tickets"
                      onClick={() => {
                        setSelectedTicketId('');
                        setReplyMessage('');
                        setReplyError('');
                      }}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M19 12H5m7 7-7-7 7-7" />
                      </svg>
                    </button>
                    <div>
                      <h3>{selectedTicket.title}</h3>
                      <div className="feedback-ticket-badges">
                        <span className={`feedback-ticket-status feedback-ticket-status-${selectedTicket.status}`}>
                          {selectedTicket.status}
                        </span>
                        <span className={`feedback-ticket-importance feedback-ticket-importance-${selectedTicket.importance}`}>
                          {selectedTicket.importance} Importance
                        </span>
                      </div>
                    </div>
                  </div>
                  <div
                    className="feedback-history-detail"
                    role="log"
                    aria-label={`Conversation for ${selectedTicket.title}`}
                    aria-live="polite"
                    ref={conversationRef}
                  >
                    <article className="feedback-history-message feedback-player-message">
                      <strong>You</strong>
                      <p>{selectedTicket.description}</p>
                      <MessageTime value={selectedTicket.createdAt} />
                    </article>
                    {(selectedTicket.replies || []).map((item, index) => (
                      <article
                        className={`feedback-history-message ${item.senderRole === 'admin' ? 'feedback-admin-message' : 'feedback-player-message'}`}
                        key={`${item.createdAt}-${index}`}
                      >
                        <strong>{item.senderRole === 'admin' ? 'Admin' : 'You'}</strong>
                        <p>{item.message}</p>
                        <MessageTime value={item.createdAt} />
                      </article>
                    ))}
                    {!selectedTicket.replies?.length && (
                      <p className="feedback-history-empty">The admin has not replied yet.</p>
                    )}
                  </div>
                  <form className="feedback-reply-form" onSubmit={sendReply}>
                    <label className="visually-hidden" htmlFor="feedback-reply-message">Message to admin</label>
                    <textarea
                      id="feedback-reply-message"
                      value={replyMessage}
                      onChange={event => setReplyMessage(event.target.value)}
                      maxLength="2000"
                      rows="3"
                      placeholder="Write a message..."
                      required
                    />
                    {replyError && <p className="feedback-form-error" role="alert">{replyError}</p>}
                    <button type="submit" disabled={sendingReply || !replyMessage.trim()}>
                      {sendingReply ? 'Sending…' : 'Send message'}
                    </button>
                  </form>
                </div>
              ) : (
                <div className="feedback-history-list">
                  {tickets.map(ticket => (
                    <button
                      type="button"
                      key={ticket._id}
                      onClick={() => {
                        setSelectedTicketId(ticket._id);
                        setReplyMessage('');
                        setReplyError('');
                      }}
                    >
                      <strong>{ticket.title}</strong>
                      <span>{ticket.status} · {ticket.importance} importance</span>
                    </button>
                  ))}
                </div>
              )
            ) : (
              <p className="feedback-history-empty">You haven’t submitted any tickets yet.</p>
            )}
          </section>
        ) : submitted ? (
          <div className="feedback-success">
            <span className="feedback-success-mark" aria-hidden="true">✓</span>
            <h3>Thanks for reaching out.</h3>
            <p>Your feedback was sent to the admin team.</p>
            <button className="primary wide" type="button" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <p className="feedback-intro">Tell us what happened or how we can make the game better.</p>
            <form onSubmit={submit}>
              <label>
                Title
                <input
                  autoFocus
                  required
                  maxLength="120"
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  placeholder="A short summary"
                />
              </label>
              <label>
                Importance
                <select value={importance} onChange={event => setImportance(event.target.value)}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
              <label>
                Description
                <textarea
                  required
                  maxLength="5000"
                  rows="5"
                  value={description}
                  onChange={event => setDescription(event.target.value)}
                  placeholder="Share the details with the admin..."
                />
              </label>
              {error && <p className="feedback-form-error" role="alert">{error}</p>}
              <button className="primary wide feedback-submit" type="submit" disabled={sending}>
                {sending ? 'Sending…' : 'Send to admin'}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
