import { beforeEach, describe, expect, it, vi } from 'vitest';

const audio = vi.hoisted(() => ({ instances: [], Howl: vi.fn() }));

vi.unmock('./SoundManager.js');
vi.mock('howler', () => ({
  Howl: audio.Howl,
  Howler: { mute: vi.fn(), volume: vi.fn() }
}));

describe('SoundManager', () => {
  beforeEach(() => {
    audio.instances.length = 0;
    audio.Howl.mockReset();
    audio.Howl.mockImplementation(function (options) {
      const howl = {
        options,
        events: {},
        isPlaying: false,
        on: vi.fn((event, callback) => {
          howl.events[event] = callback;
          return howl;
        }),
        once: vi.fn(),
        play: vi.fn(() => {
          howl.isPlaying = true;
          return 1;
        }),
        playing: vi.fn(() => howl.isPlaying),
        fade: vi.fn(),
        stop: vi.fn(),
        volume: vi.fn()
      };
      audio.instances.push(howl);
      return howl;
    });
    document.body.replaceChildren();
    vi.resetModules();
  });

  it('starts the requested music immediately', async () => {
    const { setMusic } = await import('./SoundManager.js');

    setMusic('lobby');

    const music = audio.instances.find(instance => instance.options.html5);
    expect(music).toBeDefined();
    expect(music.play).toHaveBeenCalledOnce();
  });

  it('retries blocked music and enables button sounds on the first gesture', async () => {
    const { installUiSounds, setMusic } = await import('./SoundManager.js');
    installUiSounds();
    setMusic('lobby');

    const firstMusic = audio.instances.find(instance => instance.options.html5);
    firstMusic.isPlaying = false;
    firstMusic.events.playerror();

    const button = document.createElement('button');
    document.body.append(button);
    button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    button.click();

    const musicInstances = audio.instances.filter(instance => instance.options.html5);
    expect(musicInstances).toHaveLength(2);
    expect(musicInstances[1].play).toHaveBeenCalledOnce();
    expect(audio.instances.find(instance => instance.options.src?.[0] === '/audio/sfx/click.ogg').play)
      .toHaveBeenCalledOnce();
  });
});
