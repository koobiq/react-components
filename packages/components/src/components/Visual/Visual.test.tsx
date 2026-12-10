import { createRef } from 'react';

import type { KbqVisualName } from '@koobiq/visuals/types';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Visual, VisualProvider } from './index';

describe('Visual', () => {
  afterEach(async () => {
    cleanup();
    document.body.classList.remove('kbq-dark', 'kbq-light');

    await act(async () => {
      await Promise.resolve();
    });
  });

  it('points the image at the light file of the current color scheme', () => {
    render(
      <VisualProvider basePath="assets/images">
        <Visual alt="No groups" name="empty_192" />
      </VisualProvider>
    );

    const img = screen.getByRole('img');

    expect(img).toHaveAttribute('src', 'assets/images/light/empty_192.webp');

    expect(img).toHaveAttribute(
      'srcset',
      'assets/images/light/empty_192.webp 1x, assets/images/light/empty_192@2x.webp 2x'
    );

    expect(img).toHaveAttribute('alt', 'No groups');
    expect(img).toHaveAttribute('width', '192');
  });

  it('follows the kbq-dark class on body', async () => {
    await act(async () => {
      document.body.classList.add('kbq-dark');
      await Promise.resolve();
    });

    render(
      <VisualProvider basePath="assets/images">
        <Visual alt="No groups" name="empty_192" />
      </VisualProvider>
    );

    expect(screen.getByRole('img')).toHaveAttribute(
      'src',
      'assets/images/dark/empty_192.webp'
    );
  });

  it('uses a pinned color scheme and base path', () => {
    const ref = createRef<HTMLImageElement>();

    render(
      <Visual
        ref={ref}
        alt="Missing"
        basePath="https://koobiq.io/assets/images"
        colorScheme="dark"
        name="404_256"
      />
    );

    expect(ref.current).toHaveAttribute(
      'src',
      'https://koobiq.io/assets/images/dark/404_256.webp'
    );

    expect(ref.current).toHaveAttribute('width', '256');
  });

  it('renders nothing and warns when the name is not in the catalog', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(
      <VisualProvider basePath="assets/images">
        <Visual alt="Empty" name={'empty_128' as KbqVisualName} />
      </VisualProvider>
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('renders nothing and warns when the base path is missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(<Visual alt="No groups" name="empty_192" />);

    expect(screen.queryByRole('img')).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
