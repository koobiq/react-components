import { createRef, useRef } from 'react';
import type { CSSProperties, ReactNode, Ref } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Highlight } from '../Highlight';
import { Form, useListData } from '../index';
import { Provider } from '../Provider';
import type { TagInputAddContext } from '../TagInput';

import { TagAutocomplete } from './index';
import type { TagAutocompleteProps } from './types';

type TagItem = { id: string; name: string };

type HarnessProps = {
  initialTags?: TagItem[];
  suggestions?: TagItem[];
  className?: string;
  style?: CSSProperties;
  fieldRef?: Ref<HTMLInputElement>;
  startAddon?: ReactNode;
  endAddon?: ReactNode;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  showPlaceholder?: boolean;
  placeholder?: string;
  allowsEmptyCollection?: boolean;
  disableCloseOnSelect?: boolean;
  disableHighlight?: boolean;
  renderListItem?: TagAutocompleteProps<TagItem>['renderListItem'];
  isLoading?: boolean;
  loadingText?: ReactNode;
  noItemsText?: ReactNode;
  onLoadMore?: () => void;
  hideClearButton?: boolean;
  onClear?: () => void;
  disabledKeys?: TagAutocompleteProps<TagItem>['disabledKeys'];
  clearPredicate?: TagAutocompleteProps<TagItem>['clearPredicate'];
  defaultInputValue?: string;
  onInputChange?: (value: string) => void;
  slotProps?: TagAutocompleteProps<TagItem>['slotProps'];
  defaultFilter?: (textValue: string, inputValue: string) => boolean;
  onAdd?: (values: string[], ctx: TagInputAddContext<TagItem>) => void;
};

function Harness(props: HarnessProps) {
  const {
    initialTags = [],
    suggestions = [
      { id: 'react', name: 'React' },
      { id: 'typescript', name: 'TypeScript' },
      { id: 'storybook', name: 'Storybook' },
    ],
    className,
    style,
    fieldRef,
    startAddon,
    endAddon,
    isDisabled,
    isReadOnly,
    showPlaceholder,
    placeholder,
    allowsEmptyCollection,
    disableCloseOnSelect,
    disableHighlight,
    renderListItem,
    isLoading,
    loadingText,
    noItemsText,
    onLoadMore,
    hideClearButton,
    onClear,
    disabledKeys,
    clearPredicate,
    defaultInputValue,
    onInputChange,
    slotProps,
    defaultFilter,
    onAdd: userOnAdd,
  } = props;

  const tags = useListData<TagItem>({
    initialItems: initialTags,
    getKey: (item) => item.id,
  });

  const counter = useRef(0);

  const newTag = (name: string): TagItem => {
    counter.current += 1;

    return { id: `t-${counter.current}-${name}`, name };
  };

  return (
    <TagAutocomplete<TagItem>
      ref={fieldRef}
      aria-label="Tags"
      data-testid="root"
      className={className}
      style={style}
      startAddon={startAddon}
      endAddon={endAddon}
      slotProps={{
        ...slotProps,
        tagInput: {
          ...slotProps?.tagInput,
          slotProps: {
            input: { 'data-testid': 'input' },
            clearButton: { 'aria-label': 'clear-button' },
            ...slotProps?.tagInput?.slotProps,
          },
        },
      }}
      items={tags.items}
      onAdd={(values, ctx) => {
        if (ctx.source === 'suggestion') {
          tags.append(ctx.suggestion);
        } else {
          tags.append(...values.map(newTag));
        }

        userOnAdd?.(values, ctx);
      }}
      onRemove={(keys) => tags.remove(...keys)}
      listItems={suggestions}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      showPlaceholder={showPlaceholder}
      placeholder={placeholder}
      allowsEmptyCollection={allowsEmptyCollection}
      disableCloseOnSelect={disableCloseOnSelect}
      disableHighlight={disableHighlight}
      isLoading={isLoading}
      loadingText={loadingText}
      noItemsText={noItemsText}
      onLoadMore={onLoadMore}
      hideClearButton={hideClearButton}
      onClear={onClear}
      disabledKeys={disabledKeys}
      clearPredicate={clearPredicate}
      defaultInputValue={defaultInputValue}
      onInputChange={onInputChange}
      renderListItem={
        renderListItem ??
        ((item) => (
          <TagAutocomplete.ListItem key={item.id} textValue={item.name}>
            {item.name}
          </TagAutocomplete.ListItem>
        ))
      }
      defaultFilter={defaultFilter}
    >
      {(item) => (
        <TagAutocomplete.Tag key={item.id} textValue={item.name}>
          {item.name}
        </TagAutocomplete.Tag>
      )}
    </TagAutocomplete>
  );
}

const getInput = () => screen.getByTestId<HTMLInputElement>('input');
const queryListbox = () => screen.queryByRole('listbox');

describe('TagAutocomplete', () => {
  it('should accept a ref', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Harness fieldRef={ref} />);

    expect(ref.current).toBe(getInput());
  });

  it('should merge a custom class name with the default ones', () => {
    render(<Harness className="foo" />);

    expect(screen.getByTestId('root')).toHaveClass('foo');
  });

  it('should apply custom styles', () => {
    render(<Harness style={{ padding: 20 }} />);

    expect(screen.getByTestId('root')).toHaveStyle({ padding: '20px' });
  });

  it('does not render the popover until the input is focused', () => {
    render(<Harness />);
    expect(queryListbox()).toBeNull();
  });

  it('exposes combobox semantics while the popover is closed', () => {
    render(<Harness />);

    const input = getInput();

    expect(input).toHaveAttribute('role', 'combobox');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).not.toHaveAttribute('aria-controls');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).toHaveAttribute('autocorrect', 'off');
    expect(input).toHaveAttribute('spellcheck', 'false');
  });

  it('opens the popover on input focus', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(getInput());

    await waitFor(() => expect(queryListbox()).toBeInTheDocument());
  });

  it('does not open the popover when read-only input is focused', async () => {
    const user = userEvent.setup();
    render(<Harness isReadOnly />);

    await user.click(getInput());

    expect(getInput()).toHaveFocus();
    expect(queryListbox()).not.toBeInTheDocument();
    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not open the popover from keyboard when read-only', async () => {
    const user = userEvent.setup();
    render(<Harness isReadOnly />);

    await user.click(getInput());
    await user.keyboard('{ArrowDown}');

    expect(queryListbox()).not.toBeInTheDocument();
    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not render the popover when no suggestions are available', async () => {
    const user = userEvent.setup();
    render(<Harness suggestions={[]} />);

    await user.click(getInput());

    expect(queryListbox()).not.toBeInTheDocument();
    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
  });

  it('allows rendering an empty popover when allowsEmptyCollection is true', async () => {
    const user = userEvent.setup();
    render(<Harness allowsEmptyCollection suggestions={[]} />);

    await user.click(getInput());

    await waitFor(() => expect(queryListbox()).toBeInTheDocument());
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(getInput()).toHaveAttribute('aria-expanded', 'true');
  });

  it('renders the provided suggestion items', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(getInput());

    expect(
      await screen.findByRole('option', { name: 'React' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('option', { name: 'TypeScript' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('option', { name: 'Storybook' })
    ).toBeInTheDocument();
  });

  it('renders startAddon and endAddon', () => {
    render(<Harness startAddon="start-addon" endAddon="end-addon" />);

    expect(screen.getByTestId('field-addon-start')).toHaveTextContent(
      'start-addon'
    );

    expect(screen.getByTestId('field-addon-end')).toHaveTextContent(
      'end-addon'
    );
  });

  it('excludes selected tags from the suggestions by key or textValue', async () => {
    const user = userEvent.setup();

    render(<Harness initialTags={[{ id: 'react', name: 'React' }]} />);

    await user.click(getInput());

    expect(
      await screen.findByRole('option', { name: 'TypeScript' })
    ).toBeInTheDocument();

    expect(screen.queryByRole('option', { name: 'React' })).toBeNull();
  });

  it('filters suggestions with defaultFilter', async () => {
    const user = userEvent.setup();

    render(
      <Harness
        defaultFilter={(textValue, inputValue) =>
          textValue.toLocaleLowerCase().includes(inputValue.toLocaleLowerCase())
        }
      />
    );

    await user.click(getInput());
    await user.type(getInput(), 'type');

    expect(
      await screen.findByRole('option', { name: 'TypeScript' })
    ).toBeInTheDocument();

    await waitFor(() =>
      expect(screen.queryByRole('option', { name: 'React' })).toBeNull()
    );
  });

  it('hides the popover when filtering leaves no suggestions', async () => {
    const user = userEvent.setup();

    render(
      <Harness
        defaultFilter={(textValue, inputValue) =>
          textValue.toLocaleLowerCase().includes(inputValue.toLocaleLowerCase())
        }
      />
    );

    const input = getInput();

    await user.click(input);
    await waitFor(() => expect(queryListbox()).toBeInTheDocument());

    await user.type(input, 'missing');

    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
    expect(input).toHaveAttribute('aria-expanded', 'false');

    await user.clear(input);

    await waitFor(() => expect(queryListbox()).toBeInTheDocument());
  });

  it('closes the popover on Escape', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(getInput());
    await waitFor(() => expect(queryListbox()).toBeInTheDocument());

    await user.keyboard('{Escape}');

    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
  });

  it('closes the popover when focus moves outside', async () => {
    const user = userEvent.setup();

    render(
      <>
        <Harness />
        <button data-testid="outside">outside</button>
      </>
    );

    await user.click(getInput());
    await waitFor(() => expect(queryListbox()).toBeInTheDocument());

    await user.click(screen.getByTestId('outside'));

    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
  });

  it('closes the popover when keyboard focus leaves the input', async () => {
    const user = userEvent.setup();

    render(
      <>
        <Harness />
        <button data-testid="outside">outside</button>
      </>
    );

    await user.click(getInput());
    await waitFor(() => expect(queryListbox()).toBeInTheDocument());

    await user.tab();

    expect(screen.getByTestId('outside')).toHaveFocus();
    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
  });

  it('closes the popover on click on a non-focusable element outside', async () => {
    const user = userEvent.setup();

    render(
      <>
        <Harness />
        <div data-testid="bystander">bystander</div>
      </>
    );

    await user.click(getInput());
    await waitFor(() => expect(queryListbox()).toBeInTheDocument());

    await user.click(screen.getByTestId('bystander'));

    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
  });

  it('does not close the popover when clicking back on the input', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(getInput());
    await waitFor(() => expect(queryListbox()).toBeInTheDocument());

    await user.click(getInput());

    expect(queryListbox()).toBeInTheDocument();
  });

  it('fires onAdd with source="suggestion" when a suggestion is clicked and closes the popover', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<Harness onAdd={onAdd} />);

    await user.click(getInput());
    const option = await screen.findByRole('option', { name: 'React' });
    await user.click(option);

    expect(onAdd).toHaveBeenCalledWith(
      ['React'],
      expect.objectContaining({
        source: 'suggestion',
        suggestion: { id: 'react', name: 'React' },
      })
    );

    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
  });

  it('reopens the suggestions when typing resumes after a selection closed the popover', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(getInput());
    const option = await screen.findByRole('option', { name: 'React' });
    await user.click(option);

    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());

    fireEvent.input(getInput(), { target: { value: 'x' } });

    await waitFor(() => expect(queryListbox()).toBeInTheDocument());

    expect(
      await screen.findByRole('option', { name: 'TypeScript' })
    ).toBeInTheDocument();
  });

  it('reopens the suggestions when the input is clicked after a selection closed the popover', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(getInput());
    const option = await screen.findByRole('option', { name: 'React' });
    await user.click(option);

    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
    expect(getInput()).toHaveFocus();

    await user.click(getInput());

    await waitFor(() => expect(queryListbox()).toBeInTheDocument());
  });

  it('reopens the suggestions when the click lands in the field but outside the text input', async () => {
    const user = userEvent.setup();
    render(<Harness initialTags={[{ id: 'vite', name: 'Vite' }]} />);

    await user.click(getInput());
    const option = await screen.findByRole('option', { name: 'React' });
    await user.click(option);

    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
    expect(getInput()).toHaveFocus();

    const container = getInput().closest('[role="presentation"]')!;
    await user.click(container);

    await waitFor(() => expect(queryListbox()).toBeInTheDocument());
  });

  it('does not open the suggestions on click when disabled by a form', async () => {
    const user = userEvent.setup();

    render(
      <Form isDisabled>
        <Harness initialTags={[{ id: 'vite', name: 'Vite' }]} />
      </Form>
    );

    const container = getInput().closest('[role="presentation"]')!;
    await user.click(container);

    expect(queryListbox()).toBeNull();
  });

  it('passes slotProps through to the tag input', () => {
    render(
      <Harness
        initialTags={[{ id: 'vite', name: 'Vite' }]}
        slotProps={{
          tagInput: {
            'data-testid': 'tag-input',
            slotProps: {
              group: { 'data-testid': 'group' },
              tagList: { 'data-testid': 'tag-list' },
            },
          },
        }}
      />
    );

    expect(screen.getByTestId('tag-input')).toBeInTheDocument();
    expect(screen.getByTestId('group')).toBeInTheDocument();
    expect(screen.getByTestId('tag-list')).toBeInTheDocument();
    expect(getInput()).toBeInTheDocument();
  });

  it('passes slotProps to the suggestions popover and list', async () => {
    const user = userEvent.setup();

    render(
      <Harness
        slotProps={{
          popover: { className: 'custom-popover' },
          list: { className: 'custom-list' },
        }}
      />
    );

    await user.click(getInput());
    await waitFor(() => expect(queryListbox()).toBeInTheDocument());

    expect(screen.getByRole('listbox')).toHaveClass('custom-list');
    expect(document.querySelector('.custom-popover')).not.toBeNull();
  });

  it('should localize the suggestions aria-label (en-US by default)', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(getInput());

    expect(
      await screen.findByRole('listbox', { name: 'Suggestions' })
    ).toBeInTheDocument();
  });

  it('should localize the suggestions aria-label under ru-RU locale', async () => {
    const user = userEvent.setup();

    render(
      <Provider locale="ru-RU">
        <Harness />
      </Provider>
    );

    await user.click(getInput());

    expect(
      await screen.findByRole('listbox', { name: 'Подсказки' })
    ).toBeInTheDocument();
  });

  it('shows a loading indicator in the suggestions while isLoading', async () => {
    const user = userEvent.setup();

    render(
      <Harness
        suggestions={[]}
        allowsEmptyCollection
        isLoading
        loadingText="Loading…"
      />
    );

    await user.click(getInput());

    await waitFor(() => expect(queryListbox()).toBeInTheDocument());
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('shows noItemsText in the empty popover', async () => {
    const user = userEvent.setup();

    render(
      <Harness
        suggestions={[]}
        allowsEmptyCollection
        noItemsText="No suggestions"
      />
    );

    await user.click(getInput());

    expect(await screen.findByText('No suggestions')).toBeInTheDocument();
  });

  it('fires onInputChange as the user types', async () => {
    const user = userEvent.setup();
    const onInputChange = vi.fn();
    render(<Harness onInputChange={onInputChange} />);

    await user.type(getInput(), 'Re');

    expect(onInputChange).toHaveBeenLastCalledWith('Re');
  });

  it('prefills the input from defaultInputValue', () => {
    render(<Harness defaultInputValue="Rea" />);

    expect(getInput()).toHaveValue('Rea');
  });

  it('clears tags and input via the cleaner and returns focus to the input', async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();

    render(
      <Harness initialTags={[{ id: 'vite', name: 'Vite' }]} onClear={onClear} />
    );

    await user.type(getInput(), 'Re');
    await user.click(screen.getByLabelText('clear-button'));

    expect(onClear).toHaveBeenCalledTimes(1);
    expect(getInput()).toHaveValue('');
    expect(screen.queryByText('Vite')).toBeNull();
    expect(getInput()).toHaveFocus();
  });

  it('keeps disabled tags when the cleaner is pressed', async () => {
    const user = userEvent.setup();

    render(
      <Harness
        initialTags={[
          { id: 'vite', name: 'Vite' },
          { id: 'webpack', name: 'Webpack' },
        ]}
        disabledKeys={['vite']}
      />
    );

    await user.click(screen.getByLabelText('clear-button'));

    expect(screen.getByText('Vite')).toBeInTheDocument();
    expect(screen.queryByText('Webpack')).toBeNull();
  });

  it('removes disabled tags accepted by clearPredicate', async () => {
    const user = userEvent.setup();

    render(
      <Harness
        initialTags={[
          { id: 'vite', name: 'Vite' },
          { id: 'webpack', name: 'Webpack' },
        ]}
        disabledKeys={['vite']}
        clearPredicate={() => true}
      />
    );

    await user.click(screen.getByLabelText('clear-button'));

    expect(screen.queryByText('Vite')).toBeNull();
    expect(screen.queryByText('Webpack')).toBeNull();
  });

  it('returns a removed tag to the suggestions', async () => {
    const user = userEvent.setup();

    const { container } = render(
      <Harness initialTags={[{ id: 'react', name: 'React' }]} />
    );

    await user.click(getInput());
    await waitFor(() => expect(queryListbox()).toBeInTheDocument());
    expect(screen.queryByRole('option', { name: 'React' })).toBeNull();

    const removeButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Remove"]'
    );

    await user.click(removeButton!);

    expect(
      await screen.findByRole('option', { name: 'React' })
    ).toBeInTheDocument();
  });

  it('closes the popover on outside click AFTER an option was selected with disableCloseOnSelect', async () => {
    const user = userEvent.setup();

    render(
      <>
        <Harness disableCloseOnSelect />
        <div data-testid="bystander">bystander</div>
      </>
    );

    await user.click(getInput());
    await waitFor(() => expect(queryListbox()).toBeInTheDocument());

    const option = await screen.findByRole('option', { name: 'React' });
    await user.click(option);

    expect(queryListbox()).toBeInTheDocument();

    await user.click(screen.getByTestId('bystander'));

    await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
  });

  describe('keyboard navigation', () => {
    it('ArrowDown from a closed-collection state focuses the first option', async () => {
      const user = userEvent.setup();
      const onAdd = vi.fn();
      render(<Harness onAdd={onAdd} />);

      await user.click(getInput());
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());

      await user.keyboard('{Escape}');
      await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());

      await user.keyboard('{ArrowDown}');
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());
      await user.keyboard('{Enter}');

      expect(getInput()).toHaveFocus();

      expect(onAdd).toHaveBeenCalledWith(
        ['React'],
        expect.objectContaining({
          source: 'suggestion',
          suggestion: { id: 'react', name: 'React' },
        })
      );
    });

    it('updates active descendant while DOM focus stays on the input', async () => {
      const user = userEvent.setup();
      render(<Harness />);

      await user.click(getInput());
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());

      await user.keyboard('{ArrowDown}');

      const input = getInput();
      const option = screen.getByRole('option', { name: 'React' });

      expect(input).toHaveFocus();

      expect(option).toHaveAttribute(
        'id',
        input.getAttribute('aria-activedescendant')
      );
    });

    it('walks ArrowDown across options and stops at the last', async () => {
      const user = userEvent.setup();
      const onAdd = vi.fn();
      render(<Harness onAdd={onAdd} />);

      await user.click(getInput());
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());

      await user.keyboard(
        '{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}'
      );

      expect(onAdd).toHaveBeenCalledWith(
        ['Storybook'],
        expect.objectContaining({
          source: 'suggestion',
          suggestion: { id: 'storybook', name: 'Storybook' },
        })
      );
    });

    it('ArrowUp from nothing focuses the last option', async () => {
      const user = userEvent.setup();
      const onAdd = vi.fn();
      render(<Harness onAdd={onAdd} />);

      await user.click(getInput());
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());

      await user.keyboard('{ArrowUp}{Enter}');

      expect(onAdd).toHaveBeenCalledWith(
        ['Storybook'],
        expect.objectContaining({
          source: 'suggestion',
          suggestion: { id: 'storybook', name: 'Storybook' },
        })
      );
    });

    it('ArrowUp from a closed-collection state focuses the last option', async () => {
      const user = userEvent.setup();
      const onAdd = vi.fn();
      render(<Harness onAdd={onAdd} />);

      await user.click(getInput());
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());

      await user.keyboard('{Escape}');
      await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());

      await user.keyboard('{ArrowUp}');
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());
      await user.keyboard('{Enter}');

      expect(onAdd).toHaveBeenCalledWith(
        ['Storybook'],
        expect.objectContaining({
          source: 'suggestion',
          suggestion: { id: 'storybook', name: 'Storybook' },
        })
      );
    });

    it('Enter on a focused option closes the popover', async () => {
      const user = userEvent.setup();
      render(<Harness />);

      await user.click(getInput());
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());

      await user.keyboard('{ArrowDown}{Enter}');

      await waitFor(() => expect(queryListbox()).not.toBeInTheDocument());
    });

    it('clears option focus after keyboard selection while keeping list navigation available', async () => {
      const user = userEvent.setup();
      const onAdd = vi.fn();
      render(<Harness onAdd={onAdd} disableCloseOnSelect />);

      await user.click(getInput());
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());

      await user.keyboard('{ArrowDown}{Enter}');

      expect(getInput()).toHaveFocus();
      expect(getInput()).not.toHaveAttribute('aria-activedescendant');

      expect(onAdd).toHaveBeenLastCalledWith(
        ['React'],
        expect.objectContaining({
          source: 'suggestion',
          suggestion: { id: 'react', name: 'React' },
        })
      );

      await user.keyboard('custom');
      await user.keyboard('{Enter}');

      expect(onAdd).toHaveBeenLastCalledWith(['custom'], { source: 'enter' });

      await user.keyboard('{ArrowDown}{Enter}');

      expect(onAdd).toHaveBeenLastCalledWith(
        ['TypeScript'],
        expect.objectContaining({
          source: 'suggestion',
          suggestion: { id: 'typescript', name: 'TypeScript' },
        })
      );
    });

    it('prevents boundary tag arrow keys from scrolling and closing the popover', async () => {
      const user = userEvent.setup();
      render(<Harness initialTags={[{ id: 'react', name: 'React' }]} />);

      await user.click(getInput());
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());

      await user.keyboard('{ArrowLeft}');

      const tag = screen
        .getByText('React')
        .closest<HTMLElement>('[role="row"]');

      expect(tag).not.toBeNull();
      await waitFor(() => expect(tag).toHaveFocus());

      expect(fireEvent.keyDown(tag as HTMLElement, { key: 'ArrowRight' })).toBe(
        false
      );

      expect(queryListbox()).toBeInTheDocument();

      expect(fireEvent.keyDown(tag as HTMLElement, { key: 'ArrowDown' })).toBe(
        false
      );

      expect(queryListbox()).toBeInTheDocument();
    });

    it('Enter without arrow-nav falls through to the existing tag-commit logic', async () => {
      const user = userEvent.setup();
      const onAdd = vi.fn();
      render(<Harness onAdd={onAdd} />);

      await user.click(getInput());
      await user.type(getInput(), 'foo');
      await user.keyboard('{Enter}');

      expect(onAdd).toHaveBeenLastCalledWith(['foo'], { source: 'enter' });
    });

    it('ignores Enter while IME composition is active', async () => {
      const user = userEvent.setup();
      const onAdd = vi.fn();
      render(<Harness onAdd={onAdd} />);

      await user.click(getInput());
      await user.type(getInput(), 'foo');

      fireEvent.keyDown(getInput(), {
        key: 'Enter',
        code: 'Enter',
        isComposing: true,
      });

      expect(onAdd).not.toHaveBeenCalled();
    });
  });

  it('routes a clicked suggestion through onAdd and does not commit the typed text', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<Harness onAdd={onAdd} />);

    await user.click(getInput());
    await user.type(getInput(), 'foo');

    const option = await screen.findByRole('option', { name: 'React' });
    await user.click(option);

    expect(onAdd).toHaveBeenCalledTimes(1);

    expect(onAdd).toHaveBeenCalledWith(
      ['React'],
      expect.objectContaining({
        source: 'suggestion',
        suggestion: { id: 'react', name: 'React' },
      })
    );
  });

  describe('disableCloseOnSelect', () => {
    it('keeps the popover open after a suggestion click', async () => {
      const user = userEvent.setup();
      render(<Harness disableCloseOnSelect />);

      await user.click(getInput());
      const option = await screen.findByRole('option', { name: 'React' });
      await user.click(option);

      expect(queryListbox()).toBeInTheDocument();
    });

    it('keeps the popover open after Enter on a focused option', async () => {
      const user = userEvent.setup();
      render(<Harness disableCloseOnSelect />);

      await user.click(getInput());
      await waitFor(() => expect(queryListbox()).toBeInTheDocument());

      await user.keyboard('{ArrowDown}{Enter}');

      expect(queryListbox()).toBeInTheDocument();
    });
  });

  describe('search highlight', () => {
    const getMarkTexts = (element: HTMLElement) =>
      Array.from(element.querySelectorAll('mark')).map(
        (mark) => mark.textContent
      );

    const containsFilter = (textValue: string, inputValue: string) =>
      textValue.toLocaleLowerCase().includes(inputValue.toLocaleLowerCase());

    it('highlights matching suggestions automatically and clears on selection', async () => {
      const user = userEvent.setup();

      render(
        <Harness
          initialTags={[{ id: 'vitest', name: 'Vitest' }]}
          defaultFilter={containsFilter}
          disableCloseOnSelect
        />
      );

      await user.click(getInput());
      await user.type(getInput(), 'type');

      const option = await screen.findByRole('option', { name: 'TypeScript' });
      expect(getMarkTexts(option)).toEqual(['Type']);

      // Selected tags in the field itself are never highlighted.
      expect(screen.getByTestId('root').querySelectorAll('mark')).toHaveLength(
        0
      );

      await user.click(option);

      const remaining = await screen.findByRole('option', { name: 'React' });
      expect(getMarkTexts(remaining)).toEqual([]);
    });

    it('does not highlight when disableHighlight is true', async () => {
      const user = userEvent.setup();

      render(<Harness defaultFilter={containsFilter} disableHighlight />);

      await user.click(getInput());
      await user.type(getInput(), 'type');

      const option = await screen.findByRole('option', { name: 'TypeScript' });
      expect(getMarkTexts(option)).toEqual([]);
    });

    it('preserves manual Highlight variant without double-wrapping', async () => {
      const user = userEvent.setup();

      render(
        <Harness
          defaultFilter={containsFilter}
          renderListItem={(item) => (
            <TagAutocomplete.ListItem key={item.id} textValue={item.name}>
              <Highlight variant="bold" text={item.name} />
            </TagAutocomplete.ListItem>
          )}
        />
      );

      await user.click(getInput());
      await user.type(getInput(), 'type');

      const option = await screen.findByRole('option', { name: 'TypeScript' });

      expect(option.querySelector('[data-variant]')).toHaveAttribute(
        'data-variant',
        'bold'
      );

      expect(getMarkTexts(option)).toEqual(['Type']);
    });

    it('keeps manual Highlight working from context when disableHighlight is true', async () => {
      const user = userEvent.setup();

      render(
        <Harness
          defaultFilter={containsFilter}
          disableHighlight
          renderListItem={(item) => (
            <TagAutocomplete.ListItem key={item.id} textValue={item.name}>
              <Highlight variant="bold" text={item.name} />
            </TagAutocomplete.ListItem>
          )}
        />
      );

      await user.click(getInput());
      await user.type(getInput(), 'type');

      const option = await screen.findByRole('option', { name: 'TypeScript' });
      expect(getMarkTexts(option)).toEqual(['Type']);
    });
  });

  describe('placeholder visibility', () => {
    const getGroup = (container: HTMLElement) =>
      container.querySelector('[data-slot="form-field-control-group"]');

    it('hides the placeholder when disabled and shows it with showPlaceholder', () => {
      const { container, rerender } = render(
        <Harness isDisabled placeholder="Placeholder" />
      );

      expect(getGroup(container)).toHaveAttribute(
        'data-placeholder-hidden',
        'true'
      );

      rerender(
        <Harness isDisabled showPlaceholder placeholder="Placeholder" />
      );

      expect(getGroup(container)).not.toHaveAttribute(
        'data-placeholder-hidden'
      );
    });

    it('follows Form showPlaceholder for a read-only field', () => {
      const { container, rerender } = render(
        <Form isReadOnly showPlaceholder>
          <Harness isReadOnly placeholder="Placeholder" />
        </Form>
      );

      expect(getGroup(container)).not.toHaveAttribute(
        'data-placeholder-hidden'
      );

      rerender(
        <Form isReadOnly>
          <Harness isReadOnly placeholder="Placeholder" />
        </Form>
      );

      expect(getGroup(container)).toHaveAttribute(
        'data-placeholder-hidden',
        'true'
      );
    });
  });
});
