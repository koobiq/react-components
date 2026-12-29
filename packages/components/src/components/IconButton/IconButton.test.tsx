import { createRef } from 'react';

import { screen, render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { IconButton } from './index.js';

describe('IconButton', () => {
  const baseProps = { 'data-testid': 'icon-button', 'aria-label': 'icon' };

  const getIconButton = () =>
    screen.getByTestId<HTMLButtonElement>('icon-button');

  it('should accept the ref', () => {
    const ref = createRef<HTMLButtonElement>();
    const { container } = render(<IconButton {...baseProps} ref={ref} />);
    const button = container.querySelector('button');
    expect(ref.current).toBe(button);
  });

  it('should render the children', () => {
    render(<IconButton {...baseProps}>Icon</IconButton>);
    expect(screen.getByText('Icon')).toBeInTheDocument();
  });

  it('should forward aria-expanded to the host element', () => {
    render(<IconButton {...baseProps} aria-expanded="true" />);

    expect(getIconButton()).toHaveAttribute('aria-expanded', 'true');
  });

  it('should be disabled when in a disabled state', () => {
    render(<IconButton {...baseProps} isDisabled />);

    expect(getIconButton()).toBeDisabled();
  });
});
