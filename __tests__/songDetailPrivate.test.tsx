/**
 * Regression test: opening a saved ("My Songs") song by URL must not break the
 * rules of hooks. The page starts with auth not ready and renders a loading
 * state, then renders the full detail UI once Drive data arrives — the hook
 * list has to match on both renders.
 */
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href }, children),
}));

const mockAuth: {
  ready: boolean;
  privateSongs: Array<Record<string, unknown>>;
} = { ready: false, privateSongs: [] };

jest.mock('@/components/GoogleAuthProvider', () => ({
  useGoogleAuth: () => ({
    user: mockAuth.ready ? { email: 'singer@example.com' } : null,
    privateSongs: mockAuth.privateSongs,
    removeSong: jest.fn(),
    ready: mockAuth.ready,
  }),
}));

jest.mock('@/components/MediaPlayer', () => ({
  __esModule: true,
  default: () => React.createElement('div', { 'data-testid': 'media-player' }),
}));

import SongDetail from '@/app/songs/[slug]/SongDetail';

const PRIVATE_SONG = {
  id: 'abc-123',
  title: 'My Custom Song',
  artist: 'Me',
  lyrics: 'First line\nSecond line',
  driveLink: 'https://drive.google.com/file/d/1GrpBue_ukxtR7mKjuGZljXL_X-I7Y4wu/view',
  createdAt: new Date().toISOString(),
};

const ERROR_SPY = jest.spyOn(console, 'error').mockImplementation(() => {});

describe('SongDetail for a saved private song', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    global.fetch = jest.fn(() => Promise.resolve({ ok: false } as Response));
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    mockAuth.ready = false;
    mockAuth.privateSongs = [];
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    ERROR_SPY.mockClear();
  });

  it('renders the loading state, then the song, with a stable hook order', () => {
    act(() => {
      root.render(React.createElement(SongDetail, { publicSong: null, slug: `my-${PRIVATE_SONG.id}` }));
    });

    expect(container.textContent).toContain('Loading');

    mockAuth.privateSongs = [PRIVATE_SONG];
    mockAuth.ready = true;

    expect(() => {
      act(() => {
        root.render(React.createElement(SongDetail, { publicSong: null, slug: `my-${PRIVATE_SONG.id}` }));
      });
    }).not.toThrow();

    expect(container.textContent).toContain('My Custom Song');
    expect(container.textContent).not.toContain('Song Not Found');
  });

  it('opens the Drive link that was saved with the song', () => {
    mockAuth.privateSongs = [PRIVATE_SONG];
    mockAuth.ready = true;

    act(() => {
      root.render(React.createElement(SongDetail, { publicSong: null, slug: `my-${PRIVATE_SONG.id}` }));
    });

    const link = container.querySelector('a[href="https://drive.google.com/file/d/1GrpBue_ukxtR7mKjuGZljXL_X-I7Y4wu/view"]');
    expect(link).not.toBeNull();
  });
});
