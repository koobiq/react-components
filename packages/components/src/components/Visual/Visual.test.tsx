import { createRef } from 'react';

import type { VisualSize } from '@koobiq/visuals/types';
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

  it('points the image at the light file by default', () => {
    render(<Visual alt="No groups" name="empty" />);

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

    render(<Visual alt="No groups" name="empty" />);

    expect(screen.getByRole('img')).toHaveAttribute(
      'src',
      'assets/images/dark/empty_192.webp'
    );
  });

  it('uses a pinned color scheme, size and base path', () => {
    const ref = createRef<HTMLImageElement>();

    render(
      <VisualProvider basePath="https://koobiq.io/assets/images">
        <Visual
          ref={ref}
          alt="Missing"
          colorScheme="dark"
          name="404"
          size={256}
        />
      </VisualProvider>
    );

    expect(ref.current).toHaveAttribute(
      'src',
      'https://koobiq.io/assets/images/dark/404_256.webp'
    );
  });

  it('renders nothing and warns when the pair is not in the catalog', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(<Visual alt="Empty" name="empty" size={128 as VisualSize} />);

    expect(screen.queryByRole('img')).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
