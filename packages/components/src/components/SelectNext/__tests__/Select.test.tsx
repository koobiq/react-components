import { createRef, useState } from 'react';

import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Form } from '../../Form';
import { Highlight } from '../../Highlight';
import { Modal } from '../../Modal';
import { Provider } from '../../Provider';
import type { SelectNextProps as SelectProps } from '../index';
import { SelectNext as Select } from '../index';

describe('Select', () => {
  const baseProps: SelectProps<object> = {
    'data-testid': 'root',
    label: 'label',
    selectionMode: 'single',
    children: null,
    slotProps: {
      popover: {
        'data-testid': 'popover',
      },
      control: {
        'data-testid': 'control',
      },
      group: {
        'data-testid': 'group',
      },
      clearButton: {
        'aria-label': 'clear-button',
      },
    },
  };

  const getRoot = () => screen.getByTestId('root');
  const getControl = () => screen.getByTestId('control');
  const getPopover = () => screen.getByTestId('popover');
  const queryPopover = () => screen.queryByTestId('popover');
  const getClearButton = () => screen.queryByLabelText('clear-button');
  const getGroup = () => screen.getByTestId('group');
  const getOptions = () => screen.getAllByRole('option');

  const getSearchInput = () =>
    screen.getByRole('searchbox', { name: 'Search' }) as HTMLInputElement;

  const querySearchInput = () => screen.queryByRole('searchbox');

  it('should accept a ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Select {...baseProps} ref={ref} />);
    expect(ref.current).toBe(getControl());
  });

  it('should merge a custom class name with the default ones', () => {
    render(<Select {...baseProps} className="foo" />);
    expect(getRoot()).toHaveClass('foo');
  });

  it('should display a label', () => {
    render(<Select {...baseProps} />);
    expect(screen.getAllByText('label')[0]).toBeInTheDocument();
  });

  it('should display a placeholder', () => {
    render(<Select {...baseProps} placeholder="baz" />);
    expect(screen.getAllByText('baz')[1]).toBeInTheDocument();
  });

  it('should be disabled when isDisabled is true', async () => {
    const onOpenChange = vi.fn((val) => val);

    render(<Select {...baseProps} onOpenChange={onOpenChange} isDisabled />);

    await userEvent.tab();
    await userEvent.click(getGroup());

    expect(getControl()).not.toHaveFocus();
    expect(onOpenChange).toBeCalledTimes(0);
  });

  it('should be required when isRequired is true', () => {
    render(<Select {...baseProps} isRequired />);
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('should display a caption', () => {
    render(<Select {...baseProps} caption="helper" />);
    expect(getRoot()).toHaveTextContent('helper');
  });

  it('should display an errorMessage', () => {
    render(<Select {...baseProps} errorMessage="fail" isInvalid />);
    expect(getRoot()).toHaveTextContent('fail');
  });

  it('should display dropdown footer and apply slot props', () => {
    render(
      <Select
        {...baseProps}
        defaultOpen
        dropdownFooter="Footer"
        slotProps={{
          ...baseProps.slotProps,
          dropdownFooter: { className: 'custom-footer' },
        }}
      />
    );

    expect(screen.getByText('Footer')).toHaveClass('custom-footer');
  });

  describe('noItemsText', () => {
    it('should display noItemsText for static items', () => {
      render(<Select {...baseProps} defaultOpen noItemsText="empty"></Select>);
      expect(getPopover()).toHaveTextContent('empty');
    });

    it('should display noItemsText for dynamic items', () => {
      render(
        <Select {...baseProps} defaultOpen items={[]} noItemsText="empty" />
      );

      expect(getPopover()).toHaveTextContent('empty');
    });
  });

  describe('loading', () => {
    it('should display the loading text when isLoading={true}', async () => {
      render(
        <Select {...baseProps} defaultOpen isLoading>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      expect(screen.getByText('Loading…')).toBeInTheDocument();
    });

    it('should NOT display noItemsText when isLoading={true}', () => {
      render(
        <Select
          {...baseProps}
          noItemsText="empty"
          items={[]}
          defaultOpen
          isLoading
        />
      );

      expect(getPopover()).not.toHaveTextContent('empty');
    });

    it('should display the custom loading text when isLoading={true}', async () => {
      render(<Select {...baseProps} loadingText="foo" defaultOpen isLoading />);
      expect(screen.getByText('foo')).toBeInTheDocument();
    });
  });

  describe('items', () => {
    it('should NOT fail when options change with a selected item', () => {
      expect(() =>
        render(
          <Select {...baseProps} defaultValue="second">
            <Select.Item id="first">second</Select.Item>
          </Select>
        )
      ).not.toThrow();
    });
  });

  describe('value', () => {
    it('should set the defaultSelectedKey correctly', () => {
      render(
        <Select {...baseProps} defaultValue="1">
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      expect(getControl()).toHaveTextContent('1');
    });

    it('should call the onChange when selecting an item', async () => {
      const onChange = vi.fn((val) => val);

      render(
        <Select {...baseProps} onChange={onChange} defaultOpen>
          <Select.Item id="1" data-testid="option-1">
            1
          </Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      await userEvent.click(screen.getByTestId('option-1'));

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.results[0]?.value).toBe('1');
      expect(getControl()).toHaveTextContent('1');
    });
  });

  describe('addons', () => {
    const getStartAddon = () => screen.getByTestId('field-addon-start');
    const getEndAddon = () => screen.getByTestId('field-addon-end');

    it('should render a startAddon', () => {
      render(<Select {...baseProps} startAddon="addon" />);
      expect(getRoot()).toHaveTextContent('addon');
    });

    it('should render an endAddon', () => {
      render(<Select {...baseProps} endAddon="addon" />);
      expect(getRoot()).toHaveTextContent('addon');
    });

    it('should render addons in an error state', () => {
      render(
        <Select
          {...baseProps}
          startAddon="start-addon"
          endAddon="end-addon"
          isInvalid
        />
      );

      expect(getStartAddon()).toHaveAttribute('data-invalid', 'true');
      expect(getEndAddon()).toHaveAttribute('data-invalid', 'true');
    });

    it('should render addons in a disabled state', () => {
      render(
        <Select
          {...baseProps}
          startAddon="start-addon"
          endAddon="end-addon"
          isDisabled
        />
      );

      expect(getStartAddon()).toHaveAttribute('data-disabled', 'true');
      expect(getEndAddon()).toHaveAttribute('data-disabled', 'true');
    });
  });

  describe('check data-attributes', () => {
    it('check the fullWidth prop', () => {
      render(<Select {...baseProps} fullWidth />);
      expect(getRoot()).toHaveAttribute('data-fullwidth', 'true');
    });

    it('check the isDisabled prop', () => {
      render(<Select {...baseProps} isDisabled />);
      expect(getRoot()).toHaveAttribute('data-disabled', 'true');
    });

    it('check the isReadOnly prop', () => {
      render(<Select {...baseProps} isReadOnly />);
      expect(getRoot()).toHaveAttribute('data-readonly', 'true');
    });

    it('check the isRequired prop', () => {
      render(<Select {...baseProps} isRequired />);
      expect(getRoot()).toHaveAttribute('data-required', 'true');
    });

    it('check the isInvalid prop', () => {
      render(<Select {...baseProps} isInvalid />);
      expect(getRoot()).toHaveAttribute('data-invalid', 'true');
    });
  });

  describe('read only', () => {
    it('should mark the chevron as read-only', () => {
      const { rerender } = render(<Select {...baseProps} isReadOnly />);

      const getChevron = () =>
        screen.getByTestId('field-addon-end').lastElementChild;

      expect(getChevron()).toHaveAttribute('data-readonly', 'true');

      rerender(<Select {...baseProps} />);
      expect(getChevron()).not.toHaveAttribute('data-readonly');
    });

    it('should remain focusable but not open the dropdown', async () => {
      const onOpenChange = vi.fn();

      render(
        <Select {...baseProps} isReadOnly onOpenChange={onOpenChange}>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      await userEvent.tab();
      await userEvent.click(getControl());

      expect(getRoot()).toHaveAttribute('data-readonly', 'true');
      expect(getControl()).toHaveFocus();
      expect(queryPopover()).not.toBeInTheDocument();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('should not open the dropdown via keyboard', async () => {
      const onOpenChange = vi.fn();

      render(
        <Select {...baseProps} isReadOnly onOpenChange={onOpenChange}>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      await userEvent.tab();

      await userEvent.keyboard('{Enter}');
      await userEvent.keyboard(' ');
      await userEvent.keyboard('{ArrowDown}');

      expect(queryPopover()).not.toBeInTheDocument();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('should not change the selection with closed keyboard selection shortcuts', async () => {
      const onChange = vi.fn();

      render(
        <Select {...baseProps} defaultValue="2" isReadOnly onChange={onChange}>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      await userEvent.tab();

      await userEvent.keyboard('{ArrowLeft}1');

      expect(onChange).not.toHaveBeenCalled();
      expect(getControl()).toHaveTextContent('2');
    });

    it('should not change the selection when an option is clicked', async () => {
      const onChange = vi.fn();

      render(
        <Select
          {...baseProps}
          defaultOpen
          defaultValue="1"
          isReadOnly
          onChange={onChange}
        >
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      await userEvent.click(screen.getByRole('option', { name: '2' }));

      expect(onChange).not.toHaveBeenCalled();
      expect(getControl()).toHaveTextContent('1');
    });

    it('should render a disabled clear button', async () => {
      const onChange = vi.fn();
      const onClear = vi.fn();

      render(
        <Select
          {...baseProps}
          value="1"
          onChange={onChange}
          onClear={onClear}
          isClearable
          isReadOnly
        >
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      const clearButton = getClearButton();

      expect(clearButton).toBeInTheDocument();
      expect(clearButton).not.toHaveAttribute('aria-hidden', 'true');
      expect(clearButton).toBeDisabled();

      if (clearButton) await userEvent.click(clearButton);

      expect(onChange).not.toHaveBeenCalled();
      expect(onClear).not.toHaveBeenCalled();
      expect(getControl()).toHaveTextContent('1');
    });

    it('should update when the controlled value changes externally', () => {
      const { rerender } = render(
        <Select {...baseProps} value="1" isReadOnly>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      rerender(
        <Select {...baseProps} value="2" isReadOnly>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      expect(getControl()).toHaveTextContent('2');
    });

    it('should pass isReadOnly to renderValue', () => {
      render(
        <Select
          {...baseProps}
          defaultValue="1"
          isReadOnly
          renderValue={(_, states) => (
            <span data-testid="read-only-state">
              {String(states.isReadOnly)}
            </span>
          )}
        >
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      expect(screen.getByTestId('read-only-state')).toHaveTextContent('true');
    });

    it('should inherit isReadOnly from Form', async () => {
      const onChange = vi.fn();

      render(
        <Form isReadOnly>
          <Select
            {...baseProps}
            defaultOpen
            defaultValue="1"
            onChange={onChange}
          >
            <Select.Item id="1">1</Select.Item>
            <Select.Item id="2">2</Select.Item>
            <Select.Item id="3">3</Select.Item>
          </Select>
        </Form>
      );

      await userEvent.click(screen.getByRole('option', { name: '2' }));

      expect(getRoot()).toHaveAttribute('data-readonly', 'true');
      expect(onChange).not.toHaveBeenCalled();
      expect(getControl()).toHaveTextContent('1');
    });

    it('should override Form isReadOnly with false', async () => {
      const onChange = vi.fn();

      render(
        <Form isReadOnly>
          <Select
            {...baseProps}
            defaultOpen
            defaultValue="1"
            isReadOnly={false}
            onChange={onChange}
          >
            <Select.Item id="1">1</Select.Item>
            <Select.Item id="2">2</Select.Item>
            <Select.Item id="3">3</Select.Item>
          </Select>
        </Form>
      );

      await userEvent.click(screen.getByRole('option', { name: '2' }));

      expect(getRoot()).not.toHaveAttribute('data-readonly', 'true');
      expect(onChange).toHaveBeenCalledWith('2');
      expect(getControl()).toHaveTextContent('2');
    });
  });

  describe('clear button', () => {
    it('should render clear button only when a value is selected', () => {
      const { rerender } = render(
        <Select {...baseProps} value={null} isClearable>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      expect(getClearButton()).toHaveAttribute('aria-hidden', 'true');

      rerender(
        <Select {...baseProps} value="1" isClearable>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      expect(getClearButton()).not.toHaveAttribute('aria-hidden', 'true');
    });

    it('should not throw on render in modal', () => {
      expect(() => {
        render(
          <Modal defaultOpen>
            <Modal.Body>
              <Select {...baseProps} isClearable>
                <Select.Item key="1">1</Select.Item>
                <Select.Item key="2">2</Select.Item>
                <Select.Item key="3">3</Select.Item>
              </Select>
            </Modal.Body>
          </Modal>
        );
      }).not.toThrow();
    });

    it('should call onChange with empty value when cleared', async () => {
      const onChange = vi.fn((val) => val);

      render(
        <Select {...baseProps} value="1" onChange={onChange} isClearable>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      const clearButton = getClearButton();
      if (clearButton) await userEvent.click(clearButton);

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls?.[0]?.[0]).toEqual(null);
    });

    it('should call onClear when clear button is clicked', async () => {
      const onClear = vi.fn();

      render(
        <Select {...baseProps} value="1" onClear={onClear} isClearable>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      const clearButton = getClearButton();
      if (clearButton) await userEvent.click(clearButton);

      expect(onClear).toHaveBeenCalledTimes(1);
    });

    it('should hide the clear button when the selected item is disabled', () => {
      render(
        <Select {...baseProps} value="1" disabledKeys={['1']} isClearable>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
        </Select>
      );

      expect(getClearButton()).toHaveAttribute('aria-hidden', 'true');
    });

    it('should clear a disabled item when clearPredicate accepts it', async () => {
      const onChange = vi.fn();

      render(
        <Select
          {...baseProps}
          value="1"
          onChange={onChange}
          disabledKeys={['1']}
          clearPredicate={() => true}
          isClearable
        >
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
        </Select>
      );

      const clearButton = getClearButton();
      if (clearButton) await userEvent.click(clearButton);

      expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
    });

    it('should render a disabled clear button when Select is disabled', async () => {
      const onClear = vi.fn();

      render(
        <Select
          {...baseProps}
          value="1"
          onClear={onClear}
          isDisabled
          isClearable
        >
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      const clearButton = getClearButton();

      expect(clearButton).toBeInTheDocument();
      expect(clearButton).not.toHaveAttribute('aria-hidden', 'true');
      expect(clearButton).toBeDisabled();

      if (clearButton) await userEvent.click(clearButton);

      expect(onClear).not.toHaveBeenCalled();
    });
  });

  describe('keyboard navigation', () => {
    it('should move focus through options with ArrowDown/ArrowUp', async () => {
      render(
        <Select {...baseProps} defaultOpen>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      const [opt1, opt2, opt3] = getOptions();

      await userEvent.keyboard('{ArrowDown}');
      expect(opt1).toBe(document.activeElement);

      await userEvent.keyboard('{ArrowDown}');
      expect(opt2).toBe(document.activeElement);

      await userEvent.keyboard('{ArrowDown}');
      expect(opt3).toBe(document.activeElement);

      await userEvent.keyboard('{ArrowUp}');
      expect(opt2).toBe(document.activeElement);
    });

    it('should support Home/End keys', async () => {
      render(
        <Select {...baseProps} defaultOpen>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      const [opt1, , opt3] = getOptions();

      await userEvent.keyboard('{End}');
      expect(opt3).toBe(document.activeElement);

      await userEvent.keyboard('{Home}');
      expect(opt1).toBe(document.activeElement);
    });

    it('should select focused option with Enter', async () => {
      const onChange = vi.fn((val) => val);

      render(
        <Select {...baseProps} defaultOpen onChange={onChange}>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.results[0]?.value).toBe('2');
      expect(getControl()).toHaveTextContent('2');
    });

    it('should close on Escape without changing selection', async () => {
      const onChange = vi.fn((val) => val);

      render(
        <Select {...baseProps} value="1" onChange={onChange} defaultOpen>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      await userEvent.keyboard('{ArrowDown}{ArrowDown}{Escape}');

      expect(onChange).toHaveBeenCalledTimes(0);
      expect(getControl()).toHaveTextContent('1');
    });

    it('should set aria-selected after selection', async () => {
      render(
        <Select {...baseProps} defaultOpen>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');

      expect(screen.getByRole('option', { name: '3' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
    });

    it('should update aria-activedescendant on search input while navigating', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      const input = getSearchInput();
      await userEvent.click(input);

      const [opt1, opt2] = getOptions();

      await userEvent.keyboard('{ArrowDown}');
      expect(document.activeElement).toBe(input);

      expect(opt1).toHaveAttribute(
        'id',
        input.getAttribute('aria-activedescendant')
      );

      await userEvent.keyboard('{ArrowDown}');
      expect(document.activeElement).toBe(input);

      expect(opt2).toHaveAttribute(
        'id',
        input.getAttribute('aria-activedescendant')
      );
    });

    it('should select active option with Enter while focus stays on search input', async () => {
      const onChange = vi.fn((val) => val);

      render(
        <Select {...baseProps} defaultOpen isSearchable onChange={onChange}>
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      const input = getSearchInput();
      await userEvent.click(input);

      await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');

      expect(document.activeElement).toBe(input);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.results[0]?.value).toBe('2');
      expect(getControl()).toHaveTextContent('2');
    });
  });

  describe('search', () => {
    it('should filter options when typing in search input (uncontrolled)', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable>
          <Select.Item id="apple">Apple</Select.Item>
          <Select.Item id="banana">Banana</Select.Item>
          <Select.Item id="apricot">Apricot</Select.Item>
        </Select>
      );

      const input = getSearchInput();
      await userEvent.type(input, 'ap');

      const options = getOptions();
      expect(options).toHaveLength(2);
      expect(options[0]).toHaveTextContent('Apple');
      expect(options[1]).toHaveTextContent('Apricot');
    });

    it('should call onInputChange when typing in search input', async () => {
      const onInputChange = vi.fn((v) => v);

      render(
        <Select
          {...baseProps}
          defaultOpen
          isSearchable
          onInputChange={onInputChange}
        >
          <Select.Item id="1">One</Select.Item>
          <Select.Item id="2">Two</Select.Item>
          <Select.Item id="3">Three</Select.Item>
        </Select>
      );

      const input = getSearchInput();
      await userEvent.type(input, 't');

      expect(onInputChange).toHaveBeenCalled();
      expect(onInputChange.mock.calls.at(-1)?.[0]).toBe('t');
    });

    it('should support list slotProps for search, divider and footer', async () => {
      render(
        <Select
          {...baseProps}
          defaultOpen
          isSearchable
          slotProps={{
            ...baseProps.slotProps,
            list: {
              dropdownFooter: 'List footer',
              slotProps: {
                divider: { className: 'list-divider' },
                dropdownFooter: { className: 'list-footer' },
                'search-input': {
                  'aria-label': 'List search',
                  placeholder: 'Find',
                },
              },
            },
          }}
        >
          <Select.Item id="1">One</Select.Item>
          <Select.Item id="2">Two</Select.Item>
        </Select>
      );

      expect(
        screen.getByRole('searchbox', { name: 'List search' })
      ).toHaveAttribute('placeholder', 'Find');

      expect(document.querySelector('.list-divider')).toBeInTheDocument();
      expect(screen.getByText('List footer')).toHaveClass('list-footer');
    });

    it('should show noItemsText when search matches nothing', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable noItemsText="empty">
          <Select.Item id="1">One</Select.Item>
          <Select.Item id="2">Two</Select.Item>
          <Select.Item id="3">Three</Select.Item>
        </Select>
      );

      const input = getSearchInput();
      await userEvent.type(input, 'zzzz');

      expect(getPopover()).toHaveTextContent('empty');
    });

    it('should reset filtering when search input is cleared', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable>
          <Select.Item id="apple">Apple</Select.Item>
          <Select.Item id="banana">Banana</Select.Item>
          <Select.Item id="apricot">Apricot</Select.Item>
        </Select>
      );

      const input = getSearchInput();

      await userEvent.type(input, 'ap');
      expect(getOptions()).toHaveLength(2);

      await userEvent.clear(input);
      expect(getOptions()).toHaveLength(3);
    });

    it('should reset search query and call onInputChange after dropdown closes', async () => {
      const onInputChange = vi.fn((v) => v);

      render(
        <Select
          {...baseProps}
          defaultOpen
          isSearchable
          onInputChange={onInputChange}
        >
          <Select.Item id="apple">Apple</Select.Item>
          <Select.Item id="banana">Banana</Select.Item>
          <Select.Item id="apricot">Apricot</Select.Item>
        </Select>
      );

      await userEvent.type(getSearchInput(), 'ap');

      expect(getOptions()).toHaveLength(2);

      await userEvent.click(screen.getByRole('option', { name: 'Apple' }));

      await waitFor(() => {
        expect(onInputChange).toHaveBeenLastCalledWith('');
      });

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('');
      expect(getOptions()).toHaveLength(3);
    });

    it('should preserve defaultInputValue before the first open', async () => {
      const onInputChange = vi.fn();

      render(
        <Select
          {...baseProps}
          isSearchable
          defaultInputValue="ap"
          onInputChange={onInputChange}
        >
          <Select.Item id="apple">Apple</Select.Item>
          <Select.Item id="banana">Banana</Select.Item>
          <Select.Item id="apricot">Apricot</Select.Item>
        </Select>
      );

      expect(onInputChange).not.toHaveBeenCalled();

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('ap');
      expect(getOptions()).toHaveLength(2);
    });

    it('should use defaultFilter when provided', async () => {
      render(
        <Select
          {...baseProps}
          defaultOpen
          isSearchable
          defaultFilter={(textValue, inputValue) =>
            textValue.startsWith(inputValue)
          }
        >
          <Select.Item id="a1">alpha</Select.Item>
          <Select.Item id="b1">beta</Select.Item>
          <Select.Item id="a2">alphabet</Select.Item>
        </Select>
      );

      const input = getSearchInput();
      await userEvent.type(input, 'alp');

      const options = getOptions();
      expect(options).toHaveLength(2);
      expect(options[0]).toHaveTextContent('alpha');
      expect(options[1]).toHaveTextContent('alphabet');
    });

    it('should work with controlled inputValue', async () => {
      const onInputChange = vi.fn();

      const { rerender } = render(
        <Select
          {...baseProps}
          defaultOpen
          isSearchable
          inputValue=""
          onInputChange={onInputChange}
        >
          <Select.Item id="apple">Apple</Select.Item>
          <Select.Item id="banana">Banana</Select.Item>
          <Select.Item id="apricot">Apricot</Select.Item>
        </Select>
      );

      rerender(
        <Select
          {...baseProps}
          defaultOpen
          isSearchable
          inputValue="ap"
          onInputChange={onInputChange}
        >
          <Select.Item id="apple">Apple</Select.Item>
          <Select.Item id="banana">Banana</Select.Item>
          <Select.Item id="apricot">Apricot</Select.Item>
        </Select>
      );

      const options = getOptions();
      expect(options).toHaveLength(2);
      expect(options[0]).toHaveTextContent('Apple');
      expect(options[1]).toHaveTextContent('Apricot');
    });

    it('should reset controlled inputValue and call onInputChange after dropdown closes', async () => {
      const onInputChange = vi.fn();

      function ControlledSelect() {
        const [inputValue, setInputValue] = useState('ap');

        return (
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            inputValue={inputValue}
            onInputChange={(next) => {
              onInputChange(next);
              setInputValue(next);
            }}
          >
            <Select.Item id="apple">Apple</Select.Item>
            <Select.Item id="banana">Banana</Select.Item>
            <Select.Item id="apricot">Apricot</Select.Item>
          </Select>
        );
      }

      render(<ControlledSelect />);

      expect(getSearchInput()).toHaveValue('ap');
      expect(getOptions()).toHaveLength(2);

      await userEvent.click(screen.getByRole('option', { name: 'Apple' }));

      await waitFor(() => {
        expect(onInputChange).toHaveBeenCalledExactlyOnceWith('');
      });

      await waitFor(() => expect(queryPopover()).not.toBeInTheDocument());

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('');
      expect(getOptions()).toHaveLength(3);
    });

    it('should preserve controlled inputValue before the first open', async () => {
      const onInputChange = vi.fn();

      render(
        <Select
          {...baseProps}
          isSearchable
          inputValue="ap"
          onInputChange={onInputChange}
        >
          <Select.Item id="apple">Apple</Select.Item>
          <Select.Item id="banana">Banana</Select.Item>
          <Select.Item id="apricot">Apricot</Select.Item>
        </Select>
      );

      expect(onInputChange).not.toHaveBeenCalled();

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('ap');
      expect(getOptions()).toHaveLength(2);
    });

    it('should not call onInputChange on close when isSearchable is false', async () => {
      const onInputChange = vi.fn();

      render(
        <Select
          {...baseProps}
          defaultOpen
          isSearchable={false}
          inputValue="ap"
          onInputChange={onInputChange}
        >
          <Select.Item id="apple">Apple</Select.Item>
          <Select.Item id="banana">Banana</Select.Item>
        </Select>
      );

      await userEvent.click(screen.getByRole('option', { name: 'Apple' }));

      expect(onInputChange).not.toHaveBeenCalled();
    });

    it('should not overwrite a controlled inputValue set in onOpenChange(false)', async () => {
      const onInputChange = vi.fn();

      function ControlledNextQuery() {
        const [inputValue, setInputValue] = useState('');

        return (
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            inputValue={inputValue}
            onInputChange={(next) => {
              onInputChange(next);
              setInputValue(next);
            }}
            onOpenChange={(isOpen) => {
              if (!isOpen) setInputValue('ap');
            }}
          >
            <Select.Item id="apple">Apple</Select.Item>
            <Select.Item id="banana">Banana</Select.Item>
            <Select.Item id="apricot">Apricot</Select.Item>
          </Select>
        );
      }

      render(<ControlledNextQuery />);

      await userEvent.click(screen.getByRole('option', { name: 'Apple' }));

      await waitFor(() => expect(queryPopover()).not.toBeInTheDocument());

      expect(onInputChange).not.toHaveBeenCalledWith('');

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('ap');
      expect(getOptions()).toHaveLength(2);
    });

    it('should not call onInputChange on close when minOptionsThreshold hides search', async () => {
      const onInputChange = vi.fn();

      render(
        <Select
          {...baseProps}
          defaultOpen
          isSearchable
          minOptionsThreshold={5}
          inputValue="ap"
          onInputChange={onInputChange}
        >
          <Select.Item id="apple">Apple</Select.Item>
          <Select.Item id="banana">Banana</Select.Item>
        </Select>
      );

      expect(querySearchInput()).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('option', { name: 'Apple' }));

      expect(onInputChange).not.toHaveBeenCalled();
    });

    it('should reset inputValue controlled through slotProps.list after dropdown closes', async () => {
      const slotOnInputChange = vi.fn();

      function SlotControlledSelect() {
        const [inputValue, setInputValue] = useState('ap');

        return (
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            slotProps={{
              ...baseProps.slotProps,
              list: {
                inputValue,
                onInputChange: (next) => {
                  slotOnInputChange(next);
                  setInputValue(next);
                },
              },
            }}
          >
            <Select.Item id="apple">Apple</Select.Item>
            <Select.Item id="banana">Banana</Select.Item>
            <Select.Item id="apricot">Apricot</Select.Item>
          </Select>
        );
      }

      render(<SlotControlledSelect />);

      expect(getSearchInput()).toHaveValue('ap');
      expect(getOptions()).toHaveLength(2);

      await userEvent.click(screen.getByRole('option', { name: 'Apple' }));

      await waitFor(() => {
        expect(slotOnInputChange).toHaveBeenCalledExactlyOnceWith('');
      });

      await waitFor(() => expect(queryPopover()).not.toBeInTheDocument());

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('');
      expect(getOptions()).toHaveLength(3);
    });

    describe('defaultFilter', () => {
      it('should use defaultFilter (custom filterFn)', async () => {
        render(
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            defaultFilter={(textValue, inputValue) =>
              textValue.toLowerCase().includes(inputValue.trim().toLowerCase())
            }
          >
            <Select.Item id="apple">Green Apple</Select.Item>
            <Select.Item id="banana">Banana</Select.Item>
            <Select.Item id="apricot">Apricot</Select.Item>
          </Select>
        );

        const input = getSearchInput();
        await userEvent.type(input, '  aPp  ');

        const options = getOptions();
        expect(options).toHaveLength(1);
        expect(options[0]).toHaveTextContent('Green Apple');
      });

      it('should return all options when defaultFilter allows all', async () => {
        render(
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            defaultFilter={() => true}
          >
            <Select.Item id="1">One</Select.Item>
            <Select.Item id="2">Two</Select.Item>
            <Select.Item id="3">Three</Select.Item>
          </Select>
        );

        const input = getSearchInput();
        await userEvent.type(input, 'zzz');

        expect(getOptions()).toHaveLength(3);
      });

      it('should return no options when defaultFilter blocks all', async () => {
        render(
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            noItemsText="empty"
            defaultFilter={() => false}
          >
            <Select.Item id="1">One</Select.Item>
            <Select.Item id="2">Two</Select.Item>
            <Select.Item id="3">Three</Select.Item>
          </Select>
        );

        const input = getSearchInput();
        await userEvent.type(input, 'o');

        expect(getPopover()).toHaveTextContent('empty');
      });
    });

    describe('minOptionsThreshold', () => {
      it('should not render search input when there are fewer options than the threshold', () => {
        render(
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            minOptionsThreshold={5}
          >
            <Select.Item id="apple">Apple</Select.Item>
            <Select.Item id="banana">Banana</Select.Item>
            <Select.Item id="apricot">Apricot</Select.Item>
          </Select>
        );

        expect(querySearchInput()).not.toBeInTheDocument();
        expect(getOptions()).toHaveLength(3);
      });

      it('should render search input when the option count reaches the threshold', () => {
        render(
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            minOptionsThreshold={3}
          >
            <Select.Item id="apple">Apple</Select.Item>
            <Select.Item id="banana">Banana</Select.Item>
            <Select.Item id="apricot">Apricot</Select.Item>
          </Select>
        );

        expect(getSearchInput()).toBeInTheDocument();
      });

      it('should render search input by default regardless of the option count', () => {
        render(
          <Select {...baseProps} defaultOpen isSearchable>
            <Select.Item id="apple">Apple</Select.Item>
          </Select>
        );

        expect(getSearchInput()).toBeInTheDocument();
      });

      it('should not render search input without isSearchable', () => {
        render(
          <Select {...baseProps} defaultOpen minOptionsThreshold={0}>
            <Select.Item id="apple">Apple</Select.Item>
            <Select.Item id="banana">Banana</Select.Item>
            <Select.Item id="apricot">Apricot</Select.Item>
          </Select>
        );

        expect(querySearchInput()).not.toBeInTheDocument();
      });

      it('should keep search input when filtering narrows options below the threshold', async () => {
        render(
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            minOptionsThreshold={3}
          >
            <Select.Item id="apple">Apple</Select.Item>
            <Select.Item id="banana">Banana</Select.Item>
            <Select.Item id="apricot">Apricot</Select.Item>
          </Select>
        );

        await userEvent.type(getSearchInput(), 'ban');

        expect(getSearchInput()).toHaveValue('ban');
        expect(getOptions()).toHaveLength(1);
      });

      it('should count options nested in sections', () => {
        render(
          <Select
            {...baseProps}
            defaultOpen
            isSearchable
            minOptionsThreshold={4}
          >
            <Select.Section title="Fruits">
              <Select.Item id="apple">Apple</Select.Item>
              <Select.Item id="banana">Banana</Select.Item>
            </Select.Section>
            <Select.Section title="Berries">
              <Select.Item id="cherry">Cherry</Select.Item>
              <Select.Item id="currant">Currant</Select.Item>
            </Select.Section>
          </Select>
        );

        expect(getSearchInput()).toBeInTheDocument();
      });
    });
  });

  describe('form', () => {
    it('should handle aria validation', () => {
      render(
        <Select
          {...baseProps}
          defaultValue="1"
          validationBehavior="aria"
          validate={() => 'validation error'}
        >
          <Select.Item id="1">1</Select.Item>
          <Select.Item id="2">2</Select.Item>
          <Select.Item id="3">3</Select.Item>
        </Select>
      );

      expect(getRoot()).toHaveAttribute('data-invalid', 'true');
      expect(getRoot()).toHaveTextContent('validation error');
    });

    it('should propagate Form isDisabled to fields unless overridden', () => {
      const { rerender } = render(
        <Form isDisabled>
          <Select {...baseProps}>
            <Select.Item id="1">1</Select.Item>
            <Select.Item id="2">2</Select.Item>
            <Select.Item id="3">3</Select.Item>
          </Select>
        </Form>
      );

      expect(getRoot()).toHaveAttribute('data-disabled', 'true');

      rerender(
        <Form isDisabled>
          <Select {...baseProps} isDisabled={false}>
            <Select.Item id="1">1</Select.Item>
            <Select.Item id="2">2</Select.Item>
            <Select.Item id="3">3</Select.Item>
          </Select>
        </Form>
      );

      expect(getRoot()).not.toHaveAttribute('data-disabled', 'true');
    });
  });

  describe('dependencies', () => {
    type Option = { id: string; name: string };

    const items: Option[] = [{ id: '1', name: 'one' }];

    const renderWithSuffix = (suffix: string) => (
      <Select<Option>
        label="label"
        items={items}
        dependencies={[suffix]}
        defaultOpen
      >
        {(item) => (
          <Select.Item id={item.id}>{`${item.name}-${suffix}`}</Select.Item>
        )}
      </Select>
    );

    type Group = { id: string; name: string; children: Option[] };

    const groups: Group[] = [
      { id: 'group-1', name: 'Group 1', children: items },
    ];

    const renderSectionsWithSuffix = (suffix: string) => (
      <Select<Group>
        label="label"
        items={groups}
        dependencies={[suffix]}
        defaultOpen
      >
        {(group) => (
          <Select.Section
            id={group.id}
            title={group.name}
            items={group.children}
          >
            {(item) => (
              <Select.Item id={item.id}>{`${item.name}-${suffix}`}</Select.Item>
            )}
          </Select.Section>
        )}
      </Select>
    );

    const renderSectionWithDependencies = (suffix: string) => (
      <Select label="label" defaultOpen>
        <Select.Section
          id="group-1"
          title="Group 1"
          items={items}
          dependencies={[suffix]}
        >
          {(item) => (
            <Select.Item id={item.id}>{`${item.name}-${suffix}`}</Select.Item>
          )}
        </Select.Section>
      </Select>
    );

    it('should re-render the options when a dependency changes', () => {
      const { rerender } = render(renderWithSuffix('a'));

      expect(getOptions()[0]).toHaveTextContent('one-a');

      rerender(renderWithSuffix('b'));

      expect(getOptions()[0]).toHaveTextContent('one-b');
    });

    it('should re-render the options inside a section when a dependency changes', () => {
      const { rerender } = render(renderSectionsWithSuffix('a'));

      expect(getOptions()[0]).toHaveTextContent('one-a');

      rerender(renderSectionsWithSuffix('b'));

      expect(getOptions()[0]).toHaveTextContent('one-b');
    });

    it('should re-render the options when a dependency of the section changes', () => {
      const { rerender } = render(renderSectionWithDependencies('a'));

      expect(getOptions()[0]).toHaveTextContent('one-a');

      rerender(renderSectionWithDependencies('b'));

      expect(getOptions()[0]).toHaveTextContent('one-b');
    });
  });

  describe('search highlight', () => {
    const getMarkTexts = (element: HTMLElement) =>
      Array.from(element.querySelectorAll('mark')).map(
        (mark) => mark.textContent
      );

    it('should highlight matching text automatically as the user types', async () => {
      const items = [
        { id: '1', name: 'Bruteforce' },
        { id: '2', name: 'Complex Attack' },
        { id: '3', name: 'Network Attack' },
      ];

      render(
        <Select label="label" items={items} defaultOpen isSearchable>
          {(item) => <Select.Item id={item.id}>{item.name}</Select.Item>}
        </Select>
      );

      const input = getSearchInput();

      expect(getOptions().flatMap(getMarkTexts)).toEqual([]);

      await userEvent.type(input, 'att');

      const options = getOptions();
      expect(options).toHaveLength(2);
      expect(getMarkTexts(options[0]!)).toEqual(['Att']);
      expect(getMarkTexts(options[1]!)).toEqual(['Att']);

      await userEvent.clear(input);

      expect(getOptions()).toHaveLength(3);
      expect(getOptions().flatMap(getMarkTexts)).toEqual([]);
    });

    it('should highlight matches inside Select.ItemText', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable>
          <Select.Item id="1" textValue="Complex Attack">
            <Select.ItemText caption="Attack description">
              Complex Attack
            </Select.ItemText>
          </Select.Item>
        </Select>
      );

      await userEvent.type(getSearchInput(), 'att');

      expect(getMarkTexts(getOptions()[0]!)).toEqual(['Att']);
    });

    it('should not highlight when disableHighlight is true', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable disableHighlight>
          <Select.Item id="1">Complex Attack</Select.Item>
          <Select.Item id="2">Network Attack</Select.Item>
        </Select>
      );

      await userEvent.type(getSearchInput(), 'att');

      expect(getOptions()).toHaveLength(2);
      expect(getOptions().flatMap(getMarkTexts)).toEqual([]);
    });

    it('should respect manual Highlight and custom item markup without double-wrapping', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable>
          <Select.Item id="1" textValue="Complex Attack">
            <Select.ItemText>
              <Highlight variant="bold" text="Complex Attack" />
            </Select.ItemText>
          </Select.Item>
          <Select.Item id="2" textValue="Network Attack">
            <span data-testid="custom-item">Network Attack</span>
          </Select.Item>
        </Select>
      );

      await userEvent.type(getSearchInput(), 'att');

      const options = getOptions();
      expect(options).toHaveLength(2);

      expect(options[0]!.querySelector('[data-variant="bold"]')).not.toBeNull();

      expect(
        options[0]!.querySelector('[data-variant="background"]')
      ).toBeNull();

      expect(getMarkTexts(options[0]!)).toEqual(['Att']);
      expect(getMarkTexts(options[1]!)).toEqual([]);
    });

    it('should keep manual Highlight working from context when disableHighlight is true', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable disableHighlight>
          <Select.Item id="1" textValue="Complex Attack">
            <Select.ItemText>
              <Highlight variant="bold" text="Complex Attack" />
            </Select.ItemText>
          </Select.Item>
          <Select.Item id="2">Network Attack</Select.Item>
        </Select>
      );

      await userEvent.type(getSearchInput(), 'att');

      const options = getOptions();
      expect(options).toHaveLength(2);
      expect(options[0]!.querySelector('[data-variant="bold"]')).not.toBeNull();
      expect(getMarkTexts(options[0]!)).toEqual(['Att']);
      expect(getMarkTexts(options[1]!)).toEqual([]);
    });

    it('should preserve local state of an unkeyed custom child when search starts and clears', async () => {
      function StatefulBadge() {
        const [count, setCount] = useState(0);

        return (
          <button
            type="button"
            data-testid="stateful-badge"
            onClick={(e) => {
              e.stopPropagation();
              setCount((c) => c + 1);
            }}
          >
            {count}
          </button>
        );
      }

      render(
        <Select {...baseProps} defaultOpen isSearchable>
          <Select.Item id="1" textValue="Item 42">
            Item {42}
            <StatefulBadge />
          </Select.Item>
        </Select>
      );

      const badge = screen.getByTestId('stateful-badge');
      await userEvent.click(badge);
      expect(badge).toHaveTextContent('1');

      const input = getSearchInput();
      await userEvent.type(input, 'item');

      expect(getMarkTexts(getOptions()[0]!)).toEqual(['Item']);
      expect(screen.getByTestId('stateful-badge')).toBe(badge);
      expect(screen.getByTestId('stateful-badge')).toHaveTextContent('1');

      await userEvent.clear(input);

      expect(getMarkTexts(getOptions()[0]!)).toEqual([]);
      expect(screen.getByTestId('stateful-badge')).toBe(badge);
      expect(screen.getByTestId('stateful-badge')).toHaveTextContent('1');
    });

    it('should match text spanning a Fragment boundary inside Select.ItemText', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable>
          <Select.Item id="1" textValue="Network">
            <Select.ItemText>
              {'Net'}
              <>{'work'}</>
            </Select.ItemText>
          </Select.Item>
        </Select>
      );

      await userEvent.type(getSearchInput(), 'network');

      expect(getMarkTexts(getOptions()[0]!)).toEqual(['Network']);
    });

    it('should use active Provider locale collation (Turkish Işık / ı)', async () => {
      render(
        <Provider locale="tr-TR">
          <Select {...baseProps} defaultOpen isSearchable>
            <Select.Item id="1">Işık</Select.Item>
            <Select.Item id="2">İstanbul</Select.Item>
          </Select>
        </Provider>
      );

      await userEvent.type(getSearchInput(), 'ı');

      const options = getOptions();
      expect(options).toHaveLength(1);
      expect(options[0]).toHaveTextContent('Işık');
      expect(getMarkTexts(options[0]!)).toEqual(['I', 'ı']);
    });

    it('should preserve non-normalized original string slices when highlighting', async () => {
      const decomposed = 'Cafe\u0301.txt';

      render(
        <Select {...baseProps} defaultOpen isSearchable>
          <Select.Item id="1">{decomposed}</Select.Item>
        </Select>
      );

      await userEvent.type(getSearchInput(), 'txt');

      const option = getOptions()[0]!;
      expect(option.textContent).toBe(decomposed);
      expect(getMarkTexts(option)).toEqual(['txt']);
    });

    it('should highlight a whitespace-only query when filtering matches it', async () => {
      render(
        <Select {...baseProps} defaultOpen isSearchable>
          <Select.Item id="1">Alpha Beta</Select.Item>
          <Select.Item id="2">Gamma</Select.Item>
        </Select>
      );

      await userEvent.type(getSearchInput(), ' ');

      const options = getOptions();
      expect(options).toHaveLength(1);
      expect(options[0]).toHaveTextContent('Alpha Beta');
      expect(getMarkTexts(options[0]!)).toEqual([' ']);
    });
  });
});
