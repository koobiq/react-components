import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Form } from '../../Form';
import addonStyles from '../FormFieldAddon/FormFieldAddon.module.css';

import s from './FormFieldControlGroup.module.css';
import { FormFieldControlGroup } from './index';

describe('FormFieldControlGroup', () => {
  const getRoot = () => screen.getByTestId('root');
  const getInput = () => screen.getByTestId('input');

  it('should pass focusProps to the children render function', async () => {
    render(
      <FormFieldControlGroup data-testid="root">
        {({ focusProps }) => (
          <div data-testid="input-wrapper">
            <input data-testid="input" {...focusProps} />
          </div>
        )}
      </FormFieldControlGroup>
    );

    expect(screen.getByTestId('input-wrapper')).toContainElement(getInput());

    await userEvent.click(getInput());

    await waitFor(() => {
      expect(getRoot()).toHaveClass(s.focused);
    });
  });

  it('should expose the form-field-control-group slot', () => {
    render(<FormFieldControlGroup data-testid="root" />);

    expect(getRoot()).toHaveAttribute('data-slot', 'form-field-control-group');
  });

  it('should mark the group and its addons as read-only', () => {
    render(
      <FormFieldControlGroup
        data-testid="root"
        isReadOnly
        startAddon={<span>start</span>}
        endAddon={<span>end</span>}
      >
        <input data-testid="input" />
      </FormFieldControlGroup>
    );

    expect(getRoot()).toHaveAttribute('data-readonly', 'true');

    ['start', 'end'].forEach((placement) => {
      const addon = screen.getByTestId(`field-addon-${placement}`);

      expect(addon).toHaveAttribute('data-readonly', 'true');
      expect(addon).not.toHaveClass(addonStyles.disabled);
    });
  });

  it('should not mark addons as read-only by default', () => {
    render(
      <FormFieldControlGroup data-testid="root" endAddon={<span>end</span>}>
        <input data-testid="input" />
      </FormFieldControlGroup>
    );

    expect(getRoot()).not.toHaveAttribute('data-readonly');

    expect(screen.getByTestId('field-addon-end')).not.toHaveAttribute(
      'data-readonly'
    );
  });

  it('should mark the group when the placeholder is hidden in disabled and read-only states', () => {
    const { rerender } = render(
      <FormFieldControlGroup data-testid="root" isDisabled />
    );

    expect(getRoot()).toHaveAttribute('data-placeholder-hidden', 'true');

    rerender(<FormFieldControlGroup data-testid="root" isReadOnly />);
    expect(getRoot()).toHaveAttribute('data-placeholder-hidden', 'true');

    rerender(<FormFieldControlGroup data-testid="root" />);
    expect(getRoot()).not.toHaveAttribute('data-placeholder-hidden');
  });

  it('should keep the placeholder when showPlaceholder is set', () => {
    render(
      <FormFieldControlGroup data-testid="root" isDisabled showPlaceholder />
    );

    expect(getRoot()).not.toHaveAttribute('data-placeholder-hidden');
  });

  it('should follow the Form showPlaceholder value and let the prop override it', () => {
    const { rerender } = render(
      <Form isDisabled showPlaceholder>
        <FormFieldControlGroup data-testid="root" />
      </Form>
    );

    expect(getRoot()).not.toHaveAttribute('data-placeholder-hidden');

    rerender(
      <Form isDisabled showPlaceholder>
        <FormFieldControlGroup data-testid="root" showPlaceholder={false} />
      </Form>
    );

    expect(getRoot()).toHaveAttribute('data-placeholder-hidden', 'true');

    rerender(
      <Form isDisabled>
        <FormFieldControlGroup data-testid="root" showPlaceholder />
      </Form>
    );

    expect(getRoot()).not.toHaveAttribute('data-placeholder-hidden');
  });

  it('should let an explicit disabled or read-only false override the Form state', () => {
    const { rerender } = render(
      <Form isDisabled>
        <FormFieldControlGroup data-testid="root" isDisabled={false} />
      </Form>
    );

    expect(getRoot()).not.toHaveAttribute('data-placeholder-hidden');

    rerender(
      <Form isReadOnly>
        <FormFieldControlGroup data-testid="root" isReadOnly={false} />
      </Form>
    );

    expect(getRoot()).not.toHaveAttribute('data-placeholder-hidden');
  });

  it('should hide the placeholder from the native control state without styling the group', () => {
    const { rerender } = render(
      <FormFieldControlGroup data-testid="root" isNativeDisabled />
    );

    expect(getRoot()).toHaveAttribute('data-placeholder-hidden', 'true');
    expect(getRoot()).not.toHaveClass(s.disabled);
    expect(getRoot()).not.toHaveAttribute('data-readonly');

    rerender(<FormFieldControlGroup data-testid="root" isNativeReadOnly />);

    expect(getRoot()).toHaveAttribute('data-placeholder-hidden', 'true');
    expect(getRoot()).not.toHaveClass(s.disabled);
    expect(getRoot()).not.toHaveAttribute('data-readonly');

    rerender(
      <FormFieldControlGroup
        data-testid="root"
        isNativeReadOnly
        showPlaceholder
      />
    );

    expect(getRoot()).not.toHaveAttribute('data-placeholder-hidden');
  });

  it('should let explicit native disabled or read-only false override the group state', () => {
    const { rerender } = render(
      <FormFieldControlGroup
        data-testid="root"
        isDisabled
        isNativeDisabled={false}
      />
    );

    expect(getRoot()).not.toHaveAttribute('data-placeholder-hidden');

    rerender(
      <FormFieldControlGroup
        data-testid="root"
        isReadOnly
        isNativeReadOnly={false}
      />
    );

    expect(getRoot()).not.toHaveAttribute('data-placeholder-hidden');
  });
});
