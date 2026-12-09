import { createRef, type ReactNode } from 'react';

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { List } from '../List';
import { Provider } from '../Provider';

import {
  ClampedList,
  type ClampedListProps,
  type ClampedListState,
} from './index';

type Item = {
  id: number;
  name: string;
};

const createItems = (length: number): Item[] =>
  Array.from({ length }, (_, index) => ({
    id: index + 1,
    name: `Item ${index + 1}`,
  }));

function renderItems({
  visibleItems,
  hiddenItemCount,
  isExpanded,
}: ClampedListState<Item>): ReactNode {
  return (
    <ul
      data-testid="items"
      data-hidden-count={hiddenItemCount}
      data-expanded={isExpanded}
    >
      {visibleItems.map((item) => (
        <li key={item.id}>{item.name}</li>
      ))}
    </ul>
  );
}

const getRenderedItems = () =>
  within(screen.getByTestId('items')).getAllByRole('listitem');

describe('ClampedList', () => {
  it('renders the default collapsed state and accessible trigger', () => {
    render(<ClampedList items={createItems(17)}>{renderItems}</ClampedList>);

    const content = screen.getByRole('group');
    const trigger = screen.getByRole('button', { name: 'Show 7 more' });

    expect(getRenderedItems()).toHaveLength(10);

    expect(screen.getByTestId('items')).toHaveAttribute(
      'data-hidden-count',
      '7'
    );

    expect(screen.getByTestId('items')).toHaveAttribute(
      'data-expanded',
      'false'
    );

    expect(content.id).not.toBe('');
    expect(trigger).toHaveAttribute('type', 'button');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-controls', content.id);
    expect(content).not.toContainElement(trigger);

    expect(trigger.querySelector('svg')?.parentElement).toHaveAttribute(
      'aria-hidden',
      'true'
    );
  });

  it('renders a trigger when the hidden count equals the threshold', () => {
    render(<ClampedList items={createItems(16)}>{renderItems}</ClampedList>);

    expect(
      screen.getByRole('button', { name: 'Show 6 more' })
    ).toBeInTheDocument();

    expect(getRenderedItems()).toHaveLength(10);
  });

  it('renders all items without a trigger below the threshold', () => {
    render(<ClampedList items={createItems(15)}>{renderItems}</ClampedList>);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(getRenderedItems()).toHaveLength(15);

    expect(screen.getByTestId('items')).toHaveAttribute(
      'data-hidden-count',
      '5'
    );

    expect(screen.getByTestId('items')).toHaveAttribute(
      'data-expanded',
      'true'
    );
  });

  it('renders an empty collection as expanded without a trigger', () => {
    render(<ClampedList items={[]}>{renderItems}</ClampedList>);

    expect(screen.getByTestId('items')).toBeEmptyDOMElement();

    expect(screen.getByTestId('items')).toHaveAttribute(
      'data-hidden-count',
      '0'
    );

    expect(screen.getByTestId('items')).toHaveAttribute(
      'data-expanded',
      'true'
    );

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('supports custom counts and non-array iterables', () => {
    const items = new Set(createItems(8));

    render(
      <ClampedList items={items} collapsedVisibleCount={3} hiddenThreshold={5}>
        {renderItems}
      </ClampedList>
    );

    expect(getRenderedItems()).toHaveLength(3);

    expect(
      screen.getByRole('button', { name: 'Show 5 more' })
    ).toBeInTheDocument();
  });

  it('normalizes invalid visibility counts', () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { rerender } = render(
      <ClampedList
        items={createItems(8)}
        collapsedVisibleCount={-2}
        hiddenThreshold={0}
      >
        {renderItems}
      </ClampedList>
    );

    expect(
      within(screen.getByTestId('items')).queryAllByRole('listitem')
    ).toHaveLength(0);

    expect(
      screen.getByRole('button', { name: 'Show 8 more' })
    ).toBeInTheDocument();

    expect(consoleWarn).toHaveBeenCalledWith(
      '[koobiq] ClampedList: the "collapsedVisibleCount" prop must be a non-negative integer. The received value was normalized.'
    );

    expect(consoleWarn).toHaveBeenCalledWith(
      '[koobiq] ClampedList: the "hiddenThreshold" prop must be a positive integer. The received value was normalized.'
    );

    rerender(
      <ClampedList
        items={createItems(10)}
        collapsedVisibleCount={3.9}
        hiddenThreshold={2.9}
      >
        {renderItems}
      </ClampedList>
    );

    expect(getRenderedItems()).toHaveLength(3);

    expect(
      screen.getByRole('button', { name: 'Show 7 more' })
    ).toBeInTheDocument();

    rerender(
      <ClampedList
        items={createItems(10)}
        collapsedVisibleCount={10}
        hiddenThreshold={0}
      >
        {renderItems}
      </ClampedList>
    );

    expect(getRenderedItems()).toHaveLength(10);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    rerender(
      <ClampedList
        items={createItems(17)}
        collapsedVisibleCount={Number.POSITIVE_INFINITY}
        hiddenThreshold={Number.POSITIVE_INFINITY}
      >
        {renderItems}
      </ClampedList>
    );

    expect(getRenderedItems()).toHaveLength(10);

    expect(
      screen.getByRole('button', { name: 'Show 7 more' })
    ).toBeInTheDocument();

    consoleWarn.mockRestore();
  });

  it('keeps a one-shot iterable materialized while toggling', async () => {
    function* generateItems() {
      yield* createItems(17);
    }

    const user = userEvent.setup();

    render(<ClampedList items={generateItems()}>{renderItems}</ClampedList>);

    await user.click(screen.getByRole('button', { name: 'Show 7 more' }));

    expect(getRenderedItems()).toHaveLength(17);

    expect(
      screen.getByRole('button', { name: 'Collapse' })
    ).toBeInTheDocument();
  });

  it('supports defaultExpanded and uncontrolled keyboard toggling', async () => {
    const onExpandedChange = vi.fn();
    const user = userEvent.setup();

    render(
      <ClampedList
        items={createItems(17)}
        defaultExpanded
        onExpandedChange={onExpandedChange}
      >
        {renderItems}
      </ClampedList>
    );

    const trigger = screen.getByRole('button', { name: 'Collapse' });

    expect(getRenderedItems()).toHaveLength(17);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    act(() => trigger.focus());

    await user.keyboard('{Enter}');

    expect(getRenderedItems()).toHaveLength(10);

    expect(screen.getByRole('button', { name: 'Show 7 more' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    await user.keyboard(' ');

    expect(getRenderedItems()).toHaveLength(17);

    expect(onExpandedChange.mock.calls.map(([value]) => value)).toEqual([
      false,
      true,
    ]);
  });

  it('supports controlled expansion', async () => {
    const onExpandedChange = vi.fn();
    const user = userEvent.setup();
    const items = createItems(17);

    const { rerender } = render(
      <ClampedList
        items={items}
        isExpanded={false}
        onExpandedChange={onExpandedChange}
      >
        {renderItems}
      </ClampedList>
    );

    await user.click(screen.getByRole('button', { name: 'Show 7 more' }));

    expect(onExpandedChange).toHaveBeenCalledWith(true);
    expect(getRenderedItems()).toHaveLength(10);

    expect(screen.getByRole('button', { name: 'Show 7 more' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    rerender(
      <ClampedList items={items} isExpanded onExpandedChange={onExpandedChange}>
        {renderItems}
      </ClampedList>
    );

    expect(getRenderedItems()).toHaveLength(17);

    expect(screen.getByRole('button', { name: 'Collapse' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    expect(onExpandedChange).toHaveBeenCalledTimes(1);
  });

  it('preserves the expansion preference while the trigger is unnecessary', async () => {
    const user = userEvent.setup();
    const expandedItems = createItems(17);

    const { rerender } = render(
      <ClampedList items={expandedItems}>{renderItems}</ClampedList>
    );

    await user.click(screen.getByRole('button', { name: 'Show 7 more' }));

    rerender(<ClampedList items={createItems(12)}>{renderItems}</ClampedList>);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(getRenderedItems()).toHaveLength(12);

    rerender(<ClampedList items={expandedItems}>{renderItems}</ClampedList>);

    expect(getRenderedItems()).toHaveLength(17);

    expect(
      screen.getByRole('button', { name: 'Collapse' })
    ).toBeInTheDocument();
  });

  it('supports custom toggle labels', async () => {
    const user = userEvent.setup();

    render(
      <ClampedList
        items={createItems(17)}
        moreText={<span>Reveal all items</span>}
        lessText={<span>Hide extra items</span>}
      >
        {renderItems}
      </ClampedList>
    );

    await user.click(screen.getByRole('button', { name: 'Reveal all items' }));

    expect(
      screen.getByRole('button', { name: 'Hide extra items' })
    ).toBeInTheDocument();
  });

  it('supports hiding the toggle icon', () => {
    render(
      <ClampedList
        items={createItems(17)}
        slotProps={{ toggle: { icon: null } }}
      >
        {renderItems}
      </ClampedList>
    );

    expect(
      screen.getByRole('button', { name: 'Show 7 more' }).querySelector('svg')
    ).not.toBeInTheDocument();
  });

  it('supports a custom toggle icon', async () => {
    const user = userEvent.setup();

    const toggleIcon = vi.fn((isExpanded: boolean) => (
      <span data-testid="toggle-icon">{isExpanded ? 'Up' : 'Down'}</span>
    ));

    render(
      <ClampedList
        items={createItems(17)}
        slotProps={{ toggle: { icon: toggleIcon } }}
      >
        {renderItems}
      </ClampedList>
    );

    expect(screen.getByTestId('toggle-icon')).toHaveTextContent('Down');

    expect(screen.getByTestId('toggle-icon').parentElement).toHaveAttribute(
      'aria-hidden',
      'true'
    );

    await user.click(screen.getByRole('button', { name: 'Show 7 more' }));

    expect(screen.getByTestId('toggle-icon')).toHaveTextContent('Up');
    expect(toggleIcon).toHaveBeenLastCalledWith(true);
  });

  it('supports customizing the content and toggle slots', async () => {
    const contentRef = createRef<HTMLDivElement>();
    const toggleRef = createRef<HTMLButtonElement>();
    const onContentClick = vi.fn();
    const onTogglePress = vi.fn();
    const user = userEvent.setup();

    render(
      <ClampedList
        items={createItems(17)}
        moreText="Show custom list"
        lessText="Collapse custom list"
        slotProps={{
          content: {
            id: 'custom-content',
            ref: contentRef,
            className: 'custom-content',
            style: { color: 'red' },
            'data-testid': 'custom-content',
            onClick: onContentClick,
          },
          toggle: {
            ref: toggleRef,
            className: 'custom-toggle',
            style: { inlineSize: '100%' },
            'data-testid': 'custom-toggle',
            onPress: onTogglePress,
          },
        }}
      >
        {renderItems}
      </ClampedList>
    );

    const content = screen.getByRole('group');
    const toggle = screen.getByRole('button', { name: 'Show custom list' });

    expect(contentRef.current).toBe(content);
    expect(content).toHaveAttribute('id', 'custom-content');
    expect(content).toHaveClass('custom-content');
    expect(content.style.color).toBe('red');
    expect(content).toHaveAttribute('data-testid', 'custom-content');

    expect(toggleRef.current).toBe(toggle);
    expect(toggle).toHaveAttribute('type', 'button');
    expect(toggle).toHaveAttribute('aria-controls', 'custom-content');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveClass('custom-toggle');
    expect(toggle).toHaveStyle({ inlineSize: '100%' });
    expect(toggle).toHaveAttribute('data-testid', 'custom-toggle');

    fireEvent.click(content);
    expect(onContentClick).toHaveBeenCalledTimes(1);

    await user.click(toggle);

    expect(getRenderedItems()).toHaveLength(17);
    expect(onTogglePress).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('button', { name: 'Collapse custom list' })
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('protects managed toggle ARIA attributes from slot overrides', () => {
    type ToggleSlotProps = NonNullable<
      NonNullable<ClampedListProps<Item>['slotProps']>['toggle']
    >;

    const unsafeToggleProps = {
      'aria-controls': 'wrong-content',
      'aria-expanded': true,
    } as unknown as ToggleSlotProps;

    render(
      <ClampedList
        items={createItems(17)}
        slotProps={{ toggle: unsafeToggleProps }}
      >
        {renderItems}
      </ClampedList>
    );

    const content = screen.getByRole('group');
    const toggle = screen.getByRole('button', { name: 'Show 7 more' });

    expect(toggle).toHaveAttribute('aria-controls', content.id);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('uses localized trigger content', () => {
    render(
      <Provider locale="ru-RU">
        <ClampedList items={createItems(17)}>{renderItems}</ClampedList>
      </Provider>
    );

    expect(
      screen.getByRole('button', { name: 'Показать ещё 7' })
    ).toBeInTheDocument();
  });

  it('renders the trigger outside a nested Koobiq List', async () => {
    const user = userEvent.setup();
    const items = createItems(17);

    render(
      <ClampedList items={items}>
        {({ visibleItems }) => (
          <List aria-label="Items" items={visibleItems} selectionMode="none">
            {(item) => <List.Item>{item.name}</List.Item>}
          </List>
        )}
      </ClampedList>
    );

    const content = screen.getByRole('group');
    const listbox = screen.getByRole('listbox', { name: 'Items' });
    const trigger = screen.getByRole('button', { name: 'Show 7 more' });

    expect(within(listbox).getAllByRole('option')).toHaveLength(10);
    expect(content).toContainElement(listbox);
    expect(content).not.toContainElement(trigger);
    expect(listbox).not.toContainElement(trigger);

    await user.click(trigger);

    expect(within(listbox).getAllByRole('option')).toHaveLength(17);
  });

  describe('overflow-based collapse', () => {
    const emptyRect = (): DOMRect =>
      ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    const sizedRect = (width: number, height = 24): DOMRect =>
      ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: width,
        bottom: height,
        width,
        height,
        toJSON: () => ({}),
      }) as DOMRect;

    const stubOverflowLayout = ({
      hostWidth,
      itemWidth,
      triggerWidth,
    }: {
      hostWidth: number;
      itemWidth: number;
      triggerWidth: number;
    }) => {
      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function mockRect(this: HTMLElement) {
        if (this.hidden) return emptyRect();

        if (this.getAttribute('role') === 'group') {
          return sizedRect(hostWidth);
        }

        if (this.tagName === 'BUTTON') {
          return sizedRect(triggerWidth);
        }

        if (this.getAttribute('data-slot') === 'item') {
          return sizedRect(itemWidth);
        }

        return emptyRect();
      });
    };

    const renderAllItems = (items: Item[]) => {
      function RenderOverflowItems({
        hiddenItemCount,
        isExpanded,
        visibleMap,
      }: ClampedListState<Item>) {
        return (
          <>
            {items.map((item, index) => (
              <ClampedList.Item key={item.id} id={index}>
                {item.name}
              </ClampedList.Item>
            ))}
            <span
              data-testid="items"
              data-hidden-count={hiddenItemCount}
              data-expanded={isExpanded}
              data-visible-map={visibleMap.join(',')}
            />
          </>
        );
      }

      return RenderOverflowItems;
    };

    const getOverflowItems = () =>
      [...document.querySelectorAll('[data-slot="item"]')] as HTMLElement[];

    const getVisibleOverflowItems = () =>
      getOverflowItems().filter((element) => !element.hidden);

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('uses the count fallback before a bound size is available', () => {
      const items = createItems(17);

      render(
        <ClampedList items={items} mode="overflow">
          {renderAllItems(items)}
        </ClampedList>
      );

      const content = screen.getByRole('group');
      const trigger = screen.getByRole('button', { name: 'Show 7 more' });

      expect(getVisibleOverflowItems()).toHaveLength(10);
      expect(content).toContainElement(trigger);

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '7'
      );

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-expanded',
        'false'
      );
    });

    it('hides items from the end until the remainder and trigger fit', () => {
      stubOverflowLayout({ hostWidth: 360, itemWidth: 50, triggerWidth: 80 });

      const items = createItems(17);

      render(
        <ClampedList items={items} mode="overflow">
          {renderAllItems(items)}
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(5);

      expect(
        screen.getByRole('button', { name: 'Show 12 more' })
      ).toBeInTheDocument();

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '12'
      );

      expect(screen.getByRole('group')).toContainElement(
        screen.getByRole('button', { name: 'Show 12 more' })
      );
    });

    it('shows every item when the measured hidden set is below the threshold', () => {
      stubOverflowLayout({ hostWidth: 800, itemWidth: 50, triggerWidth: 80 });

      const items = createItems(17);

      render(
        <ClampedList items={items} mode="overflow">
          {renderAllItems(items)}
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(17);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '0'
      );

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-expanded',
        'true'
      );
    });

    it('falls back to count and warns once when Item ids are missing', () => {
      const consoleWarn = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => {});

      const items = createItems(17);

      const { rerender } = render(
        <ClampedList items={items} mode="overflow">
          {renderItems}
        </ClampedList>
      );

      expect(getRenderedItems()).toHaveLength(10);

      expect(
        screen.getByRole('button', { name: 'Show 7 more' })
      ).toBeInTheDocument();

      expect(consoleWarn).toHaveBeenCalledTimes(1);

      expect(consoleWarn).toHaveBeenCalledWith(
        '[koobiq] ClampedList: overflow mode requires one ClampedList.Item per item, with unique indices from 0 to items.length - 1. Count-based collapse is used instead: it hides only ClampedList.Item elements, so render visibleItems for anything else.'
      );

      rerender(
        <ClampedList items={items} mode="overflow">
          {renderItems}
        </ClampedList>
      );

      expect(consoleWarn).toHaveBeenCalledTimes(1);

      consoleWarn.mockRestore();
    });

    it('falls back to count and warns once when Item ids are duplicated', () => {
      const consoleWarn = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => {});

      const items = createItems(17);

      render(
        <ClampedList items={items} mode="overflow">
          {({ hiddenItemCount, isExpanded, visibleMap }) => (
            <>
              {items.map((item) => (
                <ClampedList.Item key={item.id} id={0}>
                  {item.name}
                </ClampedList.Item>
              ))}
              <span
                data-testid="items"
                data-hidden-count={hiddenItemCount}
                data-expanded={isExpanded}
                data-visible-map={visibleMap.join(',')}
              />
            </>
          )}
        </ClampedList>
      );

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '7'
      );

      expect(
        screen.getByRole('button', { name: 'Show 7 more' })
      ).toBeInTheDocument();

      expect(getVisibleOverflowItems()).toHaveLength(10);

      expect(consoleWarn).toHaveBeenCalledTimes(1);

      consoleWarn.mockRestore();
    });

    it('follows the page order in the fallback when an item is inserted', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});

      const renderByItemId = (list: Item[]) =>
        function RenderByItemId({ hiddenItemCount }: ClampedListState<Item>) {
          return (
            <>
              {list.map((item) => (
                <ClampedList.Item key={item.id} id={item.id}>
                  {item.name}
                </ClampedList.Item>
              ))}
              <span data-testid="items" data-hidden-count={hiddenItemCount} />
            </>
          );
        };

      const items = createItems(17);

      const { rerender } = render(
        <ClampedList items={items} mode="overflow">
          {renderByItemId(items)}
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(10);

      const prepended = [{ id: 100, name: 'Item 100' }, ...items];

      rerender(
        <ClampedList items={prepended} mode="overflow">
          {renderByItemId(prepended)}
        </ClampedList>
      );

      expect(
        getVisibleOverflowItems().map((element) => element.textContent)
      ).toEqual(prepended.slice(0, 10).map((item) => item.name));

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '8'
      );
    });

    it('restores count visibility when mode switches back to count', () => {
      stubOverflowLayout({ hostWidth: 360, itemWidth: 50, triggerWidth: 80 });

      const items = createItems(17);

      const { rerender } = render(
        <ClampedList items={items} mode="overflow">
          {renderAllItems(items)}
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(5);

      rerender(
        <ClampedList items={items} mode="count">
          {renderItems}
        </ClampedList>
      );

      expect(getRenderedItems()).toHaveLength(10);

      expect(
        screen.getByRole('button', { name: 'Show 7 more' })
      ).toBeInTheDocument();

      expect(screen.getByRole('group')).not.toContainElement(
        screen.getByRole('button', { name: 'Show 7 more' })
      );
    });

    it('keeps the last collapsed measurement so the toggle survives expansion', async () => {
      stubOverflowLayout({ hostWidth: 360, itemWidth: 50, triggerWidth: 80 });

      const items = createItems(17);
      const user = userEvent.setup();

      render(
        <ClampedList items={items} mode="overflow">
          {renderAllItems(items)}
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(5);

      await user.click(screen.getByRole('button', { name: 'Show 12 more' }));

      expect(getVisibleOverflowItems()).toHaveLength(17);

      expect(
        screen.getByRole('button', { name: 'Collapse' })
      ).toBeInTheDocument();

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '12'
      );

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-expanded',
        'true'
      );
    });

    it('measures a list that starts expanded when its items do not fit', () => {
      stubOverflowLayout({ hostWidth: 150, itemWidth: 50, triggerWidth: 80 });

      const items = createItems(12);

      render(
        <ClampedList items={items} mode="overflow" defaultExpanded>
          {renderAllItems(items)}
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(12);

      expect(
        screen.getByRole('button', { name: 'Collapse' })
      ).toBeInTheDocument();

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '11'
      );
    });

    it('keeps the count fallback for a list that starts expanded and fits', () => {
      stubOverflowLayout({ hostWidth: 1000, itemWidth: 50, triggerWidth: 80 });

      const items = createItems(17);

      render(
        <ClampedList items={items} mode="overflow" defaultExpanded>
          {renderAllItems(items)}
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(17);

      expect(
        screen.getByRole('button', { name: 'Collapse' })
      ).toBeInTheDocument();

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '7'
      );
    });

    it('measures again when items change while expanded', () => {
      stubOverflowLayout({ hostWidth: 150, itemWidth: 50, triggerWidth: 80 });

      const items = createItems(12);

      const { rerender } = render(
        <ClampedList items={items} mode="overflow" defaultExpanded>
          {renderAllItems(items)}
        </ClampedList>
      );

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '11'
      );

      const moreItems = createItems(30);

      rerender(
        <ClampedList items={moreItems} mode="overflow" defaultExpanded>
          {renderAllItems(moreItems)}
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(30);

      expect(screen.getByTestId('items')).toHaveAttribute(
        'data-hidden-count',
        '29'
      );
    });

    it('accepts an inline callback ref on Item without re-registering', () => {
      stubOverflowLayout({ hostWidth: 360, itemWidth: 50, triggerWidth: 80 });

      const items = createItems(17);
      const refs: Array<HTMLSpanElement | null> = [];

      render(
        <ClampedList items={items} mode="overflow">
          {() =>
            items.map((item, index) => (
              <ClampedList.Item
                key={item.id}
                id={index}
                ref={(element) => {
                  refs[index] = element;
                }}
              >
                {item.name}
              </ClampedList.Item>
            ))
          }
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(5);
      expect(refs[0]).toBe(getOverflowItems()[0]);
    });

    it('keeps render-prop className and style of the toggle', () => {
      stubOverflowLayout({ hostWidth: 360, itemWidth: 50, triggerWidth: 80 });

      const items = createItems(17);

      render(
        <ClampedList
          items={items}
          mode="overflow"
          slotProps={{
            toggle: {
              className: () => 'custom-toggle',
              style: () => ({ color: 'red' }),
            },
          }}
        >
          {renderAllItems(items)}
        </ClampedList>
      );

      const trigger = screen.getByRole('button', { name: 'Show 12 more' });

      expect(trigger).toHaveClass('custom-toggle');
      expect(trigger).toHaveStyle({ color: 'rgb(255, 0, 0)' });
    });

    it('measures items nested in a wrapper one by one', () => {
      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function mockRect(this: HTMLElement) {
        if (this.hidden) return emptyRect();

        if (this.getAttribute('role') === 'group') return sizedRect(360);

        if (this.tagName === 'BUTTON') return sizedRect(80);

        if (this.getAttribute('data-testid') === 'wrapper') {
          const visible = [...this.children].filter(
            (child) => !(child as HTMLElement).hidden
          );

          return sizedRect(visible.length * 50);
        }

        if (this.getAttribute('data-slot') === 'item') return sizedRect(50);

        return emptyRect();
      });

      const items = createItems(17);

      render(
        <ClampedList items={items} mode="overflow">
          {() => (
            <span data-testid="wrapper">
              {items.map((item, index) => (
                <ClampedList.Item key={item.id} id={index}>
                  {item.name}
                </ClampedList.Item>
              ))}
            </span>
          )}
        </ClampedList>
      );

      expect(getVisibleOverflowItems()).toHaveLength(5);

      expect(
        screen.getByRole('button', { name: 'Show 12 more' })
      ).toBeInTheDocument();
    });
  });
});
