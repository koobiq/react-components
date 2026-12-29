import { createRef, useState } from 'react';

import { Collection } from '@koobiq/react-primitives';
import type {
  ClearPredicateItem,
  SelectionMode,
} from '@koobiq/react-primitives';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { Form } from '../Form';
import { Highlight } from '../Highlight';
import { Popover } from '../Popover';
import { Provider } from '../Provider';
import { Tree } from '../Tree';

import { TreeSelect } from './TreeSelect';
import type { TreeSelectProps } from './types';

type FileNode = { id: number; title: string; children: FileNode[] };

const items: FileNode[] = [
  {
    id: 1,
    title: 'app',
    children: [{ id: 2, title: 'Http', children: [] }],
  },
  { id: 7, title: 'README.md', children: [] },
];

function TreeSelectFixture<M extends SelectionMode = 'single'>(
  props: Partial<TreeSelectProps<FileNode, M>> & { suffix?: string } = {}
) {
  const { slotProps, suffix = '', ...otherProps } = props;

  return (
    <Provider>
      <TreeSelect
        items={items}
        label="Files"
        data-testid="root"
        slotProps={{
          ...slotProps,
          control: {
            'data-testid': 'control',
            ...slotProps?.control,
          },
          clearButton: {
            'aria-label': 'clear-button',
            ...slotProps?.clearButton,
          },
          popover: {
            'data-testid': 'popover',
            ...slotProps?.popover,
          },
        }}
        {...otherProps}
      >
        {function renderItem(item: FileNode) {
          return (
            <Tree.Item
              key={item.id}
              textValue={item.title}
              data-testid={`item-${item.id}`}
            >
              <Tree.ItemContent>{`${item.title}${suffix}`}</Tree.ItemContent>
              <Collection items={item.children}>{renderItem}</Collection>
            </Tree.Item>
          );
        }}
      </TreeSelect>
    </Provider>
  );
}

function renderTreeSelect<M extends SelectionMode = 'single'>(
  props: Partial<TreeSelectProps<FileNode, M>> & { suffix?: string } = {}
) {
  return render(<TreeSelectFixture {...props} />);
}

const getRoot = () => screen.getByTestId('root');
const getControl = () => screen.getByTestId('control');
const getClearButton = () => screen.getByLabelText('clear-button');
const queryPopover = () => screen.queryByTestId('popover');

describe('TreeSelect', () => {
  const originalIntersectionObserver = globalThis.IntersectionObserver;

  beforeAll(() => {
    // jsdom doesn't provide IntersectionObserver, but the load-more sentinel
    // (Tree.LoadMoreItem) uses it.
    globalThis.IntersectionObserver = class IntersectionObserverMock {
      disconnect = vi.fn();

      observe = vi.fn();

      takeRecords = vi.fn(() => []);

      unobserve = vi.fn();
    } as unknown as typeof IntersectionObserver;
  });

  afterAll(() => {
    globalThis.IntersectionObserver = originalIntersectionObserver;
  });

  describe('rendering', () => {
    it('should forward the ref to the control', () => {
      const ref = createRef<HTMLDivElement>();

      renderTreeSelect({ ref });

      expect(ref.current).toBe(getControl());
    });

    it('should render the label and placeholder', () => {
      renderTreeSelect({ placeholder: 'Select a file' });

      expect(screen.getByText('Files')).toBeInTheDocument();
      expect(getControl()).toHaveTextContent('Select a file');
    });

    it('should forward aria-label to the tree when the label is hidden', async () => {
      renderTreeSelect({
        label: undefined,
        isLabelHidden: true,
        'aria-label': 'Project files',
      });

      await userEvent.click(getControl());

      expect(screen.getByRole('treegrid')).toHaveAttribute(
        'aria-label',
        'Project files'
      );
    });

    it('should render the caption', () => {
      renderTreeSelect({ caption: 'Choose a project file' });

      expect(getRoot()).toHaveTextContent('Choose a project file');
    });

    it('should render start and end addons', () => {
      renderTreeSelect({ startAddon: 'start-addon', endAddon: 'end-addon' });

      expect(getRoot()).toHaveTextContent('start-addon');
      expect(getRoot()).toHaveTextContent('end-addon');
    });

    it('should render a static collection', () => {
      render(
        <Provider>
          <TreeSelect
            label="Files"
            defaultValue={7}
            slotProps={{ control: { 'data-testid': 'control' } }}
          >
            <TreeSelect.Item id={1} textValue="app">
              <TreeSelect.ItemContent>app</TreeSelect.ItemContent>
              <TreeSelect.Item id={2} textValue="Http">
                <TreeSelect.ItemContent>Http</TreeSelect.ItemContent>
              </TreeSelect.Item>
            </TreeSelect.Item>
            <TreeSelect.Item id={7} textValue="README.md">
              <TreeSelect.ItemContent>README.md</TreeSelect.ItemContent>
            </TreeSelect.Item>
          </TreeSelect>
        </Provider>
      );

      expect(getControl()).toHaveTextContent('README.md');
    });

    it('should render the dropdown footer with slot props', () => {
      renderTreeSelect({
        defaultOpen: true,
        dropdownFooter: 'Footer content',
        slotProps: {
          dropdownFooter: {
            className: 'custom-footer',
          },
        },
      });

      expect(screen.getByText('Footer content')).toHaveClass('custom-footer');
    });
  });

  describe('states', () => {
    it('should not open and should mark the chevron when read-only', async () => {
      const onOpenChange = vi.fn();

      renderTreeSelect({ isReadOnly: true, onOpenChange });

      await userEvent.click(getControl());

      expect(getRoot()).toHaveAttribute('data-readonly', 'true');
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(queryPopover()).not.toBeInTheDocument();

      expect(
        screen.getByTestId('field-addon-end').lastElementChild
      ).toHaveAttribute('data-readonly', 'true');
    });

    it('should not open when disabled', async () => {
      const onOpenChange = vi.fn();

      renderTreeSelect({ isDisabled: true, onOpenChange });

      await userEvent.click(getControl());

      expect(getRoot()).toHaveAttribute('data-disabled', 'true');
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(queryPopover()).not.toBeInTheDocument();
    });

    it('should inherit isDisabled from Form', async () => {
      const onOpenChange = vi.fn();

      render(
        <Form isDisabled>
          <TreeSelectFixture onOpenChange={onOpenChange} />
        </Form>
      );

      await userEvent.click(getControl());

      expect(getRoot()).toHaveAttribute('data-disabled', 'true');
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(queryPopover()).not.toBeInTheDocument();
    });

    it('should override Form isDisabled with false', async () => {
      const onOpenChange = vi.fn();

      render(
        <Form isDisabled>
          <TreeSelectFixture isDisabled={false} onOpenChange={onOpenChange} />
        </Form>
      );

      await userEvent.click(getControl());

      expect(getRoot()).not.toHaveAttribute('data-disabled', 'true');
      expect(onOpenChange).toHaveBeenCalledWith(true);
    });

    it('should render a manually placed LoadMoreItem while loading', () => {
      render(
        <Provider>
          <TreeSelect
            aria-label="Files"
            defaultOpen
            slotProps={{ control: { 'data-testid': 'control' } }}
          >
            <TreeSelect.Item id="1" textValue="app">
              <TreeSelect.ItemContent>app</TreeSelect.ItemContent>
            </TreeSelect.Item>
            <TreeSelect.LoadMoreItem isLoading onLoadMore={vi.fn()}>
              Loading files
            </TreeSelect.LoadMoreItem>
          </TreeSelect>
        </Provider>
      );

      // items still render alongside the loader
      expect(screen.getByText('app')).toBeInTheDocument();
      expect(screen.getByText('Loading files')).toBeInTheDocument();
    });

    it('should not show the LoadMoreItem content when not loading', () => {
      render(
        <Provider>
          <TreeSelect
            aria-label="Files"
            defaultOpen
            slotProps={{ control: { 'data-testid': 'control' } }}
          >
            <TreeSelect.Item id="1" textValue="app">
              <TreeSelect.ItemContent>app</TreeSelect.ItemContent>
            </TreeSelect.Item>
            <TreeSelect.LoadMoreItem isLoading={false} onLoadMore={vi.fn()}>
              Loading files
            </TreeSelect.LoadMoreItem>
          </TreeSelect>
        </Provider>
      );

      expect(screen.queryByText('Loading files')).not.toBeInTheDocument();
    });

    it('should render the required state', () => {
      renderTreeSelect({ isRequired: true });

      expect(getRoot()).toHaveAttribute('data-required', 'true');
      expect(screen.getByText('*')).toBeInTheDocument();
    });

    it('should render the invalid state and error message', () => {
      renderTreeSelect({ isInvalid: true, errorMessage: 'Invalid selection' });

      expect(getRoot()).toHaveAttribute('data-invalid', 'true');
      expect(getRoot()).toHaveTextContent('Invalid selection');
    });

    it('should render full width', () => {
      renderTreeSelect({ fullWidth: true });

      expect(getRoot()).toHaveAttribute('data-fullwidth', 'true');
    });

    it('should apply label placement and alignment', () => {
      renderTreeSelect({ labelPlacement: 'side', labelAlign: 'end' });

      expect(getRoot()).toHaveAttribute('data-label-placement', 'side');
      expect(getRoot()).toHaveAttribute('data-label-align', 'end');
    });

    it('should hide the placeholder in disabled and read-only states unless showPlaceholder is set', () => {
      const group = () =>
        getRoot().querySelector('[data-slot="form-field-control-group"]');

      const { rerender } = renderTreeSelect({ isDisabled: true });
      expect(group()).toHaveAttribute('data-placeholder-hidden', 'true');

      rerender(<TreeSelectFixture isDisabled showPlaceholder />);
      expect(group()).not.toHaveAttribute('data-placeholder-hidden');

      rerender(<TreeSelectFixture isReadOnly />);
      expect(group()).toHaveAttribute('data-placeholder-hidden', 'true');
    });
  });

  describe('selection', () => {
    it('should render the default value in single mode', () => {
      renderTreeSelect({ defaultValue: 7 });

      expect(getControl()).toHaveTextContent('README.md');
    });

    it('should call onChange with a key in single mode', async () => {
      const onChange = vi.fn();

      renderTreeSelect({ defaultOpen: true, onChange });

      await userEvent.click(screen.getByTestId('item-7'));

      expect(onChange).toHaveBeenCalledWith(7);
      expect(getControl()).toHaveTextContent('README.md');
    });

    it('should render selected values as tags in multiple mode', () => {
      renderTreeSelect({
        selectionMode: 'multiple',
        defaultValue: [1, 7],
      });

      const control = getControl();

      expect(within(control).getByText('app')).toBeInTheDocument();
      expect(within(control).getByText('README.md')).toBeInTheDocument();
    });

    it('should apply selectedTagsOverflow in multiple mode', () => {
      renderTreeSelect({
        selectionMode: 'multiple',
        defaultValue: [1, 7],
        selectedTagsOverflow: 'multiline',
      });

      expect(
        getControl().querySelector('[data-limit-tags="multiline"]')
      ).toBeInTheDocument();
    });

    it('should call onChange with keys in multiple mode', async () => {
      const onChange = vi.fn();

      renderTreeSelect({
        selectionMode: 'multiple',
        defaultOpen: true,
        onChange,
      });

      await userEvent.click(screen.getByTestId('item-7'));

      expect(onChange).toHaveBeenCalledWith([7]);
    });

    it('should update the rendered value when the controlled value changes', () => {
      const { rerender } = renderTreeSelect({ value: 1 });

      expect(getControl()).toHaveTextContent('app');

      rerender(<TreeSelectFixture value={7} />);

      expect(getControl()).toHaveTextContent('README.md');
      expect(getControl()).not.toHaveTextContent('app');
    });
  });

  describe('renderTag', () => {
    const getTag = (key: number) => screen.getByTestId(`tag-${key}`);
    const queryTag = (key: number) => screen.queryByTestId(`tag-${key}`);

    const getRemoveButton = (key: number) =>
      within(getTag(key)).getByRole('button', { hidden: true });

    const renderTag: NonNullable<
      TreeSelectProps<FileNode, 'multiple'>['renderTag']
    > = (item, tagProps) => (
      <TreeSelect.Tag
        {...tagProps}
        icon={<span data-testid={`tag-icon-${item.key}`} />}
        data-testid={`tag-${item.key}`}
      >
        {item.textValue}
      </TreeSelect.Tag>
    );

    it('should ignore renderTag in single selection mode', () => {
      const renderTag = vi.fn(() => <div>Custom tag</div>);

      renderTreeSelect({ defaultValue: 7, renderTag });

      expect(getControl()).toHaveTextContent('README.md');
      expect(renderTag).not.toHaveBeenCalled();
    });

    describe.each(['responsive', 'multiline'] as const)(
      '%s overflow',
      (selectedTagsOverflow) => {
        it('should support custom elements and forward props for overflow measurement', () => {
          const renderCustomTag = vi.fn<
            NonNullable<TreeSelectProps<FileNode, 'multiple'>['renderTag']>
          >((item, { className, ref, 'aria-hidden': ariaHidden }) => (
            <div
              ref={ref}
              className={className}
              aria-hidden={ariaHidden}
              data-testid={`tag-${item.key}`}
            >
              Custom: {item.textValue}
            </div>
          ));

          renderTreeSelect({
            selectionMode: 'multiple',
            defaultValue: [2, 7],
            selectedTagsOverflow,
            renderTag: renderCustomTag,
          });

          expect(getTag(2)).toHaveTextContent('Custom: Http');
          expect(getTag(7)).toHaveTextContent('Custom: README.md');

          const tagProps = renderCustomTag.mock.calls
            .filter(([item]) => item.key === 2)
            .at(-1)?.[1];

          expect(tagProps?.className).toEqual(expect.any(String));
          expect(getTag(2)).toHaveClass(tagProps!.className!);

          if (selectedTagsOverflow === 'responsive') {
            expect(tagProps?.ref).toEqual(
              expect.objectContaining({ current: getTag(2) })
            );
          }
        });

        it('should customize tags using selected items, including collapsed descendants', () => {
          renderTreeSelect({
            selectionMode: 'multiple',
            defaultValue: [2, 7],
            selectedTagsOverflow,
            renderTag: (item, tagProps) => (
              <TreeSelect.Tag
                {...tagProps}
                variant="warning-fade"
                data-testid={`tag-${item.key}`}
              >
                File: {item.value?.title}
              </TreeSelect.Tag>
            ),
          });

          expect(getTag(2)).toHaveTextContent('File: Http');

          expect(getTag(7)).toHaveTextContent('File: README.md');

          expect(getTag(2)).toHaveAttribute('data-variant', 'warning-fade');

          expect(queryTag(1)).not.toBeInTheDocument();
        });

        it('should preserve invalid styling when customizing tag content', () => {
          renderTreeSelect({
            selectionMode: 'multiple',
            defaultValue: [7],
            selectedTagsOverflow,
            isInvalid: true,
            renderTag,
          });

          expect(screen.getByTestId('tag-icon-7')).toBeInTheDocument();
          expect(getTag(7)).toHaveAttribute('data-variant', 'error-fade');
          expect(getRemoveButton(7)).toHaveAttribute('data-variant', 'error');
        });

        it('should remove a custom tag without opening the dropdown', async () => {
          const onChange = vi.fn();
          const onOpenChange = vi.fn();

          renderTreeSelect({
            selectionMode: 'multiple',
            defaultValue: [2, 7],
            selectedTagsOverflow,
            onChange,
            onOpenChange,
            renderTag,
          });

          await userEvent.click(getRemoveButton(2));

          expect(onChange).toHaveBeenCalledExactlyOnceWith([7]);
          expect(queryTag(2)).not.toBeInTheDocument();
          expect(getTag(7)).toHaveTextContent('README.md');
          expect(onOpenChange).not.toHaveBeenCalled();
          expect(queryPopover()).not.toBeInTheDocument();
        });

        it('should disable the tag of a disabled item', async () => {
          const onChange = vi.fn();

          renderTreeSelect({
            selectionMode: 'multiple',
            defaultValue: [2, 7],
            disabledKeys: [7],
            selectedTagsOverflow,
            onChange,
            renderTag,
          });

          expect(getTag(7)).toHaveAttribute('data-disabled', 'true');
          expect(getRemoveButton(7)).toHaveAttribute('aria-disabled', 'true');
          expect(getTag(2)).not.toHaveAttribute('data-disabled');

          await userEvent.click(getRemoveButton(7));

          expect(onChange).not.toHaveBeenCalled();
          expect(getTag(7)).toBeInTheDocument();
        });

        it.each([
          { isDisabled: true, isReadOnly: false },
          { isDisabled: false, isReadOnly: true },
        ] as const)(
          'should prevent custom tag removal with %j',
          async (states) => {
            const onChange = vi.fn();

            renderTreeSelect({
              selectionMode: 'multiple',
              defaultValue: [7],
              selectedTagsOverflow,
              ...states,
              onChange,
              renderTag,
            });

            const tag = getTag(7);
            const removeButton = getRemoveButton(7);

            expect(removeButton).toHaveAttribute('aria-disabled', 'true');

            if (states.isDisabled) {
              expect(tag).toHaveAttribute('data-disabled', 'true');
            } else {
              expect(tag).not.toHaveAttribute('data-disabled');
            }

            await userEvent.click(removeButton);

            expect(onChange).not.toHaveBeenCalled();
            expect(tag).toBeInTheDocument();
          }
        );
      }
    );
  });

  describe('disabled items', () => {
    it('should not select a disabled item', async () => {
      const onChange = vi.fn();

      renderTreeSelect({
        defaultOpen: true,
        disabledKeys: [7],
        onChange,
      });

      const item = screen.getByTestId('item-7');

      expect(item).toHaveAttribute('data-disabled', 'true');

      await userEvent.click(item);

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('read only', () => {
    it('should remain focusable but not open the dropdown', async () => {
      const onOpenChange = vi.fn();

      renderTreeSelect({ isReadOnly: true, onOpenChange });

      await userEvent.click(getControl());

      expect(getRoot()).toHaveAttribute('data-readonly', 'true');
      expect(getControl()).toHaveAttribute('tabindex', '0');
      expect(queryPopover()).not.toBeInTheDocument();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('should not open the dropdown via keyboard', async () => {
      const onOpenChange = vi.fn();

      renderTreeSelect({ isReadOnly: true, onOpenChange });

      act(() => getControl().focus());
      await userEvent.keyboard('{Enter}');
      await userEvent.keyboard('{ArrowDown}');

      expect(queryPopover()).not.toBeInTheDocument();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('should not change the selection', async () => {
      const onChange = vi.fn();

      renderTreeSelect({
        defaultValue: 1,
        defaultOpen: true,
        isReadOnly: true,
        onChange,
      });

      await userEvent.click(screen.getByTestId('item-7'));

      expect(onChange).not.toHaveBeenCalled();
      expect(getControl()).toHaveTextContent('app');
    });

    it.each(['responsive', 'multiline'] as const)(
      'should disable clear and tag remove actions with %s overflow',
      (selectedTagsOverflow) => {
        renderTreeSelect({
          selectionMode: 'multiple',
          defaultValue: [1, 7],
          selectedTagsOverflow,
          isReadOnly: true,
          isClearable: true,
        });

        expect(getClearButton()).not.toHaveAttribute('aria-hidden', 'true');
        expect(getClearButton()).toBeDisabled();

        const removeButtons = within(getControl()).getAllByLabelText('Remove');

        removeButtons.forEach((button) =>
          expect(button).toHaveAttribute('data-disabled', 'true')
        );
      }
    );

    it('should update when the controlled value changes externally', () => {
      const { rerender } = renderTreeSelect({ value: 1, isReadOnly: true });

      rerender(<TreeSelectFixture value={7} isReadOnly />);

      expect(getControl()).toHaveTextContent('README.md');
    });

    it('should inherit isReadOnly from Form', async () => {
      const onChange = vi.fn();

      render(
        <Form isReadOnly>
          <TreeSelectFixture defaultOpen onChange={onChange} />
        </Form>
      );

      await userEvent.click(screen.getByTestId('item-7'));

      expect(getRoot()).toHaveAttribute('data-readonly', 'true');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('should override Form isReadOnly with false', async () => {
      const onChange = vi.fn();

      render(
        <Form isReadOnly>
          <TreeSelectFixture
            defaultOpen
            isReadOnly={false}
            onChange={onChange}
          />
        </Form>
      );

      await userEvent.click(screen.getByTestId('item-7'));

      expect(getRoot()).not.toHaveAttribute('data-readonly', 'true');
      expect(onChange).toHaveBeenCalledWith(7);
    });
  });

  describe('clear button', () => {
    it('should not throw on render in a popover', () => {
      expect(() => {
        render(
          <Popover defaultOpen>
            <Popover.Body>
              <TreeSelectFixture isClearable />
            </Popover.Body>
          </Popover>
        );
      }).not.toThrow();
    });

    it('should be visible only when a value is selected', () => {
      const { rerender } = renderTreeSelect({ value: null, isClearable: true });

      expect(getClearButton()).toHaveAttribute('aria-hidden', 'true');

      rerender(<TreeSelectFixture value={1} isClearable />);

      expect(getClearButton()).not.toHaveAttribute('aria-hidden', 'true');
    });

    it('should call onChange with null when cleared in single mode', async () => {
      const onChange = vi.fn();

      renderTreeSelect({ value: 1, onChange, isClearable: true });

      await userEvent.click(getClearButton());

      expect(onChange).toHaveBeenCalledWith(null);
    });

    it('should call onChange with an empty array when cleared in multiple mode', async () => {
      const onChange = vi.fn();

      renderTreeSelect({
        selectionMode: 'multiple',
        value: [1, 7],
        onChange,
        isClearable: true,
      });

      await userEvent.click(getClearButton());

      expect(onChange).toHaveBeenCalledWith([]);
    });

    it('should call onClear when cleared', async () => {
      const onClear = vi.fn();

      renderTreeSelect({ value: 1, onClear, isClearable: true });

      await userEvent.click(getClearButton());

      expect(onClear).toHaveBeenCalledTimes(1);
    });

    it('should be disabled when the control is disabled', () => {
      renderTreeSelect({ value: 1, isClearable: true, isDisabled: true });

      expect(getClearButton()).not.toHaveAttribute('aria-hidden', 'true');
      expect(getClearButton()).toBeDisabled();
    });

    it('should keep disabled items when cleared', async () => {
      const onChange = vi.fn();
      const onClear = vi.fn();

      renderTreeSelect({
        selectionMode: 'multiple',
        value: [1, 7],
        disabledKeys: [7],
        onChange,
        onClear,
        isClearable: true,
      });

      await userEvent.click(getClearButton());

      expect(onChange).toHaveBeenCalledExactlyOnceWith([7]);
      expect(onClear).toHaveBeenCalledTimes(1);
    });

    it('should keep items disabled via the isDisabled prop when cleared', async () => {
      const onChange = vi.fn();

      render(
        <Provider>
          <TreeSelect
            items={items}
            label="Files"
            selectionMode="multiple"
            value={[2, 7]}
            onChange={onChange}
            slotProps={{ clearButton: { 'aria-label': 'clear-button' } }}
            isClearable
          >
            {function renderItem(item: FileNode) {
              return (
                <Tree.Item
                  key={item.id}
                  textValue={item.title}
                  isDisabled={item.id === 2}
                >
                  <Tree.ItemContent>{item.title}</Tree.ItemContent>
                  <Collection items={item.children}>{renderItem}</Collection>
                </Tree.Item>
              );
            }}
          </TreeSelect>
        </Provider>
      );

      await userEvent.click(getClearButton());

      expect(onChange).toHaveBeenCalledExactlyOnceWith([2]);
    });

    it('should not run clearPredicate when the field is not clearable', () => {
      const clearPredicate = vi.fn(() => true);

      renderTreeSelect({
        selectionMode: 'multiple',
        value: [1, 7],
        clearPredicate,
      });

      expect(clearPredicate).not.toHaveBeenCalled();
    });

    it('should keep a disabled descendant of a collapsed item when cleared', async () => {
      const onChange = vi.fn();

      renderTreeSelect({
        selectionMode: 'multiple',
        value: [2, 7],
        disabledKeys: [2],
        onChange,
        isClearable: true,
      });

      await userEvent.click(getClearButton());

      expect(onChange).toHaveBeenCalledExactlyOnceWith([2]);
    });

    it('should keep disabled items when disabledBehavior is "selection"', async () => {
      const onChange = vi.fn();

      renderTreeSelect({
        selectionMode: 'multiple',
        value: [1, 7],
        disabledKeys: [7],
        disabledBehavior: 'selection',
        onChange,
        isClearable: true,
      });

      await userEvent.click(getClearButton());

      expect(onChange).toHaveBeenCalledExactlyOnceWith([7]);
    });

    it('should be hidden when only disabled items are selected', () => {
      renderTreeSelect({
        selectionMode: 'multiple',
        value: [7],
        disabledKeys: [7],
        isClearable: true,
      });

      expect(getClearButton()).toHaveAttribute('aria-hidden', 'true');
    });

    it('should be hidden when the selected item is disabled in single mode', () => {
      renderTreeSelect({ value: 7, disabledKeys: [7], isClearable: true });

      expect(getClearButton()).toHaveAttribute('aria-hidden', 'true');
    });

    it('should clear the items accepted by clearPredicate', async () => {
      const onChange = vi.fn();

      const clearPredicate = vi.fn(
        (item: ClearPredicateItem<FileNode>) => item.key !== 1
      );

      renderTreeSelect({
        selectionMode: 'multiple',
        value: [1, 7],
        disabledKeys: [7],
        clearPredicate,
        onChange,
        isClearable: true,
      });

      expect(clearPredicate).toHaveBeenCalledWith({
        key: 7,
        value: items[1],
        textValue: 'README.md',
        isDisabled: true,
      });

      await userEvent.click(getClearButton());

      expect(onChange).toHaveBeenCalledExactlyOnceWith([1]);
    });
  });

  describe('open state', () => {
    it('should open by default with defaultOpen', () => {
      renderTreeSelect({ defaultOpen: true });

      expect(queryPopover()).toBeInTheDocument();
    });

    it('should call onOpenChange when the trigger is pressed', async () => {
      const onOpenChange = vi.fn();

      renderTreeSelect({ isOpen: false, onOpenChange });

      await userEvent.click(getControl());

      expect(onOpenChange).toHaveBeenCalledWith(true);
    });

    it('should focus the first visible item when the selected item is collapsed', async () => {
      renderTreeSelect({ defaultValue: 2, defaultOpen: true });

      const parent = screen.getByTestId('item-1');

      expect(screen.queryByTestId('item-2')).not.toBeInTheDocument();

      await waitFor(() => expect(parent).toHaveFocus());

      await userEvent.keyboard('{ArrowDown}');

      expect(screen.getByTestId('item-7')).toHaveFocus();
    });

    it('should close on Escape without clearing the selection in multiple mode', async () => {
      const onChange = vi.fn();
      const onOpenChange = vi.fn();

      renderTreeSelect({
        selectionMode: 'multiple',
        defaultOpen: true,
        onChange,
        onOpenChange,
      });

      await userEvent.click(screen.getByTestId('item-7'));
      expect(onChange).toHaveBeenLastCalledWith([7]);

      await userEvent.keyboard('{Escape}');

      // Escape dismisses the dropdown and keeps the selection intact.
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
      expect(onChange).not.toHaveBeenCalledWith([]);
    });

    it('should close on Escape when items are already selected in multiple mode', async () => {
      const onChange = vi.fn();
      const onOpenChange = vi.fn();

      renderTreeSelect({
        selectionMode: 'multiple',
        defaultValue: [1, 7],
        defaultOpen: true,
        onChange,
        onOpenChange,
      });

      await userEvent.keyboard('{Escape}');

      expect(onOpenChange).toHaveBeenLastCalledWith(false);
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('empty collection', () => {
    it('should not open the dropdown when the collection is empty', async () => {
      renderTreeSelect({ items: [] });

      await userEvent.click(getControl());

      expect(queryPopover()).not.toBeInTheDocument();
    });

    it('should open and show the empty state with allowsEmptyCollection', async () => {
      renderTreeSelect({ items: [], allowsEmptyCollection: true });

      await userEvent.click(getControl());

      expect(queryPopover()).toBeInTheDocument();
      expect(screen.getByText('No options available')).toBeInTheDocument();
    });

    it('should render a custom noItemsText for an empty collection', async () => {
      renderTreeSelect({
        items: [],
        allowsEmptyCollection: true,
        noItemsText: 'Nothing to pick',
      });

      await userEvent.click(getControl());

      expect(screen.getByText('Nothing to pick')).toBeInTheDocument();
    });

    it('should render a custom noItemsText when the search has no matches', async () => {
      renderTreeSelect({
        defaultOpen: true,
        isSearchable: true,
        noItemsText: 'Nothing to pick',
      });

      await userEvent.type(
        screen.getByRole('searchbox', { name: 'Search' }),
        'zzz'
      );

      expect(screen.getByText('Nothing to pick')).toBeInTheDocument();
      expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();
    });
  });

  describe('slot props', () => {
    it('should pass props to the search input', async () => {
      const onInputChange = vi.fn();
      const onSlotChange = vi.fn();

      renderTreeSelect({
        defaultOpen: true,
        isSearchable: true,
        onInputChange,
        slotProps: {
          'search-input': {
            'aria-label': 'File search',
            placeholder: 'Find a file',
            onChange: onSlotChange,
          },
        },
      });

      const searchInput = screen.getByRole('searchbox', {
        name: 'File search',
      });

      expect(searchInput).toHaveAttribute('placeholder', 'Find a file');

      await userEvent.type(searchInput, 'r');

      expect(onSlotChange).toHaveBeenCalledWith('r');
      expect(onInputChange).toHaveBeenCalledWith('r');
    });

    it('should pass props to the tree', () => {
      renderTreeSelect({
        defaultOpen: true,
        slotProps: {
          tree: {
            className: 'custom-tree',
          },
        },
      });

      expect(screen.getByRole('treegrid')).toHaveClass(
        'kbq-Tree',
        'custom-tree'
      );
    });
  });

  describe('filtering', () => {
    const renderSearchable = (props: Partial<TreeSelectProps<FileNode>> = {}) =>
      renderTreeSelect({ defaultOpen: true, isSearchable: true, ...props });

    const getSearchInput = () =>
      screen.getByRole('searchbox', { name: 'Search' });

    it('should not render the search input unless isSearchable', () => {
      renderTreeSelect({ defaultOpen: true });

      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    });

    it('should render the search input when isSearchable', () => {
      renderSearchable();

      expect(getSearchInput()).toBeInTheDocument();
    });

    it('should filter to matching items and keep their ancestors', async () => {
      renderSearchable();

      await userEvent.type(getSearchInput(), 'http');

      expect(screen.getByTestId('item-1')).toBeInTheDocument();
      expect(screen.getByTestId('item-2')).toBeInTheDocument();
      expect(screen.queryByTestId('item-7')).not.toBeInTheDocument();
    });

    it('should restore all items when the query is cleared', async () => {
      renderSearchable();

      const searchInput = getSearchInput();

      await userEvent.type(searchInput, 'readme');

      expect(screen.queryByTestId('item-1')).not.toBeInTheDocument();
      expect(screen.getByTestId('item-7')).toBeInTheDocument();

      await userEvent.clear(searchInput);

      expect(screen.getByTestId('item-1')).toBeInTheDocument();
      expect(screen.getByTestId('item-7')).toBeInTheDocument();
    });

    it('should render the empty state when nothing matches', async () => {
      renderSearchable();

      await userEvent.type(getSearchInput(), 'zzz');

      expect(screen.getByText('Nothing found')).toBeInTheDocument();
    });

    it('should select a filtered item', async () => {
      const onChange = vi.fn();

      renderSearchable({ onChange });

      await userEvent.type(getSearchInput(), 'http');
      await userEvent.click(screen.getByTestId('item-2'));

      expect(onChange).toHaveBeenCalledWith(2);
      expect(getControl()).toHaveTextContent('Http');
    });

    it('should navigate filtered items with the keyboard', async () => {
      renderSearchable({ defaultValue: 7 });

      await userEvent.type(getSearchInput(), 'http');

      act(() => screen.getByRole('treegrid').focus());

      await waitFor(() => expect(screen.getByTestId('item-1')).toHaveFocus());

      await userEvent.keyboard('{ArrowDown}');

      expect(screen.getByTestId('item-2')).toHaveFocus();
    });

    it('should use a custom defaultFilter', async () => {
      const defaultFilter = vi.fn((textValue: string, inputValue: string) =>
        textValue.startsWith(inputValue)
      );

      renderSearchable({ defaultFilter });

      await userEvent.type(getSearchInput(), 'READ');

      expect(defaultFilter).toHaveBeenCalled();
      expect(screen.getByTestId('item-7')).toBeInTheDocument();
      expect(screen.queryByTestId('item-1')).not.toBeInTheDocument();
    });

    it('should reset the search query after the dropdown closes', async () => {
      const onInputChange = vi.fn();

      renderSearchable({ onInputChange });

      await userEvent.type(getSearchInput(), 'http');
      await userEvent.click(screen.getByTestId('item-2'));

      // closing clears the query and notifies via onInputChange
      expect(onInputChange).toHaveBeenLastCalledWith('');

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('');
      expect(screen.getByTestId('item-7')).toBeInTheDocument();
    });

    it('should reset controlled inputValue and call onInputChange after the dropdown closes', async () => {
      const onInputChange = vi.fn();

      function ControlledTreeSelect() {
        const [inputValue, setInputValue] = useState('http');

        return (
          <TreeSelectFixture
            defaultOpen
            isSearchable
            inputValue={inputValue}
            onInputChange={(next) => {
              onInputChange(next);
              setInputValue(next);
            }}
          />
        );
      }

      render(<ControlledTreeSelect />);

      expect(getSearchInput()).toHaveValue('http');
      expect(screen.queryByTestId('item-7')).not.toBeInTheDocument();

      await userEvent.click(screen.getByTestId('item-2'));

      await waitFor(() => {
        expect(onInputChange).toHaveBeenCalledExactlyOnceWith('');
      });

      await waitFor(() => expect(queryPopover()).not.toBeInTheDocument());

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('');
      expect(screen.getByTestId('item-7')).toBeInTheDocument();
    });

    it('should preserve controlled inputValue before the first open', async () => {
      const onInputChange = vi.fn();

      renderTreeSelect({
        isSearchable: true,
        inputValue: 'http',
        onInputChange,
      });

      expect(onInputChange).not.toHaveBeenCalled();

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('http');
      expect(screen.queryByTestId('item-7')).not.toBeInTheDocument();
    });

    it('should not call onInputChange on close when isSearchable is false', async () => {
      const onInputChange = vi.fn();

      renderTreeSelect({
        defaultOpen: true,
        isSearchable: false,
        inputValue: 'http',
        onInputChange,
      });

      await userEvent.click(screen.getByTestId('item-7'));

      expect(onInputChange).not.toHaveBeenCalled();
    });

    it('should not overwrite a controlled inputValue set in onOpenChange(false)', async () => {
      const onInputChange = vi.fn();

      function ControlledNextQuery() {
        const [inputValue, setInputValue] = useState('');

        return (
          <TreeSelectFixture
            defaultOpen
            isSearchable
            inputValue={inputValue}
            onInputChange={(next) => {
              onInputChange(next);
              setInputValue(next);
            }}
            onOpenChange={(isOpen) => {
              if (!isOpen) setInputValue('http');
            }}
          />
        );
      }

      render(<ControlledNextQuery />);

      await userEvent.click(screen.getByTestId('item-7'));

      await waitFor(() => expect(queryPopover()).not.toBeInTheDocument());

      expect(onInputChange).not.toHaveBeenCalledWith('');

      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('http');
      expect(screen.queryByTestId('item-7')).not.toBeInTheDocument();
    });

    it('should reset uncontrolled query even if isSearchable is disabled as the dropdown closes', async () => {
      function DisablingSearchOnSelect() {
        const [isSearchable, setIsSearchable] = useState(true);

        return (
          <>
            <button
              data-testid="enable-search"
              type="button"
              onClick={() => setIsSearchable(true)}
            >
              Enable search
            </button>
            <TreeSelectFixture
              defaultOpen
              isSearchable={isSearchable}
              onChange={() => setIsSearchable(false)}
            />
          </>
        );
      }

      render(<DisablingSearchOnSelect />);

      await userEvent.type(getSearchInput(), 'http');
      expect(screen.queryByTestId('item-7')).not.toBeInTheDocument();

      await userEvent.click(screen.getByTestId('item-2'));
      await waitFor(() => expect(queryPopover()).not.toBeInTheDocument());

      await userEvent.click(screen.getByTestId('enable-search'));
      await userEvent.click(getControl());

      expect(getSearchInput()).toHaveValue('');
      expect(screen.getByTestId('item-7')).toBeInTheDocument();
    });
  });

  describe('dependencies', () => {
    const propsWithSuffix = (suffix: string) => ({
      suffix,
      dependencies: [suffix],
      defaultExpandedKeys: [1],
      defaultOpen: true,
    });

    it('should re-render the items when a dependency changes', () => {
      const { rerender } = renderTreeSelect(propsWithSuffix('-a'));

      expect(screen.getByTestId('item-7')).toHaveTextContent('README.md-a');
      expect(screen.getByTestId('item-2')).toHaveTextContent('Http-a');

      rerender(<TreeSelectFixture {...propsWithSuffix('-b')} />);

      expect(screen.getByTestId('item-7')).toHaveTextContent('README.md-b');
      expect(screen.getByTestId('item-2')).toHaveTextContent('Http-b');
    });
  });

  describe('search highlight', () => {
    const getMarkTexts = (element: HTMLElement) =>
      Array.from(element.querySelectorAll('mark')).map(
        (mark) => mark.textContent
      );

    it('should highlight matches automatically and leave non-matching ancestors unmarked', async () => {
      renderTreeSelect({ isSearchable: true, defaultOpen: true });

      const searchInput = screen.getByRole('searchbox', { name: 'Search' });

      expect(getMarkTexts(screen.getByTestId('item-7'))).toEqual([]);

      await userEvent.type(searchInput, 'http');

      // "app" is kept visible as ancestor of "Http" but does not match "http".
      expect(getMarkTexts(screen.getByTestId('item-1'))).toEqual([]);
      expect(getMarkTexts(screen.getByTestId('item-2'))).toEqual(['Http']);

      await userEvent.clear(searchInput);

      expect(getMarkTexts(screen.getByTestId('item-7'))).toEqual([]);
    });

    it('should highlight matches inside Tree.ItemContentText and render-prop fragments', async () => {
      render(
        <Provider>
          <TreeSelect label="Files" isSearchable defaultOpen>
            <Tree.Item id={1} textValue="app.js" data-testid="tree-text">
              <Tree.ItemContent>
                <Tree.ItemContentText>app.js</Tree.ItemContentText>
              </Tree.ItemContent>
            </Tree.Item>
            <Tree.Item id={2} textValue="app.ts" data-testid="tree-fragment">
              <Tree.ItemContent>
                {() => (
                  <>
                    <span data-testid="icon" />
                    {'app.ts'}
                  </>
                )}
              </Tree.ItemContent>
            </Tree.Item>
          </TreeSelect>
        </Provider>
      );

      await userEvent.type(
        screen.getByRole('searchbox', { name: 'Search' }),
        'app'
      );

      expect(getMarkTexts(screen.getByTestId('tree-text'))).toEqual(['app']);

      expect(getMarkTexts(screen.getByTestId('tree-fragment'))).toEqual([
        'app',
      ]);
    });

    it('should not highlight when disableHighlight is true', async () => {
      renderTreeSelect({
        isSearchable: true,
        defaultOpen: true,
        disableHighlight: true,
      });

      await userEvent.type(
        screen.getByRole('searchbox', { name: 'Search' }),
        'http'
      );

      expect(getMarkTexts(screen.getByTestId('item-2'))).toEqual([]);
    });

    it('should preserve manual Highlight variant without double-wrapping', async () => {
      render(
        <Provider>
          <TreeSelect label="Files" isSearchable defaultOpen>
            <Tree.Item id={1} textValue="README.md" data-testid="tree-manual">
              <Tree.ItemContent>
                <Tree.ItemContentText>
                  <Highlight variant="bold" text="README.md" />
                </Tree.ItemContentText>
              </Tree.ItemContent>
            </Tree.Item>
          </TreeSelect>
        </Provider>
      );

      await userEvent.type(
        screen.getByRole('searchbox', { name: 'Search' }),
        'read'
      );

      const item = screen.getByTestId('tree-manual');

      expect(item.querySelector('[data-variant="bold"]')).not.toBeNull();
      expect(item.querySelector('[data-variant="background"]')).toBeNull();

      expect(getMarkTexts(item)).toEqual(['READ']);
    });

    it('should keep manual Highlight working from context when disableHighlight is true', async () => {
      render(
        <Provider>
          <TreeSelect label="Files" isSearchable defaultOpen disableHighlight>
            <Tree.Item id={1} textValue="README.md" data-testid="tree-manual">
              <Tree.ItemContent>
                <Tree.ItemContentText>
                  <Highlight variant="bold" text="README.md" />
                </Tree.ItemContentText>
              </Tree.ItemContent>
            </Tree.Item>
            <Tree.Item id={2} textValue="README.txt" data-testid="tree-plain">
              <Tree.ItemContent>README.txt</Tree.ItemContent>
            </Tree.Item>
          </TreeSelect>
        </Provider>
      );

      await userEvent.type(
        screen.getByRole('searchbox', { name: 'Search' }),
        'read'
      );

      expect(getMarkTexts(screen.getByTestId('tree-manual'))).toEqual(['READ']);
      expect(getMarkTexts(screen.getByTestId('tree-plain'))).toEqual([]);
    });

    it('should not highlight an ancestor kept only for context when custom filter rejects it', async () => {
      const prefixFilter = (textValue: string, inputValue: string) =>
        textValue.toLowerCase().startsWith(inputValue.toLowerCase());

      render(
        <Provider>
          <TreeSelect
            label="Reports"
            isSearchable
            defaultOpen
            defaultFilter={prefixFilter}
          >
            <Tree.Item
              id={1}
              textValue="Old Reports"
              data-testid="ancestor-item"
            >
              <Tree.ItemContent>
                <Tree.ItemContentText>Old Reports</Tree.ItemContentText>
              </Tree.ItemContent>
              <Tree.Item
                id={2}
                textValue="Reports 2026"
                data-testid="child-item"
              >
                <Tree.ItemContent>
                  <Tree.ItemContentText>Reports 2026</Tree.ItemContentText>
                </Tree.ItemContent>
              </Tree.Item>
            </Tree.Item>
          </TreeSelect>
        </Provider>
      );

      await userEvent.type(
        screen.getByRole('searchbox', { name: 'Search' }),
        'reports'
      );

      expect(getMarkTexts(screen.getByTestId('ancestor-item'))).toEqual([]);

      expect(getMarkTexts(screen.getByTestId('child-item'))).toEqual([
        'Reports',
      ]);
    });
  });
});
