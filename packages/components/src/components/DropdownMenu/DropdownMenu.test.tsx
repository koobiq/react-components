import { createRef, useState } from 'react';

import { once } from '@koobiq/logger';
import {
  OverlayTriggerStateContext,
  useOverlayTriggerState,
} from '@koobiq/react-primitives';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import { Divider } from '../Divider';
import { Highlight } from '../Highlight';
import { List } from '../List';
import { SearchInput } from '../SearchInput';

import {
  DropdownMenu,
  dropdownMenuPropTrigger,
  type DropdownMenuContentProps,
  type DropdownMenuPopoverProps,
  type DropdownMenuProps,
} from './index.js';

const onAction = vi.fn();
const onOpenChange = vi.fn();
const onSelectionChange = vi.fn();
const onInputChange = vi.fn();

const getControl = () => screen.getByTestId('control');
const getMenu = () => screen.getByRole('menu');
const queryMenu = () => screen.queryByRole('menu');
const getItems = () => screen.getAllByRole('menuitem');

const open = async () => {
  await userEvent.click(getControl());
  await screen.findByRole('menu');
};

type FixtureProps = {
  contentProps?: Omit<DropdownMenuContentProps, 'children'>;
  popoverProps?: Omit<DropdownMenuPopoverProps, 'children'>;
  rootProps?: Omit<DropdownMenuProps, 'children'>;
};

function Fixture({ contentProps, popoverProps, rootProps }: FixtureProps = {}) {
  return (
    <DropdownMenu onOpenChange={onOpenChange} {...rootProps}>
      <Button data-testid="control">Actions</Button>
      <DropdownMenu.Popover data-testid="popover" {...popoverProps}>
        <DropdownMenu.Content onAction={onAction} {...contentProps}>
          <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
          <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
          <DropdownMenu.Item id="delete">Delete</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Popover>
    </DropdownMenu>
  );
}

describe('DropdownMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('rendering', () => {
    it('should not render the menu until the trigger is pressed', () => {
      render(<Fixture />);

      expect(queryMenu()).not.toBeInTheDocument();
    });

    it('marks the trigger with aria-expanded while open', async () => {
      render(<Fixture />);

      expect(getControl()).toHaveAttribute('aria-expanded', 'false');

      await open();

      expect(getControl()).toHaveAttribute('aria-expanded', 'true');
    });

    it('should open on trigger press and render a menu', async () => {
      render(<Fixture />);
      await open();

      expect(getMenu()).toBeInTheDocument();
    });

    it('should render every item as a menuitem', async () => {
      render(<Fixture />);
      await open();

      expect(getItems()).toHaveLength(3);
      expect(getItems()[0]).toHaveTextContent('Copy');
    });

    it('should forward a ref to the popover element', async () => {
      const ref = createRef<HTMLDivElement>();

      render(<Fixture popoverProps={{ ref }} />);
      await open();

      expect(ref.current).toBeInstanceOf(HTMLElement);
      expect(ref.current).toContainElement(getMenu());
    });

    it('should merge a custom className into the popover', async () => {
      render(<Fixture popoverProps={{ className: 'custom' }} />);
      await open();

      expect(screen.getByTestId('popover')).toHaveClass('custom');
    });

    it('should apply data-testid to the popover', async () => {
      render(<Fixture />);
      await open();

      expect(screen.getByTestId('popover')).toBeInTheDocument();
    });

    it('should warn when the popover is rendered on its own', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      once.clear();

      render(
        <DropdownMenu.Popover>
          <DropdownMenu.Content>
            <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Popover>
      );

      expect(queryMenu()).not.toBeInTheDocument();

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('DropdownMenu.Popover')
      );
    });
  });

  describe('open state', () => {
    it('should be open by default with defaultOpen', async () => {
      render(<Fixture rootProps={{ defaultOpen: true }} />);

      expect(await screen.findByRole('menu')).toBeInTheDocument();
    });

    it('should respect the controlled isOpen prop', async () => {
      render(<Fixture rootProps={{ isOpen: true }} />);

      expect(await screen.findByRole('menu')).toBeInTheDocument();
    });

    it('should stay closed when isOpen is false', async () => {
      render(<Fixture rootProps={{ isOpen: false }} />);
      await userEvent.click(getControl());

      expect(queryMenu()).not.toBeInTheDocument();
    });

    it('should call onOpenChange when opening and closing', async () => {
      render(<Fixture />);
      await open();

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenLastCalledWith(true);

      await userEvent.keyboard('{Escape}');

      expect(onOpenChange).toHaveBeenCalledTimes(2);
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });

    it('should close on Escape', async () => {
      render(<Fixture />);
      await open();
      await userEvent.keyboard('{Escape}');

      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());
    });

    it('should close on an outside press', async () => {
      render(
        <>
          <button data-testid="outside" type="button">
            outside
          </button>
          <Fixture />
        </>
      );

      await open();
      await userEvent.click(screen.getByTestId('outside'));

      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());
    });

    it.each(dropdownMenuPropTrigger)(
      'should open with the "%s" trigger',
      async (trigger) => {
        // jsdom has no PointerEvent and the long press behaviour dispatches
        // one. Stub it only here: with it defined, `usePress` switches to the
        // pointer event path for every interaction in the test.
        if (trigger === 'longPress' && !('PointerEvent' in window)) {
          vi.stubGlobal('PointerEvent', class extends Event {});
        }

        render(<Fixture rootProps={{ trigger }} />);

        if (trigger === 'longPress') {
          await userEvent.pointer({ keys: '[TouchA>]', target: getControl() });

          // The long press opens the menu on a timer, so React needs to flush
          // the resulting render before the pointer is released.
          await act(async () => {
            await new Promise((resolve) => {
              setTimeout(resolve, 600);
            });
          });

          await userEvent.pointer({ keys: '[/TouchA]', target: getControl() });
        } else {
          await userEvent.click(getControl());
        }

        expect(await screen.findByRole('menu')).toBeInTheDocument();
      }
    );
  });

  describe('keyboard navigation', () => {
    it('should focus the first item on ArrowDown from the trigger', async () => {
      render(<Fixture />);
      await userEvent.tab();
      await userEvent.keyboard('{ArrowDown}');

      expect(await screen.findByRole('menu')).toBeInTheDocument();
      expect(getItems()[0]).toHaveFocus();
    });

    it('should focus the last item on ArrowUp from the trigger', async () => {
      render(<Fixture />);
      await userEvent.tab();
      await userEvent.keyboard('{ArrowUp}');

      expect(await screen.findByRole('menu')).toBeInTheDocument();
      expect(getItems()[2]).toHaveFocus();
    });

    it('should move focus between items with the arrow keys', async () => {
      render(<Fixture />);
      await userEvent.tab();
      await userEvent.keyboard('{ArrowDown}{ArrowDown}');

      expect(getItems()[1]).toHaveFocus();
    });

    it('should skip disabled items during arrow navigation', async () => {
      render(<Fixture contentProps={{ disabledKeys: ['paste'] }} />);
      await userEvent.tab();
      await userEvent.keyboard('{ArrowDown}{ArrowDown}');

      expect(getItems()[2]).toHaveFocus();
    });

    it('should select the focused item on Enter and close the menu', async () => {
      render(<Fixture />);
      await userEvent.tab();
      await userEvent.keyboard('{ArrowDown}{Enter}');

      expect(onAction).toHaveBeenCalledWith('copy');
      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());
    });

    it('should support typeahead using textValue', async () => {
      render(<Fixture />);
      await open();
      await userEvent.keyboard('pas');

      expect(getItems()[1]).toHaveFocus();
    });
  });

  describe('actions and selection', () => {
    it('should call onAction with the item id', async () => {
      render(<Fixture />);
      await open();
      await userEvent.click(getItems()[1]!);

      expect(onAction).toHaveBeenCalledWith('paste');
    });

    it('should not call onAction for an item in disabledKeys', async () => {
      render(<Fixture contentProps={{ disabledKeys: ['paste'] }} />);
      await open();
      await userEvent.click(getItems()[1]!);

      expect(onAction).not.toHaveBeenCalled();
    });

    it('should not call onAction for an item with isDisabled', async () => {
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Content onAction={onAction}>
              <DropdownMenu.Item id="copy" isDisabled>
                Copy
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

      await open();
      await userEvent.click(getItems()[0]!);

      expect(onAction).not.toHaveBeenCalled();
    });

    it('should support single selection', async () => {
      render(
        <Fixture
          contentProps={{ selectionMode: 'single', onSelectionChange }}
        />
      );

      await open();

      await userEvent.click(
        screen.getByRole('menuitemradio', { name: 'Paste' })
      );

      expect(onSelectionChange).toHaveBeenCalledTimes(1);
      expect([...onSelectionChange.mock.calls[0]![0]]).toStrictEqual(['paste']);
    });

    it('should keep the menu open in multiple selection mode', async () => {
      render(
        <Fixture
          contentProps={{ selectionMode: 'multiple', onSelectionChange }}
        />
      );

      await open();

      await userEvent.click(
        screen.getByRole('menuitemcheckbox', { name: 'Copy' })
      );

      await userEvent.click(
        screen.getByRole('menuitemcheckbox', { name: 'Paste' })
      );

      expect(getMenu()).toBeInTheDocument();
      expect(onSelectionChange).toHaveBeenCalledTimes(2);
    });

    it('should mark the selected item with aria-checked', async () => {
      render(
        <Fixture
          contentProps={{
            selectionMode: 'single',
            defaultSelectedKeys: ['paste'],
          }}
        />
      );

      await open();

      expect(
        screen.getByRole('menuitemradio', { name: 'Paste' })
      ).toBeChecked();
    });

    it('should not close on select when shouldCloseOnSelect is false', async () => {
      render(<Fixture contentProps={{ shouldCloseOnSelect: false }} />);
      await open();
      await userEvent.click(getItems()[0]!);

      expect(onAction).toHaveBeenCalledWith('copy');
      expect(getMenu()).toBeInTheDocument();
    });

    it('should render items with href as links', async () => {
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Content>
              <DropdownMenu.Item href="https://koobiq.io" target="_blank">
                Koobiq
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

      await open();

      expect(getItems()[0]).toHaveAttribute('href', 'https://koobiq.io');
    });
  });

  describe('sections, headers and dividers', () => {
    const renderSections = () =>
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Content>
              <DropdownMenu.Section title="Edit">
                <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
              </DropdownMenu.Section>
              <Divider />
              <DropdownMenu.Section>
                <DropdownMenu.Header>Danger</DropdownMenu.Header>
                <DropdownMenu.Item id="delete">Delete</DropdownMenu.Item>
              </DropdownMenu.Section>
            </DropdownMenu.Content>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

    it('should render a section labelled by its title', async () => {
      renderSections();
      await open();

      const group = screen.getByRole('group', { name: 'Edit' });

      expect(within(group).getByRole('menuitem')).toHaveTextContent('Copy');
    });

    it('should use a custom Header as the group heading', async () => {
      renderSections();
      await open();

      expect(screen.getByRole('group', { name: 'Danger' })).toBeInTheDocument();
    });

    it('should render a divider', async () => {
      renderSections();
      await open();

      expect(screen.getByRole('separator')).toBeInTheDocument();
    });

    it('should keep a selection mode per section', async () => {
      render(
        <DropdownMenu>
          <Button data-testid="control">Styles</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Content>
              <DropdownMenu.Section title="Actions">
                <DropdownMenu.Item id="cut">Cut</DropdownMenu.Item>
              </DropdownMenu.Section>
              <DropdownMenu.Section
                title="Text style"
                selectionMode="multiple"
                onSelectionChange={onSelectionChange}
              >
                <DropdownMenu.Item id="bold">Bold</DropdownMenu.Item>
                <DropdownMenu.Item id="italic">Italic</DropdownMenu.Item>
              </DropdownMenu.Section>
              <DropdownMenu.Section
                title="Text alignment"
                selectionMode="single"
              >
                <DropdownMenu.Item id="left">Left</DropdownMenu.Item>
              </DropdownMenu.Section>
            </DropdownMenu.Content>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

      await open();

      expect(screen.getByRole('menuitem')).toHaveTextContent('Cut');
      expect(screen.getAllByRole('menuitemcheckbox')).toHaveLength(2);
      expect(screen.getByRole('menuitemradio')).toHaveTextContent('Left');

      await userEvent.click(screen.getAllByRole('menuitemcheckbox')[0]);

      expect(onSelectionChange).toHaveBeenCalledTimes(1);
      expect([...onSelectionChange.mock.calls[0]![0]]).toStrictEqual(['bold']);
    });
  });

  describe('item content', () => {
    const renderComposed = (textValue?: string) =>
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Content>
              <DropdownMenu.Item id="copy" textValue={textValue}>
                <DropdownMenu.ItemAddon data-testid="start-addon">
                  +
                </DropdownMenu.ItemAddon>
                <DropdownMenu.ItemText caption="Copy to clipboard">
                  Copy
                </DropdownMenu.ItemText>
                <DropdownMenu.ItemAddon>⌘C</DropdownMenu.ItemAddon>
              </DropdownMenu.Item>
              <DropdownMenu.Item id="cut" textValue="Cut">
                <DropdownMenu.ItemText>Cut</DropdownMenu.ItemText>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

    it('should render addons and text inside an item', async () => {
      renderComposed('Copy');
      await open();

      expect(screen.getByTestId('start-addon')).toBeInTheDocument();
      expect(getItems()[0]).toHaveTextContent('Copy to clipboard');
      expect(getItems()[0]).toHaveTextContent('⌘C');
    });

    it('should support typeahead through an explicit textValue', async () => {
      renderComposed('Duplicate');
      await open();
      await userEvent.keyboard('du');

      expect(getItems()[0]).toHaveFocus();
    });

    it('should warn when composed content comes without a textValue', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      once.clear();
      renderComposed();
      await open();

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('DropdownMenu.Item')
      );
    });

    it('should not warn when a textValue is given', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      once.clear();
      renderComposed('Copy');
      await open();

      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe('submenu', () => {
    const renderSubmenu = () =>
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Content onAction={onAction}>
              <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
              <DropdownMenu.SubmenuTrigger>
                <DropdownMenu.Item id="share">Share</DropdownMenu.Item>
                <DropdownMenu.Popover>
                  <DropdownMenu.Content onAction={onAction}>
                    <DropdownMenu.Item id="email">Email</DropdownMenu.Item>
                    <DropdownMenu.Item id="sms">SMS</DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Popover>
              </DropdownMenu.SubmenuTrigger>
            </DropdownMenu.Content>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

    it('should mark the trigger item as having a submenu', async () => {
      renderSubmenu();
      await open();

      const trigger = screen.getByRole('menuitem', { name: /Share/ });

      expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
      expect(trigger).toHaveAttribute('data-has-submenu', 'true');
    });

    // Each key needs its own call: sent in one batch, ArrowRight lands before
    // focus has settled on the submenu trigger.
    const focusSubmenuTrigger = async () => {
      await userEvent.keyboard('{ArrowDown}');
      await userEvent.keyboard('{ArrowDown}');
    };

    const openSubmenu = async () => {
      await focusSubmenuTrigger();
      await userEvent.keyboard('{ArrowRight}');
      await waitFor(() => expect(screen.getAllByRole('menu')).toHaveLength(2));
    };

    it('should open the submenu on ArrowRight and focus its first item', async () => {
      renderSubmenu();
      await open();
      await openSubmenu();

      expect(screen.getByRole('menuitem', { name: 'Email' })).toHaveFocus();
    });

    it('should close the submenu on ArrowLeft and keep the menu open', async () => {
      renderSubmenu();
      await open();
      await openSubmenu();

      await userEvent.keyboard('{ArrowLeft}');

      await waitFor(() => expect(screen.getAllByRole('menu')).toHaveLength(1));
      expect(screen.getByRole('menuitem', { name: /Share/ })).toHaveFocus();
    });

    it('should open the submenu on hover after the delay', async () => {
      renderSubmenu();
      await open();
      await userEvent.hover(screen.getByRole('menuitem', { name: /Share/ }));

      await waitFor(() => expect(screen.getAllByRole('menu')).toHaveLength(2), {
        timeout: 2000,
      });
    });

    it('should call onAction and close both menus on a submenu selection', async () => {
      renderSubmenu();
      await open();
      await openSubmenu();

      await userEvent.keyboard('{Enter}');

      expect(onAction).toHaveBeenCalledWith('email');
      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());
    });
  });

  describe('search', () => {
    const renderSearchable = (menuProps?: Record<string, unknown>) =>
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Autocomplete>
              <SearchInput />
              <DropdownMenu.Content {...menuProps}>
                <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                <DropdownMenu.SubmenuTrigger>
                  <DropdownMenu.Item id="share">Share</DropdownMenu.Item>
                  <DropdownMenu.Popover>
                    <DropdownMenu.Content>
                      <DropdownMenu.Item id="email">Email</DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Popover>
                </DropdownMenu.SubmenuTrigger>
              </DropdownMenu.Content>
            </DropdownMenu.Autocomplete>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

    const getSearch = () => screen.getByRole('searchbox');

    // `userEvent.keyboard` dispatches events inside a synchronous `act`, but
    // clearing the query suspends while React Aria rebuilds the collection.
    const pressEscape = async () => {
      await act(async () => {
        getSearch().dispatchEvent(
          new KeyboardEvent('keydown', {
            bubbles: true,
            cancelable: true,
            code: 'Escape',
            key: 'Escape',
          })
        );

        // Keep the scope asynchronous so `act` waits for that suspended render.
        await Promise.resolve();
      });
    };

    it('should not render a search input on its own', async () => {
      render(<Fixture />);
      await open();

      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    });

    it('should render the search input inside an Autocomplete', async () => {
      renderSearchable();
      await open();

      expect(getSearch()).toBeInTheDocument();
    });

    it('should filter items by the query', async () => {
      renderSearchable();
      await open();
      await userEvent.type(getSearch(), 'pas');

      await waitFor(() => expect(getItems()).toHaveLength(1));
      expect(getItems()[0]).toHaveTextContent('Paste');
    });

    it('should ignore case and match diacritics loosely', async () => {
      renderSearchable();
      await open();
      await userEvent.type(getSearch(), 'COPY');

      await waitFor(() => expect(getItems()).toHaveLength(1));
      expect(getItems()[0]).toHaveTextContent('Copy');
    });

    it('should keep a submenu trigger whose text matches the query', async () => {
      renderSearchable();
      await open();
      await userEvent.type(getSearch(), 'sha');

      await waitFor(() => expect(getItems()).toHaveLength(1));
      expect(getItems()[0]).toHaveAttribute('data-has-submenu', 'true');
    });

    it('should show the empty state when nothing matches', async () => {
      renderSearchable();
      await open();
      await userEvent.type(getSearch(), 'zzz');

      expect(await screen.findByText('Nothing found')).toBeInTheDocument();
    });

    it('should render a custom empty state', async () => {
      renderSearchable({ renderEmptyState: () => <div>No results</div> });
      await open();
      await userEvent.type(getSearch(), 'zzz');

      expect(await screen.findByText('No results')).toBeInTheDocument();
    });

    it('should keep DOM focus in the search input while navigating', async () => {
      renderSearchable();
      await open();
      await userEvent.keyboard('{ArrowDown}');

      expect(getSearch()).toHaveFocus();

      await waitFor(() =>
        expect(getSearch()).toHaveAttribute('aria-activedescendant')
      );
    });

    it('should clear the query on Escape before closing the menu', async () => {
      renderSearchable();
      await open();
      await userEvent.type(getSearch(), 'pas');
      await waitFor(() => expect(getItems()).toHaveLength(1));

      await pressEscape();
      await waitFor(() => expect(getItems()).toHaveLength(3));

      expect(getSearch()).toHaveValue('');
      expect(getMenu()).toBeInTheDocument();
    });

    it('should reset the query after the menu is reopened', async () => {
      renderSearchable();
      await open();
      await userEvent.type(getSearch(), 'pas');
      await waitFor(() => expect(getItems()).toHaveLength(1));

      // The first Escape clears the query, the second closes the menu. Waiting
      // between them lets the rebuilt collection settle inside `act`.
      await pressEscape();
      await waitFor(() => expect(getItems()).toHaveLength(3));

      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());
      await open();

      expect(getSearch()).toHaveValue('');
      expect(getItems()).toHaveLength(3);
    });

    it('should support a controlled inputValue', async () => {
      function Controlled() {
        const [value, setValue] = useState('pas');

        return (
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete
                inputValue={value}
                onInputChange={(next) => {
                  onInputChange(next);
                  setValue(next);
                }}
              >
                <SearchInput />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                  <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );
      }

      render(<Controlled />);
      await screen.findByRole('menu');

      expect(getSearch()).toHaveValue('pas');
      expect(getItems()).toHaveLength(1);

      await userEvent.clear(getSearch());

      expect(onInputChange).toHaveBeenCalled();
      await waitFor(() => expect(getItems()).toHaveLength(2));
    });

    it('should call onInputChange with empty string after the menu closes', async () => {
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Autocomplete onInputChange={onInputChange}>
              <SearchInput />
              <DropdownMenu.Content>
                <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Autocomplete>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

      await open();
      await userEvent.type(getSearch(), 'pas');
      await waitFor(() => expect(getItems()).toHaveLength(1));

      await userEvent.click(getItems()[0]!);

      await waitFor(() => {
        expect(onInputChange).toHaveBeenLastCalledWith('');
      });
    });

    it('should reset controlled inputValue and call onInputChange after the menu closes', async () => {
      function Controlled() {
        const [value, setValue] = useState('pas');

        return (
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete
                inputValue={value}
                onInputChange={(next) => {
                  onInputChange(next);
                  setValue(next);
                }}
              >
                <SearchInput />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                  <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );
      }

      render(<Controlled />);
      await screen.findByRole('menu');

      expect(getSearch()).toHaveValue('pas');
      expect(getItems()).toHaveLength(1);

      await userEvent.click(getItems()[0]!);

      await waitFor(() => {
        expect(onInputChange).toHaveBeenCalledExactlyOnceWith('');
      });

      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());
      await open();

      expect(getSearch()).toHaveValue('');
      expect(getItems()).toHaveLength(2);
    });

    it('should preserve controlled inputValue before the first open', async () => {
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Autocomplete
              inputValue="pas"
              onInputChange={onInputChange}
            >
              <SearchInput />
              <DropdownMenu.Content>
                <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Autocomplete>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

      expect(onInputChange).not.toHaveBeenCalled();

      await open();

      expect(getSearch()).toHaveValue('pas');
      expect(getItems()).toHaveLength(1);
    });

    it('should not call onInputChange when closing with an empty query', async () => {
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Autocomplete onInputChange={onInputChange}>
              <SearchInput />
              <DropdownMenu.Content>
                <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Autocomplete>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

      await open();
      await userEvent.click(getItems()[0]!);
      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());

      expect(onInputChange).not.toHaveBeenCalled();
    });

    it('should reset uncontrolled inputValue when Autocomplete wraps DropdownMenu', async () => {
      render(
        <DropdownMenu.Autocomplete onInputChange={onInputChange}>
          <SearchInput />
          <DropdownMenu>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Content>
                <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Popover>
          </DropdownMenu>
        </DropdownMenu.Autocomplete>
      );

      await userEvent.type(getSearch(), 'pas');
      await open();
      await waitFor(() => expect(getItems()).toHaveLength(1));

      await userEvent.click(getItems()[0]!);

      await waitFor(() => {
        expect(onInputChange).toHaveBeenLastCalledWith('');
      });

      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());

      expect(getSearch()).toHaveValue('');
    });

    it('should reset controlled inputValue when Autocomplete wraps DropdownMenu', async () => {
      function ControlledOuter() {
        const [value, setValue] = useState('pas');
        const [isOpen, setIsOpen] = useState(true);

        return (
          <>
            <button
              data-testid="close-menu"
              type="button"
              onClick={() => setIsOpen(false)}
            >
              Close
            </button>
            <DropdownMenu.Autocomplete
              inputValue={value}
              onInputChange={(next) => {
                onInputChange(next);
                setValue(next);
              }}
            >
              <SearchInput />
              <DropdownMenu isOpen={isOpen} onOpenChange={setIsOpen}>
                <Button data-testid="control">Actions</Button>
                <DropdownMenu.Popover isNonModal>
                  <DropdownMenu.Content>
                    <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                    <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Popover>
              </DropdownMenu>
            </DropdownMenu.Autocomplete>
          </>
        );
      }

      render(<ControlledOuter />);
      await screen.findByRole('menu');

      expect(getSearch()).toHaveValue('pas');
      expect(getItems()).toHaveLength(1);

      await userEvent.click(screen.getByTestId('close-menu'));

      await waitFor(() => {
        expect(onInputChange).toHaveBeenCalledExactlyOnceWith('');
      });

      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());

      expect(getSearch()).toHaveValue('');
    });

    it('should not reset outer Autocomplete when an unrelated ancestor overlay closes', async () => {
      function InsideUnrelatedOverlay() {
        const outerOverlayState = useOverlayTriggerState({ defaultOpen: true });

        return (
          <OverlayTriggerStateContext.Provider value={outerOverlayState}>
            <button
              data-testid="close-outer"
              type="button"
              onClick={() => outerOverlayState.close()}
            >
              Close outer
            </button>
            <DropdownMenu.Autocomplete
              inputValue="pas"
              onInputChange={onInputChange}
            >
              <SearchInput />
              <DropdownMenu>
                <Button data-testid="control">Actions</Button>
                <DropdownMenu.Popover>
                  <DropdownMenu.Content>
                    <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                    <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Popover>
              </DropdownMenu>
            </DropdownMenu.Autocomplete>
          </OverlayTriggerStateContext.Provider>
        );
      }

      render(<InsideUnrelatedOverlay />);

      expect(getSearch()).toHaveValue('pas');

      await userEvent.click(screen.getByTestId('close-outer'));

      expect(onInputChange).not.toHaveBeenCalled();
      expect(getSearch()).toHaveValue('pas');
    });

    it('should not reset parent search query when closing a submenu', async () => {
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Autocomplete onInputChange={onInputChange}>
              <SearchInput />
              <DropdownMenu.Content>
                <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                <DropdownMenu.SubmenuTrigger>
                  <DropdownMenu.Item id="share">Share</DropdownMenu.Item>
                  <DropdownMenu.Popover>
                    <DropdownMenu.Content>
                      <DropdownMenu.Item id="email">Email</DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Popover>
                </DropdownMenu.SubmenuTrigger>
              </DropdownMenu.Content>
            </DropdownMenu.Autocomplete>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

      await open();
      await userEvent.type(getSearch(), 'sha');
      await waitFor(() => expect(getItems()).toHaveLength(1));

      await userEvent.hover(screen.getByRole('menuitem', { name: /Share/ }));

      await waitFor(() => expect(screen.getAllByRole('menu')).toHaveLength(2), {
        timeout: 2000,
      });

      await userEvent.keyboard('{ArrowLeft}');
      await waitFor(() => expect(screen.getAllByRole('menu')).toHaveLength(1));

      expect(getSearch()).toHaveValue('sha');
      expect(onInputChange).not.toHaveBeenCalledWith('');
    });

    it('should not overwrite a controlled inputValue set in onOpenChange(false)', async () => {
      function ControlledNextQuery() {
        const [value, setValue] = useState('');

        return (
          <DropdownMenu
            defaultOpen
            onOpenChange={(isOpen) => {
              if (!isOpen) setValue('pas');
            }}
          >
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete
                inputValue={value}
                onInputChange={(next) => {
                  onInputChange(next);
                  setValue(next);
                }}
              >
                <SearchInput />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                  <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );
      }

      render(<ControlledNextQuery />);
      await screen.findByRole('menu');

      await userEvent.click(getItems()[0]!);
      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());

      expect(onInputChange).not.toHaveBeenCalledWith('');

      await open();

      expect(getSearch()).toHaveValue('pas');
      expect(getItems()).toHaveLength(1);
    });

    it('should reset controlled inputValue when popover is rendered conditionally while isOpen', async () => {
      function ConditionalPopover() {
        const [isOpen, setIsOpen] = useState(true);
        const [value, setValue] = useState('pas');

        return (
          <DropdownMenu isOpen={isOpen} onOpenChange={setIsOpen}>
            <Button data-testid="control">Actions</Button>
            {isOpen && (
              <DropdownMenu.Popover>
                <DropdownMenu.Autocomplete
                  inputValue={value}
                  onInputChange={(next) => {
                    onInputChange(next);
                    setValue(next);
                  }}
                >
                  <SearchInput />
                  <DropdownMenu.Content>
                    <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                    <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Autocomplete>
              </DropdownMenu.Popover>
            )}
          </DropdownMenu>
        );
      }

      render(<ConditionalPopover />);
      await screen.findByRole('menu');

      expect(getSearch()).toHaveValue('pas');
      expect(getItems()).toHaveLength(1);

      await userEvent.click(getItems()[0]!);

      await waitFor(() => {
        expect(onInputChange).toHaveBeenCalledExactlyOnceWith('');
      });

      await waitFor(() => expect(queryMenu()).not.toBeInTheDocument());
      await open();

      expect(getSearch()).toHaveValue('');
      expect(getItems()).toHaveLength(2);
    });

    it('should not clear parent menu filter when closing an independent dropdown inside its footer', async () => {
      function ParentWithFooterDropdown() {
        const [parentQuery, setParentQuery] = useState('pas');

        return (
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Parent</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete
                inputValue={parentQuery}
                onInputChange={(next) => {
                  onInputChange(next);
                  setParentQuery(next);
                }}
              >
                <SearchInput />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                  <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                </DropdownMenu.Content>
                <DropdownMenu.Footer>
                  <DropdownMenu>
                    <Button data-testid="footer-control">More</Button>
                    <DropdownMenu.Popover>
                      <DropdownMenu.Autocomplete>
                        <SearchInput aria-label="Child search" />
                        <DropdownMenu.Content>
                          <DropdownMenu.Item id="extra">
                            Extra
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Autocomplete>
                    </DropdownMenu.Popover>
                  </DropdownMenu>
                </DropdownMenu.Footer>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );
      }

      render(<ParentWithFooterDropdown />);
      await screen.findByRole('menu');

      expect(getSearch()).toHaveValue('pas');

      await userEvent.click(screen.getByTestId('footer-control'));
      await screen.findByRole('menuitem', { name: 'Extra' });

      await userEvent.click(screen.getByRole('menuitem', { name: 'Extra' }));

      await waitFor(() =>
        expect(
          screen.queryByRole('menuitem', { name: 'Extra' })
        ).not.toBeInTheDocument()
      );

      expect(onInputChange).not.toHaveBeenCalledWith('');
      expect(getSearch()).toHaveValue('pas');
    });

    it('should not reset nested Autocomplete when an unrelated overlay inside a parent menu closes', async () => {
      const childOnInputChange = vi.fn();

      function ParentMenuWithUnrelatedOverlay() {
        const unrelatedOverlay = useOverlayTriggerState({ defaultOpen: true });

        return (
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Parent</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Content>
                <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
              </DropdownMenu.Content>
              <OverlayTriggerStateContext.Provider value={unrelatedOverlay}>
                <button
                  data-testid="close-unrelated"
                  type="button"
                  onClick={() => unrelatedOverlay.close()}
                >
                  Close unrelated
                </button>
                <DropdownMenu.Autocomplete
                  inputValue="pas"
                  onInputChange={childOnInputChange}
                >
                  <SearchInput />
                  <DropdownMenu>
                    <Button data-testid="child-control">Child</Button>
                    <DropdownMenu.Popover>
                      <DropdownMenu.Content>
                        <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Popover>
                  </DropdownMenu>
                </DropdownMenu.Autocomplete>
              </OverlayTriggerStateContext.Provider>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );
      }

      render(<ParentMenuWithUnrelatedOverlay />);
      await screen.findByRole('menu');

      expect(getSearch()).toHaveValue('pas');

      await userEvent.click(screen.getByTestId('close-unrelated'));

      expect(childOnInputChange).not.toHaveBeenCalled();
      expect(getSearch()).toHaveValue('pas');
    });

    it('should reset submenu controlled inputValue when controlled root menu closes programmatically', async () => {
      const subOnInputChange = vi.fn();

      function ControlledRootWithSearchableSubmenu() {
        const [isOpen, setIsOpen] = useState(true);
        const [subQuery, setSubQuery] = useState('em');

        return (
          <>
            <button
              data-testid="close-root"
              type="button"
              onClick={() => setIsOpen(false)}
            >
              Close root
            </button>
            <DropdownMenu isOpen={isOpen} onOpenChange={setIsOpen}>
              <Button data-testid="control">Actions</Button>
              <DropdownMenu.Popover isNonModal>
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                  <DropdownMenu.SubmenuTrigger>
                    <DropdownMenu.Item id="share">Share</DropdownMenu.Item>
                    <DropdownMenu.Popover isNonModal>
                      <DropdownMenu.Autocomplete
                        inputValue={subQuery}
                        onInputChange={(next) => {
                          subOnInputChange(next);
                          setSubQuery(next);
                        }}
                      >
                        <SearchInput />
                        <DropdownMenu.Content>
                          <DropdownMenu.Item id="email">
                            Email
                          </DropdownMenu.Item>
                          <DropdownMenu.Item id="sms">SMS</DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Autocomplete>
                    </DropdownMenu.Popover>
                  </DropdownMenu.SubmenuTrigger>
                </DropdownMenu.Content>
              </DropdownMenu.Popover>
            </DropdownMenu>
          </>
        );
      }

      render(<ControlledRootWithSearchableSubmenu />);
      await screen.findByRole('menu');

      await userEvent.hover(screen.getByRole('menuitem', { name: /Share/ }));

      await waitFor(() => expect(screen.getAllByRole('menu')).toHaveLength(2), {
        timeout: 2000,
      });

      expect(getSearch()).toHaveValue('em');

      expect(
        screen.getByRole('menuitem', { name: 'Email' })
      ).toBeInTheDocument();

      expect(
        screen.queryByRole('menuitem', { name: 'SMS' })
      ).not.toBeInTheDocument();

      await userEvent.click(screen.getByTestId('close-root'));

      await waitFor(() => {
        expect(subOnInputChange).toHaveBeenCalledExactlyOnceWith('');
      });
    });

    it('should pass props to the search input', async () => {
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Autocomplete>
              <SearchInput placeholder="Find an action" />
              <DropdownMenu.Content>
                <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Autocomplete>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

      await open();

      expect(getSearch()).toHaveAttribute('placeholder', 'Find an action');
    });

    describe('highlight', () => {
      const getMarkTexts = (element: HTMLElement) =>
        Array.from(element.querySelectorAll('mark')).map(
          (mark) => mark.textContent
        );

      it('should highlight matches automatically as the user types', async () => {
        renderSearchable();
        await open();

        expect(getItems().flatMap(getMarkTexts)).toEqual([]);

        await userEvent.type(getSearch(), 'pas');

        await waitFor(() => expect(getItems()).toHaveLength(1));
        expect(getMarkTexts(getItems()[0]!)).toEqual(['Pas']);

        await pressEscape();
        await waitFor(() => expect(getItems()).toHaveLength(3));
        expect(getItems().flatMap(getMarkTexts)).toEqual([]);
      });

      it('should highlight matches inside DropdownMenu.ItemText', async () => {
        render(
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete>
                <SearchInput />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="paste" textValue="Paste">
                    <DropdownMenu.ItemText caption="Paste from clipboard">
                      Paste
                    </DropdownMenu.ItemText>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );

        await screen.findByRole('menu');
        await userEvent.type(getSearch(), 'pas');

        expect(getMarkTexts(getItems()[0]!)).toEqual(['Pas']);
      });

      it('should highlight the submenu trigger item but not items inside the submenu', async () => {
        renderSearchable();
        await open();
        await userEvent.type(getSearch(), 'a');

        const shareItem = await screen.findByRole('menuitem', {
          name: 'Share',
        });

        expect(getMarkTexts(shareItem)).toEqual(['a']);

        await userEvent.hover(shareItem);

        const emailItem = await screen.findByRole('menuitem', {
          name: 'Email',
        });

        expect(getMarkTexts(emailItem)).toEqual([]);
      });

      it('should not highlight when disableHighlight is true', async () => {
        render(
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete disableHighlight>
                <SearchInput />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                  <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );

        await screen.findByRole('menu');
        await userEvent.type(getSearch(), 'pas');

        await waitFor(() => expect(getItems()).toHaveLength(1));
        expect(getMarkTexts(getItems()[0]!)).toEqual([]);
      });

      it('should highlight matches in dynamic items without dependencies', async () => {
        const dynamicItems = [
          { id: 'amsterdam', name: 'Amsterdam' },
          { id: 'berlin', name: 'Berlin' },
          { id: 'brussels', name: 'Brussels' },
        ];

        render(
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Cities</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete>
                <SearchInput />
                <DropdownMenu.Content items={dynamicItems}>
                  {(item) => (
                    <DropdownMenu.Item id={item.id}>
                      {item.name}
                    </DropdownMenu.Item>
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );

        await screen.findByRole('menu');
        await userEvent.type(getSearch(), 'ber');

        await waitFor(() => expect(getItems()).toHaveLength(1));
        expect(getMarkTexts(getItems()[0]!)).toEqual(['Ber']);
      });

      it('should preserve manual Highlight variant without double-wrapping', async () => {
        render(
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete>
                <SearchInput />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="paste" textValue="Paste">
                    <DropdownMenu.ItemText>
                      <Highlight variant="bold" text="Paste" />
                    </DropdownMenu.ItemText>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );

        await screen.findByRole('menu');
        await userEvent.type(getSearch(), 'pas');

        await waitFor(() => expect(getItems()).toHaveLength(1));

        expect(
          getItems()[0]!.querySelector('[data-variant="bold"]')
        ).not.toBeNull();

        expect(
          getItems()[0]!.querySelector('[data-variant="background"]')
        ).toBeNull();

        expect(getMarkTexts(getItems()[0]!)).toEqual(['Pas']);
      });

      it('should keep manual Highlight working from context when disableHighlight is true', async () => {
        render(
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete disableHighlight>
                <SearchInput />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="paste" textValue="Paste">
                    <DropdownMenu.ItemText>
                      <Highlight variant="bold" text="Paste" />
                    </DropdownMenu.ItemText>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item id="paste-plain">
                    Paste plain
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );

        await screen.findByRole('menu');
        await userEvent.type(getSearch(), 'pas');

        await waitFor(() => expect(getItems()).toHaveLength(2));
        expect(getMarkTexts(getItems()[0]!)).toEqual(['Pas']);
        expect(getMarkTexts(getItems()[1]!)).toEqual([]);
      });

      it('should highlight matches in an independently searchable submenu wrapped in DropdownMenu.Autocomplete', async () => {
        render(
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete>
                <SearchInput aria-label="Search menu" />
                <DropdownMenu.Content>
                  <DropdownMenu.SubmenuTrigger>
                    <DropdownMenu.Item id="share">Share</DropdownMenu.Item>
                    <DropdownMenu.Autocomplete>
                      <DropdownMenu.Popover>
                        <SearchInput aria-label="Search submenu" />
                        <DropdownMenu.Content>
                          <DropdownMenu.Item id="email">
                            Email
                          </DropdownMenu.Item>
                          <DropdownMenu.Item id="slack">
                            Slack
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Popover>
                    </DropdownMenu.Autocomplete>
                  </DropdownMenu.SubmenuTrigger>
                </DropdownMenu.Content>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );

        const shareItem = await screen.findByRole('menuitem', {
          name: 'Share',
        });

        await userEvent.hover(shareItem);

        const submenuSearch = await screen.findByRole('searchbox', {
          name: 'Search submenu',
        });

        await userEvent.type(submenuSearch, 'ema');

        const emailItem = await screen.findByRole('menuitem', {
          name: 'Email',
        });

        expect(getMarkTexts(emailItem)).toEqual(['Ema']);

        expect(
          screen.queryByRole('menuitem', { name: 'Slack' })
        ).not.toBeInTheDocument();
      });

      it('should not highlight an unrelated List inside DropdownMenu.Footer', async () => {
        render(
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete>
                <SearchInput />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                  <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                </DropdownMenu.Content>
                <DropdownMenu.Footer>
                  <List aria-label="History">
                    <List.Item key="history">Paste history</List.Item>
                  </List>
                </DropdownMenu.Footer>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );

        await screen.findByRole('menu');
        await userEvent.type(getSearch(), 'pas');

        await waitFor(() => expect(getItems()).toHaveLength(1));
        expect(getMarkTexts(getItems()[0]!)).toEqual(['Pas']);

        const footerOption = screen.getByRole('option', {
          name: 'Paste history',
        });

        expect(getMarkTexts(footerOption)).toEqual([]);
      });

      it('should not highlight an independent DropdownMenu inside the footer', async () => {
        render(
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete>
                <SearchInput aria-label="Search menu" />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                  <DropdownMenu.Item id="paste">Paste</DropdownMenu.Item>
                </DropdownMenu.Content>
                <DropdownMenu.Footer>
                  <DropdownMenu.Content aria-label="History">
                    <DropdownMenu.Item id="history">
                      Paste history
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Footer>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );

        await userEvent.type(
          screen.getByRole('searchbox', { name: 'Search menu' }),
          'pas'
        );

        const historyItem = await screen.findByRole('menuitem', {
          name: 'Paste history',
        });

        expect(getMarkTexts(historyItem)).toEqual([]);

        expect(
          getMarkTexts(
            screen.getByRole('menuitem', {
              name: 'Paste',
            })
          )
        ).toEqual(['Pas']);
      });

      it('should highlight a footer menu that has its own autocomplete', async () => {
        render(
          <DropdownMenu defaultOpen>
            <Button data-testid="control">Actions</Button>
            <DropdownMenu.Popover>
              <DropdownMenu.Autocomplete>
                <SearchInput aria-label="Search menu" />
                <DropdownMenu.Content>
                  <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
                </DropdownMenu.Content>
                <DropdownMenu.Footer>
                  <DropdownMenu.Autocomplete>
                    <SearchInput aria-label="Search history" />
                    <DropdownMenu.Content aria-label="History">
                      <DropdownMenu.Item id="history">
                        Paste history
                      </DropdownMenu.Item>
                      <DropdownMenu.Item id="copies">
                        Copy history
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Autocomplete>
                </DropdownMenu.Footer>
              </DropdownMenu.Autocomplete>
            </DropdownMenu.Popover>
          </DropdownMenu>
        );

        await userEvent.type(
          await screen.findByRole('searchbox', { name: 'Search history' }),
          'pas'
        );

        const historyItem = await screen.findByRole('menuitem', {
          name: 'Paste history',
        });

        expect(getMarkTexts(historyItem)).toEqual(['Pas']);

        expect(
          screen.queryByRole('menuitem', { name: 'Copy history' })
        ).not.toBeInTheDocument();
      });
    });
  });

  describe('footer', () => {
    it('should render the footer content', async () => {
      render(
        <DropdownMenu>
          <Button data-testid="control">Actions</Button>
          <DropdownMenu.Popover>
            <DropdownMenu.Content>
              <DropdownMenu.Item id="copy">Copy</DropdownMenu.Item>
            </DropdownMenu.Content>
            <DropdownMenu.Footer>Footer text</DropdownMenu.Footer>
          </DropdownMenu.Popover>
        </DropdownMenu>
      );

      await open();

      expect(screen.getByText('Footer text')).toBeInTheDocument();
    });
  });

  describe('placement', () => {
    it('should reflect the placement on the popover', async () => {
      render(<Fixture popoverProps={{ placement: 'top end' }} />);
      await open();

      expect(screen.getByTestId('popover')).toHaveAttribute(
        'data-placement',
        'top'
      );
    });
  });

  describe('maxBlockSize', () => {
    // React Aria only re-measures an overlay whose max height it owns, which is
    // what lets it flip a menu whose collection populates on a later render.
    it('should cap the popover in the CSS rather than through React Aria', async () => {
      render(<Fixture />);
      await open();

      const popover = screen.getByTestId('popover');

      expect(
        popover.style.getPropertyValue('--dropdown-menu-popover-max-block-size')
      ).toBe('480px');

      expect(popover.style.maxHeight).not.toBe('480px');
    });

    it('should apply a custom maxBlockSize', async () => {
      render(<Fixture popoverProps={{ maxBlockSize: 240 }} />);
      await open();

      expect(
        screen
          .getByTestId('popover')
          .style.getPropertyValue('--dropdown-menu-popover-max-block-size')
      ).toBe('240px');
    });
  });
});
