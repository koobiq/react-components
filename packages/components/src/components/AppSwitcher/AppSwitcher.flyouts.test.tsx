import type { ReactNode } from 'react';
import { useState } from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import axe from 'axe-core';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { Button } from '../Button';
import { Popover } from '../Popover';
import { Provider } from '../Provider';

import { AppSwitcher } from './AppSwitcher';
import type {
  AppSwitcherApp,
  AppSwitcherBaseProps,
  AppSwitcherSite,
} from './types';

const sharedA: AppSwitcherApp = { id: 'shared', name: 'Shared A' };

const sharedB: AppSwitcherApp = { id: 'shared', name: 'Shared B' };

const siteA: AppSwitcherSite = {
  id: 'site-a',
  name: 'Site A',
  apps: [sharedA],
};

const mailApps: AppSwitcherApp[] = [1, 2, 3, 4].map((index) => ({
  id: `mail-${index}`,
  name: `Mail ${index}`,
  type: 'Mail',
}));

const siteB: AppSwitcherSite = {
  id: 'site-b',
  name: 'Site B',
  apps: [sharedB, ...mailApps],
};

const siteC: AppSwitcherSite = {
  id: 'site-c',
  name: 'Site C',
  apps: [{ id: 'c1', name: 'Remote C' }],
};

const flyoutSites: readonly AppSwitcherSite[] = [siteA, siteB, siteC];

/** Nine original apps, so search is rendered above the root menu. */
const searchSites: readonly AppSwitcherSite[] = [
  ...flyoutSites,
  {
    id: 'site-d',
    name: 'Site D',
    apps: [
      { id: 'd1', name: 'Remote D1' },
      { id: 'd2', name: 'Remote D2' },
    ],
  },
];

const control: AppSwitcherBaseProps['control'] = (props, state) => (
  <button type="button" {...props}>
    Switcher {state.isOpen ? 'open' : 'closed'}
  </button>
);

const mockRect = (rect: Partial<DOMRect>): DOMRect =>
  ({
    bottom: 0,
    height: 0,
    left: 0,
    right: 0,
    top: 0,
    width: 0,
    x: 0,
    y: 0,
    toJSON: () => ({}),
    ...rect,
  }) as DOMRect;

const SITE_PANEL_RECT = {
  bottom: 300,
  height: 300,
  left: 200,
  right: 520,
  top: 0,
  width: 320,
  x: 200,
  y: 0,
};

const GROUP_PANEL_RECT = {
  bottom: 200,
  height: 200,
  left: 520,
  right: 840,
  top: 0,
  width: 320,
  x: 520,
  y: 0,
};

/** Deterministic geometry: the root panel, the flyouts and the menu rows. */
const stubRects = () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      if (this.dataset.trigger === 'true') {
        return mockRect({
          bottom: 32,
          height: 32,
          left: 100,
          right: 200,
          top: 0,
          width: 100,
        });
      }

      if (this.dataset.slot === 'app-switcher') {
        return mockRect({
          bottom: 400,
          height: 360,
          left: 100,
          right: 420,
          top: 40,
          width: 320,
        });
      }

      if (this.dataset.slot === 'app-switcher-site-flyout') {
        return mockRect(SITE_PANEL_RECT);
      }

      if (this.dataset.slot === 'app-switcher-group-flyout') {
        return mockRect(GROUP_PANEL_RECT);
      }

      return mockRect({
        bottom: 60,
        height: 20,
        left: 100,
        right: 420,
        top: 40,
        width: 320,
      });
    }
  );
};

/**
 * jsdom has no `PointerEvent`, so build a mouse event and attach
 * `pointerType` explicitly. React's pointer handlers read both.
 */
const firePointer = (
  target: Element | Document,
  type: 'pointerover' | 'pointerout' | 'pointermove',
  init: {
    x?: number;
    y?: number;
    pointerType?: string;
    relatedTarget?: Element | null;
  } = {}
) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: init.x ?? 0,
    clientY: init.y ?? 0,
    relatedTarget: init.relatedTarget ?? null,
  });

  Object.defineProperty(event, 'pointerType', {
    value: init.pointerType ?? 'mouse',
  });

  fireEvent(target as Element, event);
};

const getRootPanel = () =>
  document.querySelector<HTMLElement>('[data-slot="app-switcher"]');

const getSitePanel = () =>
  document.querySelector<HTMLElement>('[data-slot="app-switcher-site-flyout"]');

const getGroupPanel = () =>
  document.querySelector<HTMLElement>(
    '[data-slot="app-switcher-group-flyout"]'
  );

const getSiteRow = () => screen.getByRole('menuitem', { name: 'Site B' });

const getSiteBAppRow = () =>
  within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' });

const getMailGroupRow = () =>
  within(getSitePanel()!).getByRole('menuitem', { name: 'Mail' });

const renderSwitcher = (
  props: Partial<AppSwitcherBaseProps> = {},
  wrapper?: (children: ReactNode) => ReactNode
) => {
  const switcher = (
    <AppSwitcher
      defaultOpen
      sites={flyoutSites}
      defaultSelectedSite={siteA}
      control={control}
      {...props}
    />
  );

  return render(<>{wrapper ? wrapper(switcher) : switcher}</>);
};

const openSiteFlyout = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(getSiteRow());

  await screen.findByRole('menuitem', { name: 'Mail' });
};

describe('AppSwitcher flyout pointer geometry', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const scheduleSiteSwitch = () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    stubRects();
    renderSwitcher();

    fireEvent.click(getSiteRow());
    expect(getSitePanel()).not.toBeNull();

    const siteBRow = getSiteRow();
    const siteCRow = screen.getByRole('menuitem', { name: 'Site C' });

    firePointer(siteBRow, 'pointerout', { x: 100, y: 40 });
    firePointer(document, 'pointermove', { x: 150, y: 40 });
    firePointer(siteCRow, 'pointerover', { x: 150, y: 40 });

    return { siteBRow, siteCRow };
  };

  it('should keep the current flyout for 49 ms and switch after 50 ms', () => {
    const { siteBRow, siteCRow } = scheduleSiteSwitch();

    act(() => {
      vi.advanceTimersByTime(49);
    });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Remote C' })
    ).toBeInTheDocument();

    // A replaced flyout must not unregister the panel that took its place.
    firePointer(siteCRow, 'pointerout', { x: 100, y: 40 });
    firePointer(document, 'pointermove', { x: 150, y: 40 });
    firePointer(siteBRow, 'pointerover', { x: 150, y: 40 });

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();
  });

  it('should cancel the queued switch when the pending row is left', () => {
    const { siteCRow } = scheduleSiteSwitch();

    firePointer(siteCRow, 'pointerout', { x: 160, y: 40 });

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();
  });

  it('should cancel the queued switch when the original flyout is reached', () => {
    scheduleSiteSwitch();

    firePointer(getSitePanel()!, 'pointerover', { x: 210, y: 40 });

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();
  });

  it('should switch immediately outside the safe triangle', () => {
    stubRects();
    renderSwitcher();

    fireEvent.click(getSiteRow());

    const siteBRow = getSiteRow();
    const siteCRow = screen.getByRole('menuitem', { name: 'Site C' });

    firePointer(siteBRow, 'pointerout', { x: 100, y: 40 });
    firePointer(document, 'pointermove', { x: 150, y: 250 });
    firePointer(siteCRow, 'pointerover', { x: 150, y: 250 });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Remote C' })
    ).toBeInTheDocument();
  });

  it('should switch immediately on press and keyboard even inside the triangle', () => {
    stubRects();
    renderSwitcher();

    fireEvent.click(getSiteRow());

    const siteBRow = getSiteRow();
    const siteCRow = screen.getByRole('menuitem', { name: 'Site C' });

    firePointer(siteBRow, 'pointerout', { x: 100, y: 40 });
    firePointer(document, 'pointermove', { x: 150, y: 40 });

    fireEvent.click(siteCRow);

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Remote C' })
    ).toBeInTheDocument();

    fireEvent.click(siteBRow);

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();
  });

  it('should let a press overtake a switch queued inside the triangle', () => {
    const { siteCRow } = scheduleSiteSwitch();

    fireEvent.click(siteCRow);

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Remote C' })
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Remote C' })
    ).toBeInTheDocument();

    expect(
      within(getSitePanel()!).queryByRole('menuitem', { name: 'Shared B' })
    ).toBeNull();
  });

  it('should let inline-end overtake a queued switch and enter the panel', () => {
    const { siteCRow } = scheduleSiteSwitch();

    act(() => siteCRow.focus());
    fireEvent.keyDown(siteCRow, { key: 'ArrowRight' });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Remote C' })
    ).toHaveFocus();

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Remote C' })
    ).toHaveFocus();
  });

  it('should cancel pending work when the switcher closes or unmounts', () => {
    scheduleSiteSwitch();

    fireEvent.click(screen.getByRole('button', { name: 'Switcher open' }));

    expect(getRootPanel()).toBeNull();

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(getRootPanel()).toBeNull();

    const { unmount } = renderSwitcher();

    fireEvent.click(getSiteRow());
    firePointer(getSiteRow(), 'pointerout', { x: 100, y: 40 });
    firePointer(document, 'pointermove', { x: 150, y: 40 });

    firePointer(
      screen.getByRole('menuitem', { name: 'Site C' }),
      'pointerover',
      { x: 150, y: 40 }
    );

    unmount();

    act(() => {
      vi.advanceTimersByTime(100);
    });
  });
});

describe('AppSwitcher nested flyouts', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('should open a site flyout on hover, click, Enter, Space and inline-end', async () => {
    const user = userEvent.setup();

    {
      const { unmount } = renderSwitcher();

      firePointer(getSiteRow(), 'pointerover', { x: 150, y: 40 });

      expect(getSitePanel()).not.toBeNull();
      expect(getSiteBAppRow()).toBeInTheDocument();

      unmount();
    }

    {
      const { unmount } = renderSwitcher();

      await user.click(getSiteRow());
      expect(getSitePanel()).not.toBeNull();

      unmount();
    }

    {
      const { unmount } = renderSwitcher();

      act(() => getSiteRow().focus());
      await user.keyboard('{Enter}');
      expect(getSitePanel()).not.toBeNull();

      unmount();
    }

    {
      const { unmount } = renderSwitcher();

      act(() => getSiteRow().focus());
      await user.keyboard(' ');
      expect(getSitePanel()).not.toBeNull();

      unmount();
    }

    {
      renderSwitcher();

      act(() => getSiteRow().focus());
      fireEvent.keyDown(getSiteRow(), { key: 'ArrowRight' });
      expect(getSitePanel()).not.toBeNull();

      expect(
        within(getSitePanel()!).getByRole('menuitem', { name: 'Mail' })
      ).toHaveFocus();
    }
  });

  it('should open a group flyout and close levels with Escape and inline-start', async () => {
    const user = userEvent.setup();

    renderSwitcher();
    await openSiteFlyout(user);

    const mailGroup = getMailGroupRow();

    firePointer(mailGroup, 'pointerover', { x: 220, y: 60 });

    const groupPanel = getGroupPanel();

    expect(groupPanel).not.toBeNull();

    expect(
      within(groupPanel!).getByRole('menuitem', { name: 'Mail 1' })
    ).toBeInTheDocument();

    const mail1 = within(groupPanel!).getByRole('menuitem', {
      name: 'Mail 1',
    });

    act(() => mail1.focus());
    fireEvent.keyDown(mail1, { key: 'Escape' });

    expect(getGroupPanel()).toBeNull();
    expect(getSitePanel()).not.toBeNull();
    expect(mailGroup).toHaveFocus();
    expect(getRootPanel()).not.toBeNull();

    fireEvent.keyDown(mailGroup, { key: 'ArrowLeft' });

    expect(getSitePanel()).toBeNull();
    expect(getRootPanel()).not.toBeNull();
    expect(getSiteRow()).toHaveFocus();
  });

  it('should render nested custom groups inside the group flyout', async () => {
    const user = userEvent.setup();

    const nestedSite: AppSwitcherSite = {
      id: 'site-nested',
      name: 'Nested site',
      apps: [
        {
          id: 'workspace',
          name: 'Workspace',
          aliases: [
            { id: 'alpha', name: 'Alpha' },
            {
              id: 'nested',
              name: 'Nested group',
              aliases: [{ id: 'beta', name: 'Beta' }],
            },
          ],
        },
      ],
    };

    renderSwitcher({ sites: [siteA, nestedSite] });

    await user.click(screen.getByRole('menuitem', { name: 'Nested site' }));

    await user.click(
      await screen.findByRole('menuitem', { name: 'Workspace' })
    );

    const groupPanel = getGroupPanel()!;

    const nestedRow = within(groupPanel).getByRole('menuitem', {
      name: 'Nested group',
    });

    expect(nestedRow).toHaveAttribute('aria-expanded', 'true');

    expect(
      within(groupPanel).getByRole('menuitem', { name: 'Beta' })
    ).toBeInTheDocument();

    await user.click(nestedRow);

    expect(nestedRow).toHaveAttribute('aria-expanded', 'false');

    expect(
      within(groupPanel).queryByRole('menuitem', { name: 'Beta' })
    ).not.toBeInTheDocument();

    await user.click(nestedRow);

    await user.click(
      within(groupPanel).getByRole('menuitem', { name: 'Beta' })
    );

    expect(getGroupPanel()).toBeNull();

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Beta' })).toHaveFocus();
    });
  });

  it('should enter a hover-opened site flyout on inline-end without recreating it', () => {
    renderSwitcher();

    firePointer(getSiteRow(), 'pointerover', { x: 150, y: 40 });

    const sitePanel = getSitePanel();

    expect(sitePanel).not.toBeNull();
    expect(getSiteRow()).toHaveFocus();

    fireEvent.keyDown(getSiteRow(), { key: 'ArrowRight' });

    expect(getSitePanel()).toBe(sitePanel);

    expect(
      within(sitePanel!).getByRole('menuitem', { name: 'Mail' })
    ).toHaveFocus();
  });

  it('should enter a hover-opened group flyout on inline-end without recreating it', async () => {
    const user = userEvent.setup();

    renderSwitcher();
    await openSiteFlyout(user);

    const mailGroup = getMailGroupRow();

    firePointer(mailGroup, 'pointerover', { x: 220, y: 60 });

    const groupPanel = getGroupPanel();

    expect(groupPanel).not.toBeNull();
    expect(mailGroup).toHaveFocus();

    fireEvent.keyDown(mailGroup, { key: 'ArrowRight' });

    expect(getGroupPanel()).toBe(groupPanel);

    expect(
      within(groupPanel!).getByRole('menuitem', { name: 'Mail 1' })
    ).toHaveFocus();
  });

  it('should close a hover-opened level from its focused trigger row', async () => {
    const user = userEvent.setup();

    renderSwitcher();

    firePointer(getSiteRow(), 'pointerover', { x: 150, y: 40 });
    expect(getSitePanel()).not.toBeNull();

    fireEvent.keyDown(getSiteRow(), { key: 'Escape' });

    expect(getSitePanel()).toBeNull();
    expect(getRootPanel()).not.toBeNull();
    expect(getSiteRow()).toHaveFocus();

    firePointer(getSiteRow(), 'pointerover', { x: 150, y: 40 });
    expect(getSitePanel()).not.toBeNull();

    fireEvent.keyDown(getSiteRow(), { key: 'ArrowLeft' });

    expect(getSitePanel()).toBeNull();
    expect(getRootPanel()).not.toBeNull();

    void user;
  });

  it('should close the whole switcher once on an outside press', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    const Harness = () => {
      const [isOpen, setIsOpen] = useState(true);

      return (
        <AppSwitcher
          isOpen={isOpen}
          onOpenChange={(next) => {
            onOpenChange(next);
            setIsOpen(next);
          }}
          sites={flyoutSites}
          defaultSelectedSite={siteA}
          control={control}
        />
      );
    };

    render(<Harness />);

    await openSiteFlyout(user);
    expect(getSitePanel()).not.toBeNull();

    onOpenChange.mockClear();

    await user.click(document.body);

    await waitFor(() => {
      expect(getRootPanel()).toBeNull();
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('should stay open when focus and clicks enter a newer Koobiq overlay', async () => {
    const user = userEvent.setup();

    const showPopoverRef: { current: (() => void) | null } = {
      current: null,
    };

    const Harness = () => {
      const [isPopoverOpen, setIsPopoverOpen] = useState(false);

      showPopoverRef.current = () => setIsPopoverOpen(true);

      return (
        <>
          <AppSwitcher
            defaultOpen
            sites={flyoutSites}
            defaultSelectedSite={siteA}
            control={control}
          />
          <Popover isOpen={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
            <button type="button">Inside popover</button>
          </Popover>
        </>
      );
    };

    render(<Harness />);

    await openSiteFlyout(user);
    expect(getSitePanel()).not.toBeNull();

    act(() => showPopoverRef.current?.());

    const inside = await screen.findByRole('button', {
      name: 'Inside popover',
    });

    await user.click(inside);

    expect(getRootPanel()).not.toBeNull();
    expect(getSitePanel()).not.toBeNull();

    inside.focus();

    expect(inside).toHaveFocus();
    expect(getRootPanel()).not.toBeNull();
    expect(getSitePanel()).not.toBeNull();
  });

  it('should close flyouts when the pointer returns to search or the current list', async () => {
    const user = userEvent.setup();

    renderSwitcher({ sites: searchSites });

    firePointer(getSiteRow(), 'pointerover', { x: 150, y: 40 });
    expect(getSitePanel()).not.toBeNull();

    await user.hover(screen.getByRole('searchbox'));

    expect(getSitePanel()).toBeNull();
    expect(getRootPanel()).not.toBeNull();

    firePointer(getSiteRow(), 'pointerover', { x: 150, y: 40 });
    expect(getSitePanel()).not.toBeNull();

    await user.hover(screen.getByRole('menuitem', { name: 'Shared A' }));

    expect(getSitePanel()).toBeNull();
    expect(getRootPanel()).not.toBeNull();
  });

  it('should close a flyout when search becomes active', async () => {
    const user = userEvent.setup();

    renderSwitcher({ sites: searchSites });

    firePointer(getSiteRow(), 'pointerover', { x: 150, y: 40 });
    expect(getSitePanel()).not.toBeNull();

    const searchBox = screen.getByRole('searchbox');

    act(() => searchBox.focus());
    await user.keyboard('Mail');

    expect(getSitePanel()).toBeNull();
    expect(getRootPanel()).not.toBeNull();
    expect(searchBox).toHaveValue('Mail');
  });

  it('should ignore scrolling inside a flyout panel', async () => {
    const user = userEvent.setup();

    renderSwitcher();
    await openSiteFlyout(user);

    fireEvent.scroll(getSitePanel()!);

    expect(getRootPanel()).not.toBeNull();
    expect(getSitePanel()).not.toBeNull();
  });

  it('should keep the original owner after crossing another site on the way in', async () => {
    const user = userEvent.setup();
    const onSelectedSiteChange = vi.fn();
    const onSelectedAppChange = vi.fn();

    stubRects();

    renderSwitcher({ onSelectedSiteChange, onSelectedAppChange });

    firePointer(getSiteRow(), 'pointerover', { x: 150, y: 40 });
    expect(getSitePanel()).not.toBeNull();

    const siteBRow = getSiteRow();
    const siteCRow = screen.getByRole('menuitem', { name: 'Site C' });

    firePointer(siteBRow, 'pointerout', { x: 100, y: 40 });
    firePointer(document, 'pointermove', { x: 150, y: 40 });
    firePointer(siteCRow, 'pointerover', { x: 150, y: 40 });

    firePointer(getSitePanel()!, 'pointerover', { x: 210, y: 40 });

    await new Promise((resolve) => setTimeout(resolve, 80));

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();

    await user.click(getSiteBAppRow());

    expect(onSelectedSiteChange).toHaveBeenCalledWith(siteB);
    expect(onSelectedAppChange).toHaveBeenCalledWith(sharedB);
  });
});

describe('AppSwitcher flyout selection and focus recovery', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('should update the site then the app once, by identity, before navigation', async () => {
    const user = userEvent.setup();
    const events: string[] = [];

    renderSwitcher({
      defaultSelectedApp: sharedA,
      onSelectedSiteChange: () => events.push('site'),
      onSelectedAppChange: () => events.push('app'),
    });

    await openSiteFlyout(user);
    await user.click(getSiteBAppRow());

    expect(events).toEqual(['site', 'app']);
    expect(getSitePanel()).toBeNull();
    expect(getRootPanel()).not.toBeNull();

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Shared B' })).toHaveFocus();
    });
  });

  it('should not report the same selected app object again', async () => {
    const user = userEvent.setup();
    const onSelectedSiteChange = vi.fn();
    const onSelectedAppChange = vi.fn();

    renderSwitcher({
      defaultSelectedApp: sharedB,
      onSelectedSiteChange,
      onSelectedAppChange,
    });

    await openSiteFlyout(user);
    await user.click(getSiteBAppRow());

    expect(onSelectedSiteChange).toHaveBeenCalledTimes(1);
    expect(onSelectedAppChange).not.toHaveBeenCalled();
  });

  it('should close both flyouts but not the root after a group pick', async () => {
    const user = userEvent.setup();

    renderSwitcher();
    await openSiteFlyout(user);

    await user.click(getMailGroupRow());

    const mail1 = within(getGroupPanel()!).getByRole('menuitem', {
      name: 'Mail 1',
    });

    await user.click(mail1);

    expect(getGroupPanel()).toBeNull();
    expect(getSitePanel()).toBeNull();
    expect(getRootPanel()).not.toBeNull();

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Mail 1' })).toHaveFocus();
    });
  });

  it('should support a keyboard pick', async () => {
    const user = userEvent.setup();

    renderSwitcher();
    await openSiteFlyout(user);

    const sharedBRow = getSiteBAppRow();

    act(() => sharedBRow.focus());
    await user.keyboard('{Enter}');

    expect(getSitePanel()).toBeNull();

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Shared B' })).toHaveFocus();
    });
  });

  it('reveals a recovered root row after picking an app near the end of a long site list', async () => {
    const user = userEvent.setup();

    const longSiteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: Array.from({ length: 6 }, (_, index) => ({
        id: `long-${index + 1}`,
        name: `Long ${index + 1}`,
      })),
    };

    renderSwitcher({ sites: [siteA, longSiteB] });

    const panel = getRootPanel()!;

    Object.defineProperty(panel, 'scrollHeight', {
      configurable: true,
      value: 600,
    });

    Object.defineProperty(panel, 'clientHeight', {
      configurable: true,
      value: 260,
    });

    panel.style.overflowY = 'auto';
    panel.scrollTop = 0;

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this === panel || this.dataset.slot === 'app-switcher') {
          return mockRect({
            top: 40,
            bottom: 300,
            height: 260,
            left: 0,
            right: 320,
            width: 320,
          });
        }

        if (this.dataset.appSwitcherRow?.includes('long-6')) {
          return mockRect({
            top: 400,
            bottom: 450,
            height: 50,
            left: 0,
            right: 320,
            width: 320,
          });
        }

        return mockRect({
          top: 40,
          bottom: 60,
          height: 20,
          left: 0,
          right: 320,
          width: 320,
        });
      }
    );

    await user.click(getSiteRow());

    await user.click(
      await within(getSitePanel()!).findByRole('menuitem', {
        name: 'Long 6',
      })
    );

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Long 6' })).toHaveFocus();
    });

    expect(panel.scrollTop).toBe(150);
  });

  it('should rehome focus after a delayed controlled selection removes the opener', async () => {
    const user = userEvent.setup();

    const applyRef: { current: (() => void) | null } = { current: null };

    const Harness = () => {
      const [selection, setSelection] = useState({
        site: siteA as AppSwitcherSite,
        app: sharedA as AppSwitcherApp,
      });

      applyRef.current = () => setSelection({ site: siteB, app: sharedB });

      return (
        <AppSwitcher
          defaultOpen
          sites={flyoutSites}
          selectedSite={selection.site}
          selectedApp={selection.app}
          onSelectedSiteChange={() => undefined}
          onSelectedAppChange={() => undefined}
          control={control}
        />
      );
    };

    render(<Harness />);

    await openSiteFlyout(user);
    await user.click(getSiteBAppRow());

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Site B' })).toHaveFocus();
    });

    act(() => applyRef.current?.());

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Shared B' })).toHaveFocus();
    });

    expect(
      screen.queryByRole('menuitem', { name: 'Site B' })
    ).not.toBeInTheDocument();

    expect(getRootPanel()).not.toBeNull();
  });
});

describe('AppSwitcher accessibility', () => {
  let restoreGetComputedStyle: (() => void) | undefined;

  beforeAll(() => {
    const getComputedStyle = window.getComputedStyle;

    // jsdom logs a "Not implemented" error for pseudo-element styles, which
    // axe reads for its color-contrast analysis. Ignoring the pseudo-element
    // argument silences the noise; the default axe rule set still runs and no
    // rules are disabled by the test.
    const spy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((element) => getComputedStyle.call(window, element));

    restoreGetComputedStyle = () => spy.mockRestore();
  });

  afterAll(() => {
    restoreGetComputedStyle?.();
    vi.useRealTimers();
  });

  const renderOpenSwitcher = (
    sites: readonly AppSwitcherSite[],
    props: Partial<AppSwitcherBaseProps> = {}
  ) =>
    render(
      <Provider locale="en-US">
        <AppSwitcher
          defaultOpen
          sites={sites}
          data-testid="panel"
          control={control}
          {...props}
        />
      </Provider>
    );

  it('has no axe violations with a single site', async () => {
    renderOpenSwitcher([siteA]);

    const panel = await screen.findByTestId('panel');

    const results = await axe.run(panel);

    expect(results.violations).toEqual([]);
  });

  it('has no axe violations with multiple sites', async () => {
    renderOpenSwitcher(flyoutSites, { defaultSelectedSite: siteA });

    const panel = await screen.findByTestId('panel');

    const results = await axe.run(panel);

    expect(results.violations).toEqual([]);
  });

  it('has no axe violations with matching search results', async () => {
    const user = userEvent.setup();

    renderOpenSwitcher(searchSites);

    const panel = await screen.findByTestId('panel');

    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'Mail');

    await screen.findByRole('menuitem', { name: 'Mail 1' });

    const results = await axe.run(panel);

    expect(results.violations).toEqual([]);
  });

  it('keeps only menu items and presentation wrappers inside the menu role', () => {
    renderOpenSwitcher(flyoutSites, {
      defaultSelectedSite: siteA,
      defaultSelectedApp: sharedA,
    });

    const panel = screen.getByTestId('panel');
    const menu = within(panel).getByRole('menu');

    const roles = Array.from(menu.querySelectorAll('[role]'), (element) =>
      element.getAttribute('role')
    );

    expect(roles).toContain('menuitem');

    expect(roles.every((role) => role === 'menuitem' || role === 'none')).toBe(
      true
    );

    const siteRow = within(menu).getByRole('menuitem', { name: 'Site B' });

    expect(siteRow).toHaveAttribute('aria-haspopup', 'menu');
    expect(siteRow).toHaveAttribute('aria-expanded', 'false');

    const appRow = within(menu).getByRole('menuitem', { name: 'Shared A' });

    expect(appRow).toHaveAttribute('aria-current', 'true');
  });

  it('conveys inline group expansion without haspopup', () => {
    renderOpenSwitcher([
      { id: 'group-site', name: 'Group Site', apps: mailApps },
    ]);

    const panel = screen.getByTestId('panel');
    const menu = within(panel).getByRole('menu');

    const groupRow = within(menu).getByRole('menuitem', { name: 'Mail' });

    expect(groupRow).toHaveAttribute('aria-expanded', 'true');
    expect(groupRow).not.toHaveAttribute('aria-haspopup');

    expect(
      within(menu).getAllByRole('menuitem', { name: 'Mail 1' })
    ).toHaveLength(1);
  });

  it('keeps search and the live status outside the menu', async () => {
    const user = userEvent.setup();

    renderOpenSwitcher(searchSites);

    const panel = screen.getByTestId('panel');
    const menu = within(panel).getByRole('menu');

    const searchbox = screen.getByRole('searchbox', { name: 'Search' });

    expect(menu.contains(searchbox)).toBe(false);

    await user.type(searchbox, 'Mail');

    await screen.findByRole('menuitem', { name: 'Mail 1' });

    // The menu node is recreated for the search results, so re-query it.
    const resultsMenu = within(panel).getByRole('menu');
    const status = within(panel).getByRole('status');

    expect(resultsMenu.contains(status)).toBe(false);
  });
});

describe('AppSwitcher inside Popover', () => {
  it('opens a site flyout and chains Escape one level at a time', async () => {
    const user = userEvent.setup();

    const Harness = () => {
      const [portalNode, setPortalNode] = useState<HTMLDivElement | null>(null);
      const [isOpen, setIsOpen] = useState(true);

      return (
        <Popover
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          control={(props) => <Button {...props}>Host popover</Button>}
        >
          <div ref={setPortalNode}>
            <AppSwitcher
              defaultOpen
              portalContainer={portalNode ?? undefined}
              data-testid="nested-switcher"
              sites={flyoutSites}
              defaultSelectedSite={siteA}
              control={control}
            />
          </div>
        </Popover>
      );
    };

    render(<Harness />);

    const root = await screen.findByTestId('nested-switcher');

    await user.click(within(root).getByRole('menuitem', { name: /Site B/ }));

    expect(
      await screen.findByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('menuitem', { name: 'Shared B' })
    ).not.toBeInTheDocument();

    expect(screen.getByTestId('nested-switcher')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('nested-switcher')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});

describe('AppSwitcher newer overlay boundary', () => {
  it('should close when a sibling inside the enclosing Popover is clicked and keep its focus', async () => {
    const user = userEvent.setup();

    const Harness = () => {
      const [portalNode, setPortalNode] = useState<HTMLDivElement | null>(null);

      return (
        <Popover control={(props) => <Button {...props}>Host popover</Button>}>
          <div ref={setPortalNode}>
            {portalNode ? (
              <AppSwitcher
                defaultOpen
                portalContainer={portalNode}
                data-testid="in-dialog-switcher"
                sites={flyoutSites}
                defaultSelectedSite={siteA}
                control={control}
              />
            ) : null}
          </div>
          <Button>Sibling in dialog</Button>
        </Popover>
      );
    };

    render(<Harness />);

    await user.click(screen.getByRole('button', { name: 'Host popover' }));
    await screen.findByTestId('in-dialog-switcher');

    const sibling = await screen.findByRole('button', {
      name: 'Sibling in dialog',
    });

    await user.click(sibling);

    await waitFor(() => {
      expect(
        screen.queryByTestId('in-dialog-switcher')
      ).not.toBeInTheDocument();
    });

    expect(sibling).toHaveFocus();
  });

  it('should close when a plain later sibling in a custom portal host is clicked', async () => {
    const user = userEvent.setup();
    const host = document.createElement('div');
    document.body.append(host);

    render(
      <>
        <AppSwitcher
          defaultOpen
          portalContainer={host}
          sites={flyoutSites}
          defaultSelectedSite={siteA}
          data-testid="custom-host-switcher"
          control={control}
        />
        <button type="button">Plain portal sibling</button>
      </>,
      { container: host }
    );

    await screen.findByTestId('custom-host-switcher');

    await user.click(
      screen.getByRole('button', { name: 'Plain portal sibling' })
    );

    await waitFor(() => {
      expect(
        screen.queryByTestId('custom-host-switcher')
      ).not.toBeInTheDocument();
    });

    host.remove();
  });

  it('should stay open when focus and clicks enter a newer Popover in an earlier portal host', async () => {
    const user = userEvent.setup();
    const earlierHost = document.createElement('div');
    const switcherHost = document.createElement('div');
    document.body.append(earlierHost, switcherHost);

    const showPopoverRef: { current: (() => void) | null } = { current: null };

    const Harness = () => {
      const [popoverOpen, setPopoverOpen] = useState(false);

      showPopoverRef.current = () => setPopoverOpen(true);

      return (
        <>
          <Button onPress={() => setPopoverOpen(true)}>
            Open earlier popover
          </Button>
          <Popover
            isOpen={popoverOpen}
            onOpenChange={setPopoverOpen}
            portalContainer={earlierHost}
            control={(props) => <Button {...props}>Earlier popover</Button>}
          >
            <Button>Earlier popover action</Button>
          </Popover>
          <AppSwitcher
            defaultOpen
            portalContainer={switcherHost}
            sites={flyoutSites}
            defaultSelectedSite={siteA}
            data-testid="separate-host-switcher"
            control={control}
          />
        </>
      );
    };

    render(<Harness />);

    await screen.findByTestId('separate-host-switcher');
    act(() => showPopoverRef.current?.());

    const action = await screen.findByRole('button', {
      name: 'Earlier popover action',
    });

    await user.click(action);

    expect(action).toHaveFocus();
    expect(screen.getByTestId('separate-host-switcher')).toBeInTheDocument();

    earlierHost.remove();
    switcherHost.remove();
  });
});

describe('AppSwitcher keyboard flyout entry', () => {
  it('moves focus into site and group flyouts on Enter, and keeps it on the trigger on pointer click', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher
        defaultOpen
        sites={flyoutSites}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    const siteRow = await screen.findByRole('menuitem', { name: 'Site B' });
    act(() => siteRow.focus());

    await user.keyboard('{Enter}');

    const mailGroup = await screen.findByRole('menuitem', { name: 'Mail' });
    expect(mailGroup).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    const sharedB = screen.getByRole('menuitem', { name: 'Shared B' });
    expect(sharedB).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(mailGroup).toHaveFocus();

    await user.keyboard(' ');
    const mail1 = await screen.findByRole('menuitem', { name: 'Mail 1' });
    expect(mail1).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(mailGroup).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(siteRow).toHaveFocus();

    await user.click(siteRow);

    expect(
      await screen.findByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();

    expect(siteRow).toHaveFocus();
  });

  it('navigates into a keyboard-opened flyout with ArrowLeft in RTL', async () => {
    const user = userEvent.setup();

    render(
      <Provider locale="ar-AE">
        <AppSwitcher
          defaultOpen
          sites={flyoutSites}
          defaultSelectedSite={siteA}
          control={control}
        />
      </Provider>
    );

    const siteRow = await screen.findByRole('menuitem', { name: 'Site B' });
    act(() => siteRow.focus());

    await user.keyboard('{ArrowRight}');

    expect(
      screen.queryByRole('menuitem', { name: 'Mail' })
    ).not.toBeInTheDocument();

    await user.keyboard('{ArrowLeft}');

    const mailGroup = await screen.findByRole('menuitem', { name: 'Mail' });
    expect(mailGroup).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Shared B' })).toHaveFocus();
  });
});

describe('AppSwitcher live sites', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('keeps a synthetic group open across immutable refresh, restores focus when it disappears, and emits fresh site data', async () => {
    const user = userEvent.setup();
    const onSelectedSiteChange = vi.fn();

    const refreshedSiteB: AppSwitcherSite = {
      ...siteB,
      apps: siteB.apps.map((app) => ({ ...app })),
    };

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={flyoutSites}
        defaultSelectedSite={siteA}
        onSelectedSiteChange={onSelectedSiteChange}
        control={control}
      />
    );

    await user.click(await screen.findByRole('menuitem', { name: 'Site B' }));

    const mailGroupRow = await screen.findByRole('menuitem', { name: 'Mail' });
    act(() => mailGroupRow.focus());
    await user.keyboard('{Enter}');

    const mail1 = await screen.findByRole('menuitem', { name: 'Mail 1' });
    expect(mail1).toHaveFocus();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, refreshedSiteB, siteC]}
        defaultSelectedSite={refreshedSiteB}
        onSelectedSiteChange={onSelectedSiteChange}
        control={control}
      />
    );

    const refreshedMail1 = await screen.findByRole('menuitem', {
      name: 'Mail 1',
    });

    expect(refreshedMail1).toBeInTheDocument();

    const ungroupedSiteB: AppSwitcherSite = {
      ...refreshedSiteB,
      apps: refreshedSiteB.apps.filter((app) => app.id !== 'mail-4'),
    };

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, ungroupedSiteB, siteC]}
        defaultSelectedSite={siteA}
        onSelectedSiteChange={onSelectedSiteChange}
        control={control}
      />
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('menuitem', { name: 'Mail' })
      ).not.toBeInTheDocument();
    });

    const sitePanel = document.querySelector<HTMLElement>(
      '[data-slot="app-switcher-site-flyout"]'
    );

    expect(sitePanel).not.toBeNull();
    expect(sitePanel).toContainElement(document.activeElement as HTMLElement);

    await user.click(screen.getByRole('menuitem', { name: 'Mail 1' }));
    expect(onSelectedSiteChange).toHaveBeenCalledWith(ungroupedSiteB);
  });

  it('keeps focus on a surviving non-first site row when the open group disappears', async () => {
    const user = userEvent.setup();
    const onSelectedSiteChange = vi.fn();

    const extraB: AppSwitcherApp = { id: 'extra-b', name: 'Extra B' };

    const siteWithExtra: AppSwitcherSite = {
      ...siteB,
      apps: [sharedB, extraB, ...mailApps],
    };

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteWithExtra, siteC]}
        defaultSelectedSite={siteA}
        onSelectedSiteChange={onSelectedSiteChange}
        control={control}
      />
    );

    await user.click(await screen.findByRole('menuitem', { name: 'Site B' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Mail' }));
    await screen.findByRole('menuitem', { name: 'Mail 1' });

    const siteExtra = within(getSitePanel()!).getByRole('menuitem', {
      name: 'Extra B',
    });

    act(() => siteExtra.focus());
    expect(siteExtra).toHaveFocus();

    const ungroupedSiteB: AppSwitcherSite = {
      ...siteWithExtra,
      apps: siteWithExtra.apps.filter((app) => app.id !== 'mail-4'),
    };

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, ungroupedSiteB, siteC]}
        defaultSelectedSite={siteA}
        onSelectedSiteChange={onSelectedSiteChange}
        control={control}
      />
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('menuitem', { name: 'Mail' })
      ).not.toBeInTheDocument();
    });

    expect(siteExtra).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(onSelectedSiteChange).toHaveBeenCalledWith(ungroupedSiteB);
  });

  it('restores focus inside the site panel when a hover-opened focused group opener is removed', async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={flyoutSites}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    await user.click(await screen.findByRole('menuitem', { name: 'Site B' }));

    const mailRow = within(getSitePanel()!).getByRole('menuitem', {
      name: 'Mail',
    });

    firePointer(mailRow, 'pointerover', { x: 250, y: 60 });
    expect(getGroupPanel()).not.toBeNull();

    act(() => mailRow.focus());
    expect(mailRow).toHaveFocus();

    const ungroupedSiteB: AppSwitcherSite = {
      ...siteB,
      apps: siteB.apps.filter((app) => app.id !== 'mail-4'),
    };

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, ungroupedSiteB, siteC]}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    await waitFor(() => {
      expect(getGroupPanel()).toBeNull();
    });

    expect(getSitePanel()).not.toBeNull();

    expect(getSitePanel()).toContainElement(
      document.activeElement as HTMLElement
    );
  });

  it('keeps focus in a newer Koobiq Popover when the open group disappears', async () => {
    const user = userEvent.setup();
    const earlierHost = document.createElement('div');
    document.body.append(earlierHost);

    const showPopoverRef: { current: (() => void) | null } = { current: null };

    const removeGroupRef: { current: (() => void) | null } = {
      current: null,
    };

    const Harness = () => {
      const [popoverOpen, setPopoverOpen] = useState(false);

      const [currentSites, setCurrentSites] =
        useState<readonly AppSwitcherSite[]>(flyoutSites);

      showPopoverRef.current = () => setPopoverOpen(true);

      removeGroupRef.current = () =>
        setCurrentSites([
          siteA,
          {
            ...siteB,
            apps: siteB.apps.filter((app) => app.id !== 'mail-4'),
          },
          siteC,
        ]);

      return (
        <>
          <Button onPress={() => setPopoverOpen(true)}>
            Open earlier popover
          </Button>
          <Popover
            isOpen={popoverOpen}
            onOpenChange={setPopoverOpen}
            portalContainer={earlierHost}
            control={(props) => <Button {...props}>Earlier popover</Button>}
          >
            <Button>Earlier popover action</Button>
          </Popover>
          <AppSwitcher
            defaultOpen
            sites={currentSites}
            defaultSelectedSite={siteA}
            control={control}
          />
        </>
      );
    };

    render(<Harness />);

    await user.click(await screen.findByRole('menuitem', { name: 'Site B' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Mail' }));
    await screen.findByRole('menuitem', { name: 'Mail 1' });

    act(() => showPopoverRef.current?.());

    const action = await screen.findByRole('button', {
      name: 'Earlier popover action',
    });

    await user.click(action);
    expect(action).toHaveFocus();

    act(() => removeGroupRef.current?.());

    await waitFor(() => {
      expect(getGroupPanel()).toBeNull();
    });

    expect(action).toHaveFocus();
    expect(getRootPanel()).not.toBeNull();
    earlierHost.remove();
  });

  it('does not steal focus from a newer overlay when the open site is removed', async () => {
    const user = userEvent.setup();
    const outside = document.createElement('button');
    outside.type = 'button';
    outside.textContent = 'Newer overlay action';
    document.body.append(outside);

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={flyoutSites}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    await user.click(await screen.findByRole('menuitem', { name: 'Site B' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Mail' }));
    await screen.findByRole('menuitem', { name: 'Mail 1' });

    act(() => outside.focus());
    expect(outside).toHaveFocus();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteC]}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('menuitem', { name: 'Mail 1' })
      ).not.toBeInTheDocument();
    });

    expect(outside).toHaveFocus();
    outside.remove();
  });

  it('closes the open flyout when its site is removed and uses refreshed data on same-id updates', async () => {
    const user = userEvent.setup();
    const onSelectedSiteChange = vi.fn();
    const onSelectedAppChange = vi.fn();

    const updatedSiteB: AppSwitcherSite = {
      ...siteB,
      name: 'Site B renamed',
      apps: [{ id: 'fresh', name: 'Fresh B app' }],
    };

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={flyoutSites}
        defaultSelectedSite={siteA}
        onSelectedSiteChange={onSelectedSiteChange}
        onSelectedAppChange={onSelectedAppChange}
        control={control}
      />
    );

    await user.click(await screen.findByRole('menuitem', { name: 'Site B' }));

    expect(
      await screen.findByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, updatedSiteB, siteC]}
        defaultSelectedSite={siteA}
        onSelectedSiteChange={onSelectedSiteChange}
        onSelectedAppChange={onSelectedAppChange}
        control={control}
      />
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Fresh B app' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('menuitem', { name: 'Fresh B app' }));
    expect(onSelectedSiteChange).toHaveBeenCalledWith(updatedSiteB);
    expect(onSelectedAppChange).toHaveBeenCalledWith(updatedSiteB.apps[0]);

    await user.click(screen.getByRole('menuitem', { name: 'Site C' }));

    expect(
      await screen.findByRole('menuitem', { name: 'Remote C' })
    ).toBeInTheDocument();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, updatedSiteB]}
        defaultSelectedSite={siteA}
        onSelectedSiteChange={onSelectedSiteChange}
        control={control}
      />
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('menuitem', { name: 'Remote C' })
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByRole('menuitem', { name: 'Fresh B app' })
    ).toHaveAttribute('aria-current', 'true');
  });

  it('restores focus to a surviving site flyout row when the focused row disappears', async () => {
    const user = userEvent.setup();

    const siteD: AppSwitcherSite = {
      id: 'site-d',
      name: 'Site D',
      apps: [
        { id: 'first', name: 'First D' },
        { id: 'second', name: 'Second D' },
      ],
    };

    const refreshedSiteD: AppSwitcherSite = {
      id: 'site-d',
      name: 'Site D',
      apps: [{ id: 'first', name: 'First D' }],
    };

    const tree = (target: AppSwitcherSite) => (
      <AppSwitcher
        defaultOpen
        sites={[siteA, target]}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    const { rerender } = render(tree(siteD));

    await user.click(await screen.findByRole('menuitem', { name: 'Site D' }));

    const secondRow = await within(getSitePanel()!).findByRole('menuitem', {
      name: 'Second D',
    });

    act(() => secondRow.focus());

    expect(secondRow).toHaveFocus();

    rerender(tree(refreshedSiteD));

    await waitFor(() => {
      expect(
        within(getSitePanel()!).getByRole('menuitem', { name: 'First D' })
      ).toHaveFocus();
    });
  });

  it('restores focus to a surviving group flyout row when refreshed aliases drop the focused row', async () => {
    const user = userEvent.setup();

    const nestedSite: AppSwitcherSite = {
      id: 'site-nested',
      name: 'Nested site',
      apps: [
        {
          id: 'workspace',
          name: 'Workspace',
          aliases: [
            { id: 'alpha', name: 'Alpha' },
            { id: 'beta', name: 'Beta' },
          ],
        },
      ],
    };

    const refreshedNestedSite: AppSwitcherSite = {
      id: 'site-nested',
      name: 'Nested site',
      apps: [
        {
          id: 'workspace',
          name: 'Workspace',
          aliases: [{ id: 'alpha', name: 'Alpha' }],
        },
      ],
    };

    const tree = (target: AppSwitcherSite) => (
      <AppSwitcher
        defaultOpen
        sites={[siteA, target]}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    const { rerender } = render(tree(nestedSite));

    await user.click(screen.getByRole('menuitem', { name: 'Nested site' }));

    await user.click(
      await screen.findByRole('menuitem', { name: 'Workspace' })
    );

    const groupPanel = getGroupPanel()!;

    const betaRow = await within(groupPanel).findByRole('menuitem', {
      name: 'Beta',
    });

    act(() => betaRow.focus());

    expect(betaRow).toHaveFocus();

    rerender(tree(refreshedNestedSite));

    await waitFor(() => {
      expect(
        within(getGroupPanel()!).getByRole('menuitem', { name: 'Alpha' })
      ).toHaveFocus();
    });
  });

  it('closes a site flyout when its opener disappears after a controlled selection change', async () => {
    const user = userEvent.setup();
    const applyRef: { current: (() => void) | null } = { current: null };

    const Harness = () => {
      const [selection, setSelection] = useState({
        site: siteA as AppSwitcherSite,
        app: sharedA as AppSwitcherApp,
      });

      applyRef.current = () => setSelection({ site: siteB, app: sharedB });

      return (
        <AppSwitcher
          defaultOpen
          sites={flyoutSites}
          selectedSite={selection.site}
          selectedApp={selection.app}
          control={control}
        />
      );
    };

    render(<Harness />);

    await user.click(await screen.findByRole('menuitem', { name: 'Site B' }));
    expect(getSitePanel()).not.toBeNull();
    expect(getSiteBAppRow()).toBeInTheDocument();

    act(() => applyRef.current?.());

    await waitFor(() => {
      expect(getSitePanel()).toBeNull();
    });

    await waitFor(() => {
      const root = getRootPanel();

      expect(root).not.toBeNull();
      expect(root).toContainElement(document.activeElement as HTMLElement);
    });
  });

  it('closes a site flyout when reducing sites removes its surviving opener', async () => {
    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteB]}
        selectedSite={siteA}
        control={control}
      />
    );

    fireEvent.click(await screen.findByRole('menuitem', { name: 'Site B' }));

    expect(getSitePanel()).not.toBeNull();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteB]}
        selectedSite={siteB}
        control={control}
      />
    );

    await waitFor(() => {
      expect(getSitePanel()).toBeNull();
    });
  });

  it('restores focus to the root when the open site is removed while a flyout row is focused', async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={flyoutSites}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    await user.click(await screen.findByRole('menuitem', { name: 'Site B' }));

    const focusedRow = within(getSitePanel()!).getByRole('menuitem', {
      name: 'Shared B',
    });

    act(() => {
      focusedRow.focus();
    });

    expect(focusedRow).toHaveFocus();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteC]}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    await waitFor(() => {
      expect(getSitePanel()).toBeNull();
    });

    const root = getRootPanel();

    expect(root).not.toBeNull();
    expect(root).toContainElement(document.activeElement as HTMLElement);
  });

  it('preserves focus moved by onOpenChange when tabbing out of a flyout', async () => {
    const user = userEvent.setup();
    const outside = document.createElement('button');

    outside.type = 'button';
    outside.textContent = 'Outside control';
    document.body.append(outside);

    const onOpenChange = vi.fn((open: boolean) => {
      if (!open) outside.focus();
    });

    renderSwitcher({ onOpenChange });

    await openSiteFlyout(user);

    await user.click(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Mail' })
    );

    const mailRow = await within(getGroupPanel()!).findByRole('menuitem', {
      name: 'Mail 1',
    });

    act(() => {
      mailRow.focus();
    });

    expect(mailRow).toHaveFocus();

    await user.keyboard('{Tab}');

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(outside).toHaveFocus();
    outside.remove();
  });

  it('resolves a queued site switch against refreshed sites when the timer fires', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    stubRects();

    const onSelectedSiteChange = vi.fn();

    const refreshedSiteC: AppSwitcherSite = {
      ...siteC,
      apps: [{ id: 'c1', name: 'Remote C refreshed' }],
    };

    const tree = (currentSites: readonly AppSwitcherSite[]) => (
      <AppSwitcher
        defaultOpen
        sites={currentSites}
        defaultSelectedSite={siteA}
        onSelectedSiteChange={onSelectedSiteChange}
        control={control}
      />
    );

    const { rerender } = render(tree(flyoutSites));

    fireEvent.click(getSiteRow());

    const siteBRow = getSiteRow();
    const siteCRow = screen.getByRole('menuitem', { name: 'Site C' });

    firePointer(siteBRow, 'pointerout', { x: 100, y: 40 });
    firePointer(document, 'pointermove', { x: 150, y: 40 });
    firePointer(siteCRow, 'pointerover', { x: 150, y: 40 });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();

    rerender(tree([siteA, siteB, refreshedSiteC]));

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(50);
    });

    const refreshedRow = within(getSitePanel()!).getByRole('menuitem', {
      name: 'Remote C refreshed',
    });

    expect(refreshedRow).toBeInTheDocument();

    fireEvent.click(refreshedRow);

    expect(onSelectedSiteChange).toHaveBeenCalledWith(refreshedSiteC);
  });

  it('rejects a queued site switch when its target is removed before the timer fires', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    stubRects();

    const tree = (currentSites: readonly AppSwitcherSite[]) => (
      <AppSwitcher
        defaultOpen
        sites={currentSites}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    const { rerender } = render(tree(flyoutSites));

    fireEvent.click(getSiteRow());

    const siteBRow = getSiteRow();
    const siteCRow = screen.getByRole('menuitem', { name: 'Site C' });

    firePointer(siteBRow, 'pointerout', { x: 100, y: 40 });
    firePointer(document, 'pointermove', { x: 150, y: 40 });
    firePointer(siteCRow, 'pointerover', { x: 150, y: 40 });

    rerender(tree([siteA, siteB]));

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Shared B' })
    ).toBeInTheDocument();

    expect(
      within(getSitePanel()!).queryByRole('menuitem', { name: 'Remote C' })
    ).toBeNull();
  });

  it('resolves a queued group switch against refreshed groups when the timer fires', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    stubRects();

    const makeGroupSite = (secondGroupAppName: string): AppSwitcherSite => ({
      id: 'site-g',
      name: 'Grouped site',
      apps: [
        {
          id: 'group-one',
          name: 'Group One',
          aliases: [
            { id: 'g1a', name: 'One A' },
            { id: 'g1b', name: 'One B' },
          ],
        },
        {
          id: 'group-two',
          name: 'Group Two',
          aliases: [
            { id: 'g2a', name: secondGroupAppName },
            { id: 'g2b', name: 'Two B' },
          ],
        },
      ],
    });

    const tree = (groupSite: AppSwitcherSite) => (
      <AppSwitcher
        defaultOpen
        sites={[siteA, groupSite]}
        defaultSelectedSite={siteA}
        control={control}
      />
    );

    const { rerender } = render(tree(makeGroupSite('Old two')));

    fireEvent.click(screen.getByRole('menuitem', { name: 'Grouped site' }));

    fireEvent.click(
      within(getSitePanel()!).getByRole('menuitem', { name: 'Group One' })
    );

    expect(getGroupPanel()).not.toBeNull();

    expect(
      within(getGroupPanel()!).getByRole('menuitem', { name: 'One A' })
    ).toBeInTheDocument();

    const groupOneRow = within(getSitePanel()!).getByRole('menuitem', {
      name: 'Group One',
    });

    const groupTwoRow = within(getSitePanel()!).getByRole('menuitem', {
      name: 'Group Two',
    });

    firePointer(groupOneRow, 'pointerout', { x: 100, y: 40 });
    firePointer(document, 'pointermove', { x: 150, y: 40 });
    firePointer(groupTwoRow, 'pointerover', { x: 150, y: 40 });

    expect(
      within(getGroupPanel()!).getByRole('menuitem', { name: 'One A' })
    ).toBeInTheDocument();

    rerender(tree(makeGroupSite('Fresh two')));

    expect(
      within(getGroupPanel()!).getByRole('menuitem', { name: 'One A' })
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(50);
    });

    expect(
      within(getGroupPanel()!).getByRole('menuitem', { name: 'Fresh two' })
    ).toBeInTheDocument();

    expect(
      within(getGroupPanel()!).queryByRole('menuitem', { name: 'Old two' })
    ).toBeNull();
  });
});
