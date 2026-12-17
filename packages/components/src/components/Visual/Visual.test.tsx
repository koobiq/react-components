import { createRef } from 'react';

import type { KbqVisualName } from '@koobiq/visuals/types';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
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
      'assets/images/light/empty_192.webp 192w, assets/images/light/empty_192@2x.webp 384w'
    );

    expect(img).toHaveAttribute('sizes', '192px');
    expect(img).toHaveAttribute('alt', 'No groups');
    expect(img).toHaveAttribute('width', '192');
    expect(img).toHaveAttribute('height', '192');
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('decoding', 'async');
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

    expect(screen.getByRole('img')).toHaveAttribute(
      'srcset',
      'assets/images/dark/empty_192.webp 192w, assets/images/dark/empty_192@2x.webp 384w'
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
    expect(ref.current).toHaveAttribute('height', '256');

    expect(ref.current).toHaveAttribute(
      'srcset',
      'https://koobiq.io/assets/images/dark/404_256.webp 256w, https://koobiq.io/assets/images/dark/404_256@2x.webp 512w'
    );

    expect(ref.current).toHaveAttribute('sizes', '256px');
  });

  it('uses a pinned sizes hint', () => {
    render(
      <VisualProvider basePath="assets/images">
        <Visual alt="No groups" name="empty_192" sizes="80px" />
      </VisualProvider>
    );

    const img = screen.getByRole('img');

    expect(img).toHaveAttribute('sizes', '80px');

    expect(img).toHaveAttribute(
      'srcset',
      'assets/images/light/empty_192.webp 192w, assets/images/light/empty_192@2x.webp 384w'
    );
  });

  it('falls back to the catalog size when sizes is empty', () => {
    render(
      <VisualProvider basePath="assets/images">
        <Visual alt="No groups" name="empty_192" sizes="   " />
      </VisualProvider>
    );

    expect(screen.getByRole('img')).toHaveAttribute('sizes', '192px');
  });

  it('falls back to VisualProvider when the basePath prop is empty', () => {
    render(
      <VisualProvider basePath="assets/images">
        <Visual alt="No groups" basePath="   " name="empty_192" />
      </VisualProvider>
    );

    expect(screen.getByRole('img')).toHaveAttribute(
      'src',
      'assets/images/light/empty_192.webp'
    );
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

  it('hides the image when it fails to load', () => {
    render(
      <VisualProvider basePath="assets/images">
        <Visual alt="No groups" name="empty_192" />
      </VisualProvider>
    );

    fireEvent.error(screen.getByRole('img'));

    expect(screen.queryByRole('img')).toBeNull();
  });

  it('shows fallback when the name is not in the catalog', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(
      <VisualProvider basePath="assets/images">
        <Visual
          alt="Empty"
          fallback={<span>missing</span>}
          name={'empty_128' as KbqVisualName}
        />
      </VisualProvider>
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('missing')).toBeInTheDocument();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('shows fallback when the base path is missing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(
      <Visual
        alt="No groups"
        fallback={<span>missing</span>}
        name="empty_192"
      />
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('missing')).toBeInTheDocument();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('shows fallback when the image fails to load', () => {
    render(
      <VisualProvider basePath="assets/images">
        <Visual
          alt="No groups"
          fallback={<span>missing</span>}
          name="empty_192"
        />
      </VisualProvider>
    );

    expect(screen.queryByText('missing')).toBeNull();

    fireEvent.error(screen.getByRole('img'));

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('missing')).toBeInTheDocument();
  });
});
