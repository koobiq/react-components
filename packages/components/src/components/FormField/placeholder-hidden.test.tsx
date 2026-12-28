import type { ReactElement } from 'react';

import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Autocomplete } from '../Autocomplete';
import { DateInput } from '../DateInput';
import { DatePicker } from '../DatePicker';
import { Form } from '../Form';
import { Input } from '../Input';
import { InputNumber } from '../InputNumber';
import { Provider } from '../Provider';
import { SearchInput } from '../SearchInput';
import { SelectNext } from '../SelectNext';
import { TagInput } from '../TagInput';
import { Textarea } from '../Textarea';
import { TimePicker } from '../TimePicker';
import { TimeRange } from '../TimeRange';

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
    'TagInput',
    (props) => (
      <TagInput<{ id: string; name: string }>
        label="Field"
        placeholder="Placeholder"
        items={[]}
        {...props}
      >
        {() => null}
      </TagInput>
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

const dateFields: [string, (props: StateProps) => ReactElement][] = [
  ['DateInput', (props) => <DateInput label="Field" {...props} />],
  ['DatePicker', (props) => <DatePicker label="Field" {...props} />],
  ['TimePicker', (props) => <TimePicker label="Field" {...props} />],
];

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

const fields = [
  ...nativeFields,
  ...selectField,
  ...dateFields,
  ...timeRangeField,
];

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

it('keeps the SelectNext placeholder text in the DOM when hidden', () => {
  const { container } = render(
    inProvider(
      <SelectNext label="Field" placeholder="Placeholder" isDisabled>
        {null}
      </SelectNext>
    )
  );

  expect(getGroup(container)).toHaveAttribute(
    'data-placeholder-hidden',
    'true'
  );

  expect(container).toHaveTextContent('Placeholder');
});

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
