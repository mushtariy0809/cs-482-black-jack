import React, { useEffect, useState } from 'react';
import Card, { ASSETS } from '../components/Card.jsx';
import { API_URL } from '../apiUrl.js';

const MAX_PROFILE_IMAGE_SIZE_MB = 5;

const PROFILE_LEVELS = [
  { value: 'rookie', label: 'Rookie', icon: '♣' },
  { value: 'beginner', label: 'Beginner', icon: '♦' },
  { value: 'intermediate', label: 'Intermediate', icon: '♠' },
  { value: 'expert', label: 'Expert', icon: '★' },
  { value: 'master', label: 'Master', icon: '♛' }
];

export function getFavoriteCard(history) {
  const counts = new Map();

  history.forEach(hand => {
    (hand.playerCards || []).forEach(card => {
      if (!card?.rank || !card?.suit) return;

      const key = `${card.rank}:${card.suit}`;
      const current = counts.get(key);
      if (current) current.count += 1;
      else counts.set(key, { card, count: 1 });
    });
  });

  return [...counts.values()].reduce(
    (favorite, candidate) => candidate.count > (favorite?.count ?? 0) ? candidate : favorite,
    null
  );
}

function ProfileIcon({ name }) {
  const paths = {
    user: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M4.5 20c.8-3.5 3.2-5.5 7.5-5.5s6.7 2 7.5 5.5" />
      </>
    ),
    image: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9" r="1.5" />
        <path d="m4 18 5-5 3 3 3-4 5 6" />
      </>
    ),
    settings: (
      <>
        <path d="m10 2-.5 2.2a8 8 0 0 0-1.8.8L5.8 3.8 3.8 5.8 5 7.7a8 8 0 0 0-.8 1.8L2 10v3l2.2.5a8 8 0 0 0 .8 1.8l-1.2 1.9 2 2 1.9-1.2a8 8 0 0 0 1.8.8L10 21h3l.5-2.2a8 8 0 0 0 1.8-.8l1.9 1.2 2-2-1.2-1.9a8 8 0 0 0 .8-1.8L21 13v-3l-2.2-.5a8 8 0 0 0-.8-1.8l1.2-1.9-2-2-1.9 1.2a8 8 0 0 0-1.8-.8L13 2z" />
        <circle cx="11.5" cy="11.5" r="3" />
      </>
    )
  };

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export default function ProfileEditor({ player, onSave, onCancel }) {
  const [username, setUsername] = useState(player.name);
  const [profilePicture, setProfilePicture] = useState(
    player.profilePicture || ''
  );
  const [profileLevel, setProfileLevel] = useState(player.profileLevel || 'rookie');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [favoriteCard, setFavoriteCard] = useState(null);
  const [favoriteCardLoading, setFavoriteCardLoading] = useState(true);
  const [favoriteCardError, setFavoriteCardError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadFavoriteCard() {
      if (!player.id) {
        setFavoriteCardLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/api/history/${player.id}`);
        if (!response.ok) throw new Error('Could not load game history.');

        const history = await response.json();
        if (!Array.isArray(history)) throw new Error('Invalid game history response.');

        if (active) setFavoriteCard(getFavoriteCard(history));
      } catch {
        if (active) setFavoriteCardError('Unable to load your favorite card.');
      } finally {
        if (active) setFavoriteCardLoading(false);
      }
    }

    loadFavoriteCard();
    return () => {
      active = false;
    };
  }, [player.id]);

  const avatars = [
    'avatar1.jpg',
    'avatar2.jpg',
    'avatar3.jpg',
    'avatar4.jpg',
    'avatar5.jpg',
    'avatar6.jpg'
  ];

  function handleImageUpload(event) {
    const file = event.target.files[0];

    if (file) {
      if (file.size > MAX_PROFILE_IMAGE_SIZE_MB * 1024 * 1024) {
        setError(`Choose an image no larger than ${MAX_PROFILE_IMAGE_SIZE_MB} MB.`);
        return;
      }

      setError('');
      const reader = new FileReader();

      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setProfilePicture(reader.result);
        } else {
          setError('Unable to read selected image.');
        }
      };
      reader.onerror = () => setError('Unable to read selected image.');

      reader.readAsDataURL(file);
    }
  }

  async function handleSave() {
    setError('');
    setSaving(true);
    try {
      await onSave({ name: username, profilePicture, profileLevel });
    } catch (saveError) {
      setError(saveError.message || 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  }

  function chooseRandomAvatar() {
    const choices = avatars.filter((avatar) => `${ASSETS}${avatar}` !== profilePicture);
    const avatar = choices[Math.floor(Math.random() * choices.length)];
    setProfilePicture(`${ASSETS}${avatar}`);
    setError('');
  }

  function resetProfile() {
    setUsername(player.name);
    setProfilePicture(player.profilePicture || '');
    setProfileLevel(player.profileLevel || 'rookie');
    setError('');
  }

  return (
    <section className="profile-editor" aria-labelledby="profile-title">
      <div className="profile-hero">
        <div className="profile-hero-content">
          <div className="profile-hero-avatar">
            {profilePicture
              ? <img src={profilePicture} alt="" />
              : <span aria-hidden="true">{username.charAt(0).toUpperCase()}</span>}
          </div>
          <div className="profile-hero-name">
            <h1 id="profile-title">{username || 'Your profile'}</h1>
          </div>
        </div>
        <div className="profile-member-badge" aria-label="21 Club member">
          <small>21 CLUB</small>
          <strong>MEMBER</strong>
        </div>
      </div>

      <div className="profile-editor-panels">
        <div className="profile-editor-panel profile-identity-panel">
          <div className="profile-editor-section profile-name-section">
            <h2><ProfileIcon name="user" /> Change Username</h2>
            <div className="profile-username-row">
              <label className="profile-username-field">
                <span className="visually-hidden">Change username</span>
                <input
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  maxLength={32}
                  aria-label="Change username"
                />
              </label>
              <button
                type="button"
                className="profile-inline-save"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>

          <div className="profile-editor-section">
            <h2><ProfileIcon name="image" /> Select Avatar</h2>
            <div className="profile-avatar-layout">
              <div className="avatar-options" role="group" aria-label="Choose an avatar">
                {avatars.map((avatar) => {
                  const src = `${ASSETS}${avatar}`;
                  const selected = profilePicture === src;
                  return (
                    <button
                      key={avatar}
                      type="button"
                      className={selected ? 'selected' : ''}
                      onClick={() => {
                        setProfilePicture(src);
                        setError('');
                      }}
                      aria-label={`Choose ${avatar.replace('.jpg', '')}`}
                      aria-pressed={selected}
                    >
                      <img src={src} alt="" />
                    </button>
                  );
                })}
              </div>
              <label className="profile-own-upload">
                <span className="profile-upload-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 18H7a4 4 0 0 1-.7-7.9A6 6 0 0 1 17.5 8a4.5 4.5 0 0 1 1.5 10Z" />
                    <path d="M12 14V8m-2.5 2.5L12 8l2.5 2.5" />
                  </svg>
                </span>
                <strong>Upload your own image</strong>
                <span className="profile-upload-note">JPG, PNG or GIF · max {MAX_PROFILE_IMAGE_SIZE_MB} MB</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} />
              </label>
            </div>
          </div>

          <div className="profile-editor-section profile-quick-actions">
            <h2><ProfileIcon name="settings" /> Quick Profile Actions</h2>
            <div className="profile-quick-action-buttons">
              <button className="profile-random-button" type="button" onClick={chooseRandomAvatar}>
                <span className="profile-random-icon" aria-hidden="true">
                  <svg viewBox="0 0 28 28">
                    <path d="M14 1.8 26 8.5v11L14 26.2 2 19.5v-11L14 1.8Z" fill="currentColor" stroke="#18170f" strokeWidth="1.1" />
                    <path d="m2.8 8.7 11.2 6.2 11.2-6.2M14 14.9v10.6" fill="none" stroke="#18170f" strokeWidth="1.4" />
                    <circle cx="10" cy="7.7" r="1.45" fill="#18170f" />
                    <circle cx="18" cy="7.7" r="1.45" fill="#18170f" />
                    <circle cx="8" cy="16.5" r="1.45" fill="#18170f" />
                    <circle cx="20" cy="16.5" r="1.45" fill="#18170f" />
                    <circle cx="14" cy="10.8" r="1.45" fill="#18170f" />
                  </svg>
                </span>
                Random Avatar
              </button>
              <button type="button" onClick={resetProfile}>
                <span aria-hidden="true">⟳</span> Reset to Default
              </button>
            </div>
          </div>
        </div>

        <div className="profile-editor-panel profile-level-panel">
          <h2><span aria-hidden="true">★</span> Choose Your Level</h2>
          <p className="profile-level-description">Choose the title that represents your game.</p>
          <div className="profile-level-options" role="group" aria-label="Choose your level">
            {PROFILE_LEVELS.map((level, index) => (
              <button
                key={level.value}
                type="button"
                className={`profile-level-option ${profileLevel === level.value ? 'selected' : ''}`}
                onClick={() => setProfileLevel(level.value)}
                aria-pressed={profileLevel === level.value}
              >
                <span className={`profile-level-emblem level-${level.value}`} aria-hidden="true">
                  {level.icon}
                </span>
                <span className="profile-level-name">{level.label}</span>
                <span className="profile-level-rank" aria-hidden="true">
                  {'★'.repeat(index + 1)}
                </span>
              </button>
            ))}
          </div>
          <section className="profile-favorite-card" aria-labelledby="favorite-card-title">
            <h3 id="favorite-card-title">Your Favorite Card</h3>
            {favoriteCardLoading ? (
              <p className="profile-favorite-card-message" role="status">Finding your most-drawn card...</p>
            ) : favoriteCardError ? (
              <p className="profile-favorite-card-message" role="alert">{favoriteCardError}</p>
            ) : favoriteCard ? (
              <div className="profile-favorite-card-result">
                <Card card={favoriteCard.card} />
              </div>
            ) : (
              <p className="profile-favorite-card-message">Play some hands to discover your most-drawn card.</p>
            )}
          </section>
        </div>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="profile-editor-actions">
        <button
          type="button"
          className="profile-save-button"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? 'Saving...' : 'Apply Changes'}
        </button>
        <button type="button" className="profile-cancel-button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </section>
  );
}
