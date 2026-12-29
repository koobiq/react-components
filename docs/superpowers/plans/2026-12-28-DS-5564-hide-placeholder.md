# Hide Placeholder in Read-Only and Disabled Fields Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hide the placeholder by default when a `FormField`-based field is disabled or read-only, preserving geometry and the accessible name, and add `showPlaceholder` per field and on `Form` to restore the old behaviour.

**Architecture:** `FormField.ControlGroup` computes one boolean from its `isDisabled`/`isReadOnly` props, a `showPlaceholder` prop and `FormContext`, and exposes it as `data-placeholder-hidden`. Three CSS modules that draw placeholders (`FormFieldInput`, `FormFieldSelect`, `DateSegment`) hide the text with `opacity: 0` / `transparent` keyed by that attribute. Every listed field accepts `showPlaceholder` and forwards it in `groupProps`; `Form` supplies the default through `FormContext`.

**Tech Stack:** React 19, TypeScript 6, React Aria Components primitives, CSS Modules, Vitest 4 + Testing Library, Storybook 10, Playwright e2e in Docker, API Extractor.

**Spec:** `docs/superpowers/specs/2026-12-28-DS-5564-hide-placeholder-design.md`

## Global Constraints

- Worktree: `C:\proj\react-components\.claude\worktrees\DS-5564`, branch `fix/DS-5564` (already created from `origin/main`).
- Environment: run `corepack pnpm install --frozen-lockfile` from the worktree root once before Task 1; the worktree has no `node_modules`. Node 24, pnpm 11.28.5.
- Boolean props default to `false`; the new prop is the positive `showPlaceholder` (default `false`) on every level.
- Precedence: field prop (or `slotProps.group.showPlaceholder`) -> `Form` value -> `false`.
- The placeholder attribute/DOM text must stay in place; hide only with `opacity: 0` or `color: transparent`. Never change layout properties.
- JSDoc on `Form`, field and `FormFieldControlGroup` props: `Whether the placeholder stays visible when the field is disabled or read-only.` plus `Overrides the Form value.` on fields and `@default false`.
- CI runs ESLint and Stylelint with `--max-warnings=0`; Prettier: single quotes, `trailingComma: 'es5'`, 80 columns.
- Commits: Conventional Commits; no AI attribution.
- API reports are generated with `pnpm build` then `pnpm approve-api`; never edit `*.api.md` by hand.
- E2E baselines are regenerated only through Docker (linux/arm64): `pnpm e2e:docker` and `pnpm e2e:docker:update-snapshots`.

## Review Focus

- **Field override beats Form in both directions:** `<Form showPlaceholder>` with `showPlaceholder={false}` on a field must hide; `<Form>` without it with `showPlaceholder` on a field must show. Pinned by the central field test in Task 2 and repeated for each field group in Tasks 3-6.
- **`slotProps.group.showPlaceholder` beats the field prop:** `mergeProps(..., slotProps?.group)` order must let the slot win. Pinned by the `slotProps.group` test in Task 2.
- **Hidden placeholder stays in the DOM:** a label-less field keeps its accessible name, and TagInput's sizing fallback keeps measuring the placeholder. Pinned by the DOM-retention assertions in Tasks 2, 3, 4 and 6.
- **Form default reaches fields that do not read it themselves:** `ControlGroup` reads `useForm()`, so `TimeRange.Field` (no `useForm`) and other nested fields still follow the Form. Pinned by the `TimeRange.Field` fixture in Task 6's central test matrix.
- **Geometry and entered values are untouched:** disabled/read-only fields with values remain visually identical, and empty TagInput/select fields keep their box size. Pinned by the e2e screenshot baselines and `showPlaceholder` rows in Task 8.

---

### Task 1: Form default, ControlGroup attribute and CSS hiding rules

**Files:**

- Modify: `packages/components/src/components/Form/types.ts`
- Modify: `packages/components/src/components/Form/FormContext.tsx`
- Modify: `packages/components/src/components/Form/Form.tsx`
- Modify: `packages/components/src/components/FormField/FormFieldControlGroup/types.ts`
- Modify: `packages/components/src/components/FormField/FormFieldControlGroup/FormFieldControlGroup.tsx`
- Modify: `packages/components/src/components/FormField/FormFieldControlGroup/FormFieldControlGroup.test.tsx`
- Modify: `packages/components/src/components/FormField/FormFieldInput/FormFieldInput.module.css`
- Modify: `packages/components/src/components/FormField/FormFieldSelect/FormFieldSelect.module.css`
- Modify: `packages/components/src/components/DateSegment/DateSegment.module.css`

**Interfaces:**

- Produces: `FormProps.showPlaceholder?: boolean` (default `false`) carried on `FormContextProps.showPlaceholder?: boolean`.
- Produces: `FormFieldControlGroupProps.showPlaceholder?: boolean`; `FormField.ControlGroup` renders `data-placeholder-hidden="true"` when `(isDisabled || isReadOnly)` and the resolved `showPlaceholder` is falsy.

- [ ] **Step 1: Write failing tests in `FormFieldControlGroup.test.tsx`**

Add the import of `Form` from `../Form` (relative to `FormField/FormFieldControlGroup`) and these tests:

```tsx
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
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `pnpm vitest run packages/components/src/components/FormField/FormFieldControlGroup/FormFieldControlGroup.test.tsx`
Expected: FAIL — `data-placeholder-hidden` is missing in the disabled/read-only cases.

- [ ] **Step 3: Implement the Form and ControlGroup API**

- `Form/types.ts` (`FormProps`): add `showPlaceholder?: boolean;` with JSDoc from Global Constraints.
- `Form/FormContext.tsx`: add `showPlaceholder?: boolean;` to `FormContextProps`.
- `Form/Form.tsx`: destructure `showPlaceholder` from `props` (so it does not leak into `...other`) and include it in the `FormContext.Provider` value.
- `FormField/FormFieldControlGroup/types.ts` (`FormFieldControlGroupProps`): add `showPlaceholder?: boolean;` with JSDoc including `Overrides the Form value.` and `@default false`.
- `FormField/FormFieldControlGroup/FormFieldControlGroup.tsx`: import `useForm` from `../../Form`, destructure `showPlaceholder`, `isDisabled` and `isReadOnly`, and compute:
  `const { isDisabled: formIsDisabled, isReadOnly: formIsReadOnly, showPlaceholder: formShowPlaceholder } = useForm();`
  `const isPlaceholderHidden = Boolean((isNativeDisabled ?? isDisabled ?? formIsDisabled) || (isNativeReadOnly ?? isReadOnly ?? formIsReadOnly)) && !(showPlaceholder ?? formShowPlaceholder ?? false);`
  (`isNativeDisabled`/`isNativeReadOnly` carry native-slot overrides and only affect placeholder visibility.)
  Add `data-placeholder-hidden={isPlaceholderHidden || undefined}` to `Group` next to `data-readonly`.

- [ ] **Step 4: Add the CSS hiding rules**

- `FormField/FormFieldInput/FormFieldInput.module.css`: add a top-level rule after `.base`:
  `[data-placeholder-hidden] .base::placeholder { opacity: 0; }`
- `FormField/FormFieldSelect/FormFieldSelect.module.css`: add
  `[data-placeholder-hidden] .hasPlaceholder { color: transparent; }`
- `DateSegment/DateSegment.module.css`: add
  `[data-placeholder-hidden] .placeholder, [data-placeholder-hidden] .literal:not(.hasValue) { opacity: 0; }`

- [ ] **Step 5: Run the tests and confirm they pass**

Run: `pnpm vitest run packages/components/src/components/FormField/FormFieldControlGroup/FormFieldControlGroup.test.tsx packages/components/src/components/Form/Form.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add docs/superpowers/specs/2026-12-28-DS-5564-hide-placeholder-design.md docs/superpowers/plans/2026-12-28-DS-5564-hide-placeholder.md packages/components/src/components/Form packages/components/src/components/FormField/FormFieldControlGroup packages/components/src/components/FormField/FormFieldInput/FormFieldInput.module.css packages/components/src/components/FormField/FormFieldSelect/FormFieldSelect.module.css packages/components/src/components/DateSegment/DateSegment.module.css
git commit -m "feat(form-field): hide placeholder in disabled and read-only fields"
```

### Task 2: Native text fields accept `showPlaceholder`

**Files:**

- Modify: `packages/components/src/components/Input/types.ts`, `Input/Input.tsx`
- Modify: `packages/components/src/components/Textarea/types.ts`, `Textarea/Textarea.tsx`, `Textarea/components/TextareaContextConsumer/TextareaContextConsumer.tsx`
- Modify: `packages/components/src/components/InputNumber/types.ts`, `InputNumber/InputNumber.tsx`
- Modify: `packages/components/src/components/SearchInput/types.ts`, `SearchInput/SearchInput.tsx`
- Modify: `packages/components/src/components/Autocomplete/types.ts`, `Autocomplete/Autocomplete.tsx`
- Create: `packages/components/src/components/FormField/placeholder-hidden.test.tsx`

**Interfaces:**

- Consumes: `FormFieldControlGroupProps.showPlaceholder`, `FormProps.showPlaceholder`, `data-placeholder-hidden` from Task 1.
- Produces: `showPlaceholder?: boolean` on `InputProps`, `TextareaProps`, `InputNumberProps`, `SearchInputProps`, `AutocompleteProps`.

- [ ] **Step 1: Write the failing shared test file**

Create `packages/components/src/components/FormField/placeholder-hidden.test.tsx`:

```tsx
import type { ReactElement } from 'react';

import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Autocomplete } from '../Autocomplete';
import { Form } from '../Form';
import { Input } from '../Input';
import { InputNumber } from '../InputNumber';
import { Provider } from '../Provider';
import { SearchInput } from '../SearchInput';
import { Textarea } from '../Textarea';

type StateProps = {
  isDisabled?: boolean;
  isReadOnly?: boolean;
  showPlaceholder?: boolean;
};

const getGroup = (container: HTMLElement) =>
  container.querySelector('[data-slot="form-field-control-group"]');

const inProvider = (node: ReactElement) => <Provider>{node}</Provider>;

const nativeFields: [string, (props: StateProps) => ReactElement][] = [
  [
    'Input',
    (props) => <Input label="Field" placeholder="Placeholder" {...props} />,
  ],
  [
    'Textarea',
    (props) => <Textarea label="Field" placeholder="Placeholder" {...props} />,
  ],
  [
    'InputNumber',
    (props) => (
      <InputNumber label="Field" placeholder="Placeholder" {...props} />
    ),
  ],
  [
    'SearchInput',
    (props) => (
      <SearchInput label="Field" placeholder="Placeholder" {...props} />
    ),
  ],
  [
    'Autocomplete',
    (props) => (
      <Autocomplete label="Field" placeholder="Placeholder" {...props}>
        {null}
      </Autocomplete>
    ),
  ],
];

const fields = nativeFields;

describe.each(fields)('%s placeholder visibility', (_name, renderField) => {
  it('hides the placeholder when disabled or read-only by default', () => {
    const { container, rerender } = render(
      inProvider(renderField({ isDisabled: true }))
    );
    expect(getGroup(container)).toHaveAttribute(
      'data-placeholder-hidden',
      'true'
    );

    rerender(inProvider(renderField({ isReadOnly: true })));
    expect(getGroup(container)).toHaveAttribute(
      'data-placeholder-hidden',
      'true'
    );

    rerender(inProvider(renderField({})));
    expect(getGroup(container)).not.toHaveAttribute('data-placeholder-hidden');
  });

  it('keeps the placeholder when showPlaceholder is set', () => {
    const { container } = render(
      inProvider(renderField({ isDisabled: true, showPlaceholder: true }))
    );
    expect(getGroup(container)).not.toHaveAttribute('data-placeholder-hidden');
  });

  it('inherits Form showPlaceholder and lets the field override it', () => {
    const { container, rerender } = render(
      inProvider(
        <Form isDisabled showPlaceholder>
          {renderField({})}
        </Form>
      )
    );
    expect(getGroup(container)).not.toHaveAttribute('data-placeholder-hidden');

    rerender(
      inProvider(
        <Form isDisabled showPlaceholder>
          {renderField({ showPlaceholder: false })}
        </Form>
      )
    );
    expect(getGroup(container)).toHaveAttribute(
      'data-placeholder-hidden',
      'true'
    );

    rerender(
      inProvider(
        <Form isDisabled>{renderField({ showPlaceholder: true })}</Form>
      )
    );
    expect(getGroup(container)).not.toHaveAttribute('data-placeholder-hidden');
  });
});

it.each(nativeFields)(
  'keeps the %s placeholder attribute in the DOM when hidden',
  (_name, renderField) => {
    const { container } = render(inProvider(renderField({ isDisabled: true })));
    const control = container.querySelector(
      'input[placeholder="Placeholder"], textarea[placeholder="Placeholder"]'
    );
    expect(control).not.toBeNull();
  }
);

it('lets slotProps.group.showPlaceholder override the field prop', () => {
  const { container } = render(
    inProvider(
      <Input
        label="Field"
        placeholder="Placeholder"
        isDisabled
        showPlaceholder={false}
        slotProps={{ group: { showPlaceholder: true } }}
      />
    )
  );
  expect(getGroup(container)).not.toHaveAttribute('data-placeholder-hidden');
});
```

- [ ] **Step 2: Run the test file and confirm it fails**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx`
Expected: FAIL — the "keeps the placeholder when showPlaceholder is set", Form override and `slotProps.group` tests fail because fields do not forward `showPlaceholder`.

- [ ] **Step 3: Implement the prop in the five fields**

- `Input`: add `showPlaceholder?: boolean` (JSDoc) to `InputProps`; destructure it in `Input.tsx`; add `showPlaceholder` to the `groupProps` object passed to `mergeProps(..., slotProps?.group)`.
- `Textarea`: add the prop to `TextareaProps`; destructure `showPlaceholder` in `Textarea.tsx` and pass `showPlaceholder={showPlaceholder}` to `TextareaContextConsumer`; add `'showPlaceholder'` to `TextareaContextConsumerProps`'s `Pick<TextareaProps, ...>`; destructure it there and add it to `groupProps`.
- `InputNumber`, `SearchInput`, `Autocomplete`: add the prop to their props type and `groupProps` the same way as `Input`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add packages/components/src/components/Input packages/components/src/components/Textarea packages/components/src/components/InputNumber packages/components/src/components/SearchInput packages/components/src/components/Autocomplete packages/components/src/components/FormField/placeholder-hidden.test.tsx
git commit -m "feat(form-field): add showPlaceholder to text fields"
```

### Task 3: TagInput and TagAutocomplete accept `showPlaceholder`

**Files:**

- Modify: `packages/components/src/components/TagInput/types.ts`, `TagInput/TagInput.tsx`
- Modify: `packages/components/src/components/TagAutocomplete/TagAutocomplete.tsx`
- Modify: `packages/components/src/components/FormField/placeholder-hidden.test.tsx`

**Interfaces:**

- Produces: `showPlaceholder?: boolean` on `TagInputProps` (and therefore on `TagAutocompleteProps`, which extends it).

- [ ] **Step 1: Add a failing TagInput fixture to the shared test**

Add the TagInput fixture to `nativeFields` in `placeholder-hidden.test.tsx` (TagInput renders a native `<input>`, so both the visibility matrix and the attribute-retention test apply):

```tsx
[
  'TagInput',
  (props) => (
    <TagInput<{ id: string; name: string }>
      label="Field"
      placeholder="Placeholder"
      {...props}
    >
      {() => null}
    </TagInput>
  ),
],
```

Import `TagInput` from `../TagInput`. `fields` is assigned `const fields = nativeFields;`, so adding to `nativeFields` is enough.

- [ ] **Step 2: Run the shared test and confirm TagInput fails**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx`
Expected: FAIL only in the `TagInput placeholder visibility` cases.

- [ ] **Step 3: Implement the prop**

- `TagInput/types.ts`: add `showPlaceholder?: boolean` (JSDoc) to the object intersected into `TagInputProps`.
- `TagInput/TagInput.tsx`: destructure `showPlaceholder` next to `placeholder` in `TagInputInner`; add it to `groupProps`.
- `TagAutocomplete/TagAutocomplete.tsx`: destructure `showPlaceholder` in `TagAutocompleteRender` and add it to `tagInputUIProps` so it reaches `TagInputInner`. No `TagAutocomplete` type change is needed: `TagAutocompleteProps` already intersects `TagInputProps`.

- [ ] **Step 4: Run the tests and type-check the two components**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx packages/components/src/components/TagInput/TagInput.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add packages/components/src/components/TagInput packages/components/src/components/TagAutocomplete/TagAutocomplete.tsx packages/components/src/components/FormField/placeholder-hidden.test.tsx
git commit -m "feat(tag-input): support showPlaceholder"
```

### Task 4: SelectNext and TreeSelect accept `showPlaceholder`

**Files:**

- Modify: `packages/components/src/components/SelectNext/types.ts`, `SelectNext/Select.tsx`
- Modify: `packages/components/src/components/TreeSelect/types.ts`, `TreeSelect/TreeSelect.tsx`
- Modify: `packages/components/src/components/FormField/placeholder-hidden.test.tsx`
- Modify: `packages/components/src/components/TreeSelect/TreeSelect.test.tsx`

**Interfaces:**

- Produces: `showPlaceholder?: boolean` on `SelectNextProps` and `TreeSelectProps`.

- [ ] **Step 1: Add failing tests**

In `placeholder-hidden.test.tsx`, add `SelectNext` to `fields` (not to `nativeFields`):

```tsx
const selectField: [string, (props: StateProps) => ReactElement][] = [
  [
    'SelectNext',
    (props) => (
      <SelectNext label="Field" placeholder="Placeholder" {...props}>
        {null}
      </SelectNext>
    ),
  ],
];
```

and change the `fields` assignment to `const fields = [...nativeFields, ...selectField];`. Import `SelectNext` from `../SelectNext`. Add a DOM-retention test for the select path:

```tsx
it('keeps the SelectNext placeholder text in the DOM when hidden', () => {
  const { container } = render(
    inProvider(
      <SelectNext label="Field" placeholder="Placeholder" isDisabled />
    )
  );
  expect(getGroup(container)).toHaveAttribute(
    'data-placeholder-hidden',
    'true'
  );
  expect(container).toHaveTextContent('Placeholder');
});
```

In `TreeSelect/TreeSelect.test.tsx`, add inside the existing `describe('TreeSelect', ...)`:

```tsx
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
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx packages/components/src/components/TreeSelect/TreeSelect.test.tsx -t "placeholder"`
Expected: FAIL — `showPlaceholder` is not forwarded yet.

- [ ] **Step 3: Implement the prop**

- `SelectNext/types.ts`: add `showPlaceholder?: boolean` (JSDoc) next to `isReadOnly` in the own props object of `SelectNextProps`.
- `SelectNext/Select.tsx`: destructure `showPlaceholder` in `SelectNextInner` (next to `placeholder`) and add it to `groupProps` before `slotProps?.group`.
- `TreeSelect/types.ts`: add `showPlaceholder?: boolean` (JSDoc) to the object in `TreeSelectProps`.
- `TreeSelect/TreeSelect.tsx`: destructure `showPlaceholder` next to `placeholder` and add it to `groupProps` before `slotProps?.group`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx packages/components/src/components/TreeSelect/TreeSelect.test.tsx -t "placeholder"`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add packages/components/src/components/SelectNext packages/components/src/components/TreeSelect packages/components/src/components/FormField/placeholder-hidden.test.tsx
git commit -m "feat(SelectNext, TreeSelect): support showPlaceholder"
```

### Task 5: DateInput, DatePicker and TimePicker accept `showPlaceholder`

**Files:**

- Modify: `packages/components/src/components/DateInput/types.ts`, `DateInput/DateInput.tsx`
- Modify: `packages/components/src/components/DatePicker/types.ts`, `DatePicker/DatePicker.tsx`
- Modify: `packages/components/src/components/TimePicker/types.ts`, `TimePicker/TimePicker.tsx`
- Modify: `packages/components/src/components/FormField/placeholder-hidden.test.tsx`

**Interfaces:**

- Produces: `showPlaceholder?: boolean` on `DateInputProps`, `DatePickerProps`, `TimePickerProps`.
- `DatePicker` forwards its prop to `DateInput` through `rootProps`.

- [ ] **Step 1: Add failing fixtures to the shared test**

Add to `fields` in `placeholder-hidden.test.tsx` (imports from `../DateInput`, `../DatePicker`, `../TimePicker`), not to `nativeFields`:

```tsx
const dateFields: [string, (props: StateProps) => ReactElement][] = [
  ['DateInput', (props) => <DateInput label="Field" {...props} />],
  ['DatePicker', (props) => <DatePicker label="Field" {...props} />],
  ['TimePicker', (props) => <TimePicker label="Field" {...props} />],
];
```

Append `...dateFields` to the `fields` assignment (`const fields = [...nativeFields, ...selectField, ...dateFields];`). These fields have no text `placeholder` attribute, so they stay out of `nativeFields` and from the attribute-retention test.

- [ ] **Step 2: Run the shared test and confirm the three new fixtures fail**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx`
Expected: FAIL only in `DateInput`, `DatePicker`, `TimePicker` visibility cases.

- [ ] **Step 3: Implement the prop**

- `DateInput/types.ts`: add `showPlaceholder?: boolean` (JSDoc) to `DateInputProps`; `DateInput.tsx`: destructure it and add to `groupProps`.
- `DatePicker/types.ts`: add `showPlaceholder?: boolean` (JSDoc) to `DatePickerProps`; `DatePicker.tsx`: destructure it and include it in the `rootProps` default object so `<DateInput {...rootProps} />` receives it.
- `TimePicker/types.ts`: add `showPlaceholder?: boolean` (JSDoc) to `TimePickerProps`; `TimePicker.tsx`: destructure it and add to `groupProps`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx packages/components/src/components/DateInput/DateInput.test.tsx packages/components/src/components/DatePicker/DatePicker.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add packages/components/src/components/DateInput packages/components/src/components/DatePicker packages/components/src/components/TimePicker packages/components/src/components/FormField/placeholder-hidden.test.tsx
git commit -m "feat(DateInput, DatePicker, TimePicker): support showPlaceholder"
```

### Task 6: TimeRange.Field accepts `showPlaceholder`

**Files:**

- Modify: `packages/components/src/components/TimeRange/types.ts`, `TimeRange/components/TimeRangeField.tsx`
- Modify: `packages/components/src/components/FormField/placeholder-hidden.test.tsx`

**Interfaces:**

- Produces: `showPlaceholder?: boolean` on `TimeRangeFieldBaseProps`.

- [ ] **Step 1: Add the failing fixture to the shared test**

Add `TimeRange` / `TimeRange.Field` imports and append the fixture to the `fields` assignment (`const fields = [...nativeFields, ...selectField, ...dateFields, ...timeRangeField];`); keep it out of `nativeFields`.

```tsx
const timeRangeField: [string, (props: StateProps) => ReactElement][] = [
  [
    'TimeRange.Field',
    (props) => (
      <TimeRange defaultValue={null}>
        <TimeRange.Field label="Field" placeholder="Placeholder" {...props} />
      </TimeRange>
    ),
  ],
];
```

The existing `describe.each(fields)` matrix (including Form inheritance and field override) covers it automatically. Add this separate DOM-retention assertion for the TimeRange path:

```tsx
it('keeps the TimeRange placeholder text in the DOM when hidden', () => {
  const { container } = render(
    inProvider(
      <TimeRange defaultValue={null}>
        <TimeRange.Field label="Field" placeholder="Placeholder" isDisabled />
      </TimeRange>
    )
  );
  expect(getGroup(container)).toHaveAttribute(
    'data-placeholder-hidden',
    'true'
  );
  expect(container).toHaveTextContent('Placeholder');
});
```

- [ ] **Step 2: Run the shared test and confirm TimeRange.Field fails**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx`
Expected: FAIL only in `TimeRange.Field placeholder visibility` cases.

- [ ] **Step 3: Implement the prop**

- `TimeRange/types.ts`: add `showPlaceholder?: boolean;` (JSDoc) to `TimeRangeFieldBaseProps` next to `isReadOnly`.
- `TimeRange/components/TimeRangeField.tsx`: destructure `showPlaceholder` from props next to `placeholder` and add it to the `groupProps` default object passed to `mergeProps(..., slotProps?.group)`.

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `pnpm vitest run packages/components/src/components/FormField/placeholder-hidden.test.tsx packages/components/src/components/TimeRange/TimeRange.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add packages/components/src/components/TimeRange packages/components/src/components/FormField/placeholder-hidden.test.tsx
git commit -m "feat(TimeRange): support showPlaceholder on TimeRange.Field"
```

### Task 7: Update the "All form fields" story

**Files:**

- Modify: `packages/components/src/components/Form/Form.stories.tsx`

**Interfaces:** consumes `FormProps.showPlaceholder` and the field `showPlaceholder` props from Tasks 2-6.

- [ ] **Step 1: Add the toggle and empty-field examples**

In `FormFields` (`name: 'All form fields'`):

- Add `const [showPlaceholder, setShowPlaceholder] = useState(false);` next to `isDisabled`/`isReadOnly`.
- Add a third `<Toggle isSelected={showPlaceholder} onChange={setShowPlaceholder}>showPlaceholder</Toggle>`.
- Pass `showPlaceholder={showPlaceholder}` to `<Form>`.
- Keep the existing filled fields and add empty fields with placeholders covering each render path, so toggling `isDisabled`/`isReadOnly` hides their placeholders and toggling `showPlaceholder` brings them back:
  - `<Input label="Input (empty)" placeholder="Type a word..." isClearable />`
  - an empty `SelectNext` reusing the existing option items;
  - `<DatePicker label="DatePicker (empty)" />`;
  - `<TimePicker label="TimePicker (empty)" />`;
  - `<TagInput<{ id: string; name: string }> label="Tag input (empty)" placeholder="Type and press Enter" items={[]}>{(item) => <TagInput.Tag key={item.id}>{item.name}</TagInput.Tag>}</TagInput>`;
  - the existing empty `TimeRange` field stays as is.

- [ ] **Step 2: Verify the story compiles and lint passes**

Run: `pnpm type-check` and `pnpm eslint packages/components/src/components/Form/Form.stories.tsx --max-warnings=0`
Expected: PASS.

- [ ] **Step 3: Commit**

```powershell
git add packages/components/src/components/Form/Form.stories.tsx
git commit -m "docs(form-field): show showPlaceholder in the all-fields story"
```

### Task 8: E2E stories, Playwright checks and Docker baselines

**Files:**

- Modify: `packages/components/src/components/Input/Input.e2e.stories.tsx`, `Input/Input.e2e.ts`
- Modify: `packages/components/src/components/SelectNext/SelectNext.e2e.stories.tsx`, `SelectNext/SelectNext.e2e.ts`
- Modify: `packages/components/src/components/TagInput/TagInput.e2e.stories.tsx`, `TagInput/TagInput.e2e.ts`
- Modify: `packages/components/src/components/DateInput/DateInput.e2e.stories.tsx`, `DateInput/DateInput.e2e.ts`
- Regenerate baselines under the affected `__screenshots__/` directories (Docker only).

**Interfaces:** consumes the `showPlaceholder` prop and `data-placeholder-hidden` from earlier tasks.

- [ ] **Step 1: Add `showPlaceholder` state columns to the four grids**

In each story's `states` array add:

- `{ title: 'disabled showPlaceholder', isDisabled: true, showPlaceholder: true }`
- `{ title: 'readonly showPlaceholder', isReadOnly: true, showPlaceholder: true }`

For `Input` and `DateInput` the state type extends the component props, so no type change is needed. For `SelectNext` and `TagInput` the state type is spelled out or `Partial<TagInputProps<...>>`: add `showPlaceholder?: boolean` to it (for `TagInput`, `Partial<TagInputProps<Item>>` already includes it; add only the two state entries).

- [ ] **Step 2: Add Playwright assertions for the three CSS paths**

- `Input.e2e.ts`: in `e2eGotoStory(page, 'e2e-input--state-and-style')`, assert that the first empty `disabled` and `readonly` groups have `[data-placeholder-hidden]` and the `disabled showPlaceholder` / `readonly showPlaceholder` groups do not. The actual `::placeholder` opacity is pinned by the screenshot baseline.
- `SelectNext.e2e.ts`: locate the first empty `disabled` row's placeholder text (`Placeholder`) and assert its computed `color` is transparent and its group has `[data-placeholder-hidden]`; assert the `disabled showPlaceholder` and `readonly showPlaceholder` rows are neither transparent nor marked hidden.
- `DateInput.e2e.ts`: in the first empty `disabled` and `readonly` rows assert the placeholder segment spans (the spans inside the field whose text is the segment placeholder) have computed `opacity === '0'`, and that `disabled showPlaceholder` / `readonly showPlaceholder` rows keep `opacity` of `1`.
- `TagInput.e2e.ts`: compare `boundingBox()` of the first empty `disabled` input against the first empty `disabled showPlaceholder` input and assert equal width and height (geometry does not change); same for `readonly` vs `readonly showPlaceholder`.

- [ ] **Step 3: Regenerate and inspect baselines in Docker**

Run: `pnpm e2e:docker:update-snapshots`
Expected: only `__screenshots__` of the listed fields (and `SearchExpandable`'s disabled-expanded state through its inner `SearchInput`) change; filled disabled/read-only rows remain visually identical; review the changed PNGs before committing.

- [ ] **Step 4: Run the affected e2e specs in Docker**

Run: `pnpm e2e:docker packages/components/src/components/Input packages/components/src/components/SelectNext packages/components/src/components/TagInput packages/components/src/components/DateInput`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add packages/components/src/components/*/__screenshots__ packages/components/src/components/Input packages/components/src/components/SelectNext packages/components/src/components/TagInput packages/components/src/components/DateInput packages/components/src/components/SearchExpandable
git commit -m "test(form-field): cover showPlaceholder in e2e baselines"
```

### Task 9: API reports and final checks

**Files:**

- Modify: `tools/public_api_guard/components/*.api.md` (generated; only the reports `check-api`/`approve-api` change).

**Interfaces:** none new; locks the public API added in Tasks 1-6.

- [ ] **Step 1: Build packages and refresh API reports**

Run: `pnpm build`
Then: `pnpm approve-api`
Run: `pnpm check-api`
Expected: `check-api` passes; only reports for `Form`, `FormField`, and the fields whose props types changed (`Input`, `Textarea`, `InputNumber`, `SearchInput`, `TagInput`, `TagAutocomplete`, `SelectNext`, `TreeSelect`, `Autocomplete`, `DatePicker`, `DateInput`, `TimePicker`, `TimeRange`) changed.

- [ ] **Step 2: Run the full verification set**

Run: `pnpm type-check`
Run: `pnpm lint`
Run: `pnpm format:check`
Run: `pnpm vitest run`
Expected: all pass; fix any formatting/lint warnings rather than suppressing them.

- [ ] **Step 3: Commit**

```powershell
git add tools/public_api_guard
git commit -m "chore(form-field): update API reports for showPlaceholder"
```
