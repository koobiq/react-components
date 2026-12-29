# DS-5564: Hide placeholder in read-only and disabled form fields

## Intent

In `isReadOnly` and `isDisabled` states a user cannot type into a field, so the
placeholder is not needed and has been mistaken for an entered value. Hide the
placeholder by default in every `FormField`-based field, without changing the
field's geometry, and provide a `showPlaceholder` option that restores the
previous behaviour: per field, and as a `Form`-level default with per-field
override.

Source: comment by rmnturov on koobiq/react-components#481 (DS-5292).

## Goals

- By default the placeholder is not visible in `isReadOnly` and `isDisabled`
  for `Input`, `Textarea`, `InputNumber`, `SearchInput`, `TagInput` (and
  `TagAutocomplete`, which extends its props), `SelectNext`, `TreeSelect`,
  `Autocomplete`, `DatePicker`, `TimePicker`, `TimeRange.Field`, and
  `DateInput` (the same field class as `DatePicker`, which renders through it).
- Field geometry does not change: no width, height or layout shift, including
  `TagInput`'s `field-sizing: content` and its fallback mirror.
- The placeholder stays in the DOM and keeps its `placeholder` attribute, so a
  field without a label keeps its accessible name.
- An option restores the previous behaviour: `showPlaceholder` on each field,
  and `showPlaceholder` on `Form` as the default for all fields in the form;
  the field value overrides the form value.
- Tests, the "All form fields" story, API reports and affected e2e baselines
  are updated.

## Non-goals

- No change to the placeholder colour in enabled, invalid or focused states.
- No `Provider`-level option (see Approaches).
- No new props on deprecated `Select` or on `SearchExpandable`; both inherit
  the shared behaviour through the components they render, and keep their
  existing escape hatches (`slotProps.group.showPlaceholder` for `Select`,
  `Form` default for any field inside a `Form`).
- No change to `InlineEdit` or other components that do not render through
  `FormField.ControlGroup`.
- No change to the public API of `FormField` itself (only
  `FormField.ControlGroup` gets the shared prop).

## Anti-goals

- Removing the `placeholder` attribute or text from the DOM.
- Changing any size, spacing or box-model property to hide the text.
- Copying the hiding rules into each field's component stylesheet instead of
  the shared form-field modules.

## Constraints

- Repository: `koobiq/react-components`; React Aria Components primitives.
- CSS Modules; Stylelint enforces logical properties, declaration order and
  custom-property kebab-case; CI runs ESLint and Stylelint with
  `--max-warnings=0`.
- Public API is guarded by API Extractor reports; any exported type change
  needs `pnpm build` followed by `pnpm approve-api <Name>`.
- Boolean props default to `false`; a natural default of `true` is inverted in
  the name. The default behaviour here is hiding, so the opt-out prop is the
  positive `showPlaceholder` (default `false`).
- E2E baselines are linux/arm64 and are regenerated only through Docker
  (`pnpm e2e:docker` / `pnpm e2e:docker:update-snapshots`).
- In the default Storybook/usage, fields sit inside `Form`, whose existing
  props (`labelPlacement`, `labelAlign`, `isDisabled`, `isReadOnly`) are
  defaults that a field prop overrides.

## Prior art and research

Survey of React libraries (sources in the research note handed with this
design):

- Mainstream React kits keep the placeholder visible in disabled and read-only
  states and only dim it with a disabled/muted colour: MUI `InputBase`,
  Ant Design, Carbon, Fluent UI v9, PatternFly, Semi, Arco, Primer; or reduce
  opacity: Mantine, Radix Themes, Chakra. MUI hides a placeholder only under
  an unshrunk floating label (`opacity: 0 !important`, revealed on focus).
- MUI X date fields keep the format placeholder in `readOnly`; the request to
  hide it (mui/mui-x#11802) is open.
- React Aria Components are style-free and expose `data-disabled` /
  `data-readonly`; the placeholder policy belongs to the styled layer.
- Hiding does exist in some systems: Vaadin (web components) hides the
  placeholder with `opacity: 0` in `[readonly]` and `[disabled]` (vaadin/
  web-components#5426, aligned with TextField/ComboBox/DatePicker); Koobiq
  Angular hides it in disabled only via a `transparent` placeholder token
  (koobiq/angular-components#2393, with the note that the attribute stays for
  the accessible name); Angular Material chips remove the `placeholder`
  attribute when disabled (angular/components#32979).

So the default in this task is a deliberate Koobiq design choice, not the
React-ecosystem default; the option matters for teams that prefer the usual
behaviour.

Opt-out patterns in React libraries:

- Global behaviour defaults live in a provider or theme, with component props
  overriding them: Mantine `theme.components.X.defaultProps` (scoped by
  `MantineThemeProvider`), MUI `createTheme({ components: { ... defaultProps }})`,
  Ant Design `ConfigProvider` (`button.autoInsertSpace`, `componentSize`, ...).
- Per-component props are the standard per-instance override everywhere.
- Fluent UI and Radix Themes configure tokens/`Theme` props; React Aria and
  Base UI have no defaults provider.

Koobiq has no `defaultProps` mechanism, but `Form` already plays that role for
field defaults, and its fields override them with their own props. That is the
closest analogue of a scoped provider default and is why the form-level
default is added there.

## Approaches

### Hiding mechanism

1. **Shared state attribute on `FormField.ControlGroup` + rules in the
   placeholder-owning CSS modules (chosen).** `ControlGroup` decides once
   whether the placeholder is hidden, exposes it as `data-placeholder-hidden`,
   and sets the placeholder custom properties (`--form-field-placeholder-opacity`
   and `--form-field-placeholder-color`) on the group; `FormFieldInput`,
   `FormFieldSelect` and `DateSegment` read those properties. Every nested
   group re-declares them on its own element, so hiding stays scoped to the
   nearest control group. Explicit, covers native inputs, select-like controls
   and date segments, and keeps the DOM.
2. **Only override `--form-field-control-placeholder-color: transparent` in
   `ControlGroup`.** One rule instead of three, but `DateSegment`'s `:focus`
   rule paints the segment with `HighlightText` over the variable, so a
   focused placeholder segment in a read-only field could reappear; the
   coupling is implicit and spans modules.
3. **Remove `placeholder` / placeholder text in JS.** Rejected: changes
   geometry (TagInput sizing, `FormField.Select`'s kept size) and drops the
   accessible-name fallback.

### FormFieldControlGroup attribute

Set `data-placeholder-hidden="true"` (using the repo's `value || undefined`
convention) when `(isDisabled || isReadOnly)` and the resolved
`showPlaceholder` is false. `ControlGroup` already receives the effective
`isDisabled` / `isReadOnly` from every field.

### Option level

1. **Field prop only** — Angular parity and explicit, but restoring the old
   behaviour form- or app-wide means repeating the prop on every field; the
   React-ecosystem convention for a global default is a provider/theme.
2. **`Form` default + field override (chosen).** `Form` already provides
   form-wide field defaults that a field prop overrides (for example
   `labelPlacement`). Adds one prop to `Form` and one to each field. Standalone
   fields outside a `Form` use their own prop.
3. **`Provider`-level (alone or layered with `Form`).** Provider currently
   carries only environment settings (locale, breakpoints, router); a
   per-form exception would be impossible, and stacking Provider -> Form ->
   field adds three public levels and 13 new props for one flag.

## Design

### Public API

- `Form`: new `showPlaceholder?: boolean`, default `false`.
  JSDoc: whether placeholders stay visible when the form's fields are
  disabled or read-only. Stored in `FormContext` (`showPlaceholder?: boolean`)
  and provided by `Form`.
- Fields: new `showPlaceholder?: boolean`, default `false`, with the same
  JSDoc plus "Overrides the `Form` value". Added to the public props type of:
  `Input`, `Textarea`, `InputNumber`, `SearchInput`, `TagInput` (so also
  `TagAutocomplete`, whose props extend `TagInputProps` and whose
  `tagFieldProps` pass the prop through to `TagInputInner`),
  `SelectNext`, `TreeSelect`, `Autocomplete`, `DatePicker`, `DateInput`,
  `TimePicker`, `TimeRangeField` (`TimeRange.Field`).
- `FormFieldControlGroup`: new `showPlaceholder?: boolean`,
  `isNativeDisabled?: boolean` and `isNativeReadOnly?: boolean` in
  `FormFieldControlGroupProps`. Fields forward `showPlaceholder` into
  `groupProps`; it is also reachable through `slotProps.group.showPlaceholder`
  on every field (including deprecated `Select`). The native flags carry a
  `slotProps.input` / `slotProps.textarea` `disabled` / `readOnly` override
  for placeholder visibility only: they do not change the group's disabled or
  read-only styling, `data-readonly` or the clear button state, which keep
  following the field state used by the clear handlers.
- Resolution in `FormFieldControlGroup`:

  ```tsx
  const { showPlaceholder: formShowPlaceholder } = useForm();
  const isPlaceholderHidden =
    Boolean(
      (isNativeDisabled ?? isDisabled ?? formIsDisabled) ||
      (isNativeReadOnly ?? isReadOnly ?? formIsReadOnly)
    ) && !(showPlaceholder ?? formShowPlaceholder ?? false);
  ```

  Precedence for availability: native slot override -> field/group prop ->
  `Form` value. `showPlaceholder` precedence stays field/group prop -> `Form`
  value -> `false`. A field can therefore hide the placeholder inside a form
  that sets `showPlaceholder`, and can show it inside a form that does not.

- `FormField.Select`, `FormField.Input`, `FormField.InputDate` need no
  changes beyond `ControlGroup`'s attribute.

### CSS

- `FormFieldControlGroup.module.css`: `.base` declares
  `--form-field-placeholder-opacity: 1` and
  `--form-field-placeholder-color: var(--form-field-control-placeholder-color)`;
  `.base[data-placeholder-hidden]` sets them to `0` and `transparent`. A
  nested group re-declares both on its own element, so a hidden outer group
  does not hide a nested field's placeholder.
- `FormFieldInput.module.css`: hide the native placeholder with
  `&::placeholder { opacity: var(--form-field-placeholder-opacity, 1); }`.
  Applies to `Input`, `Textarea`, `InputNumber`, `SearchInput`, `TagInput` /
  `TagAutocomplete`, `Autocomplete`.
- `FormFieldSelect.module.css`: `.hasPlaceholder` takes its colour from
  `var(--form-field-placeholder-color, var(--form-field-control-placeholder-color))`
  and fades with `opacity: var(--form-field-placeholder-opacity, 1)`.
  Forced-colors modes force-adjust `color` but not `opacity`, so the opacity
  keeps the hidden placeholder invisible there too.
  Applies to `SelectNext`, `TreeSelect`, `TimeRange.Field` (and deprecated
  `Select`). The placeholder text and the size-bearing `.hiddenPlaceholder`
  span stay in place.
- `DateSegment.module.css`: hide placeholder segments and literal separators
  that are drawn with the placeholder colour via
  `opacity: var(--form-field-placeholder-opacity, 1)` on `.placeholder` and
  `.literal:not(.hasValue)`. A literal separator counts as a value once any
  editable segment is filled, so a partially entered read-only or disabled
  date keeps its separators visible. `opacity` also wins over `.base:focus`'s
  `HighlightText`, so a focused read-only segment does not reveal the
  placeholder; the control group's own focus ring is unaffected. Applies to
  `DateInput`, `DatePicker` and `TimePicker`.
- No size, padding, margin or display properties are touched; the hidden
  elements keep their layout.

### Component wiring

- Every listed field adds `showPlaceholder` to its own props type, resolves it
  only where it builds `groupProps`, and merges `showPlaceholder` into the
  existing `mergeProps(..., slotProps?.group)` so `slotProps.group` can still
  override it. Fields with a native input slot (`Input`, `Textarea`,
  `InputNumber`, `SearchInput`, `TagInput`, `Autocomplete`) also pass
  `slotProps.input` / `slotProps.textarea` `disabled` and `readOnly` as
  `isNativeDisabled` and `isNativeReadOnly` to `ControlGroup`.
- `DatePicker` forwards its `showPlaceholder` to `DateInput` (its props type
  gains the prop too).
- `TimeRange` root is unchanged; the prop lives on `TimeRange.Field`, next to
  `placeholder`.
- `TagAutocomplete` needs no runtime change if `showPlaceholder` travels in
  `restProps` / `tagFieldProps`; verify it reaches `TagInputInner`. If a
  wrapper drops it, forward it explicitly.
- Deprecated `Select` and `SearchExpandable`: no new top-level prop. Both get
  the default hiding through the shared modules; `Select` keeps
  `slotProps.group.showPlaceholder` and the `Form` default, and
  `SearchExpandable` gets the `Form` default when placed in a form.

### Story: "All form fields"

`Form.stories.tsx` (`FormFields`): add a `showPlaceholder` toggle next to
`isDisabled` / `isReadOnly` and bind it to `<Form showPlaceholder={...}>`.
Make sure the form shows empty fields with placeholders for each rendering
path — a text field (`Input`), a select-like field (`SelectNext`),
`TagInput`, a segment field (`DatePicker` / `TimePicker`) and `TimeRange` — so
turning the state toggles on hides their placeholders and turning
`showPlaceholder` on brings them back; keep filled fields in the story to show
that entered values remain visible.

### Tests and verification

- Vitest + RTL:
  - `FormFieldControlGroup`: `data-placeholder-hidden` is set for `isDisabled`
    and `isReadOnly`, absent when enabled, absent when `showPlaceholder`, and
    follows `FormContext` unless the prop overrides it.
  - Each listed field plus `DateInput`: the rendered control group exposes
    `data-placeholder-hidden` in disabled and read-only states; `showPlaceholder`
    removes it; `Form showPlaceholder` removes it and a field
    `showPlaceholder={false}` restores it (table-driven tests where the
    component shape allows).
  - `Form` test: `showPlaceholder` reaches `FormContext`.
- E2E: existing `X.e2e.stories.tsx` grids for the listed components include
  empty disabled/read-only states with placeholders, so their screenshots
  change; add `showPlaceholder: true` state(s) to the affected grids (at least
  for the native-input, select-like, tag and date-segment paths) so both the
  default and the opt-out are locked visually; regenerate baselines with
  Docker (linux/arm64). `SearchExpandable`'s disabled-expanded screenshot may
  also change through its inner `SearchInput`; confirm and update.
- API guard: `pnpm build` then `pnpm approve-api` for every affected component
  (`Form`, `FormField`, and each field whose props type changed, including
  `TagAutocomplete` if its derived props change); commit the updated reports;
  run `pnpm check-api`.
- Checks: related `pnpm vitest run <paths>`, `pnpm type-check`, ESLint and
  Stylelint with `--max-warnings=0`, `pnpm format:check` (or `format:write`).

## What is left to the builder

- Exact edits per field (prop destructure, `groupProps` member, types, JSDoc
  wording) and the order of the new CSS rules.
- Whether to extend every e2e grid or a representative subset with the
  `showPlaceholder` state; all changed baselines must be regenerated in
  Docker.
- Confirm `TagAutocomplete`'s prop propagation and decide whether any MDX
  prose needs a sentence beyond the generated Props table.
- Run `check-api` to enumerate exactly which API reports changed.
