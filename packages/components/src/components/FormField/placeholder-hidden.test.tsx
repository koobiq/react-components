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

// `textContent` would include the aria-hidden sizing span of FormFieldSelect,
// so strip it to assert on the text assistive tech actually reads.
const getAccessibleText = (root: Element | null) => {
  if (!root) return '';

  const clone = root.cloneNode(true) as Element;

  clone.querySelectorAll('[aria-hidden]').forEach((node) => node.remove());

  return clone.textContent ?? '';
};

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

type NativeStateSlotProps = {
  disabled?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  readOnly?: boolean;
  showPlaceholder?: boolean;
};

const nativeStateSlots: [
  string,
  (props: NativeStateSlotProps) => ReactElement,
][] = [
  [
    'Input',
    ({ disabled, isDisabled, isReadOnly, readOnly, showPlaceholder }) => (
      <Input
        label="Field"
        placeholder="Placeholder"
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        showPlaceholder={showPlaceholder}
        slotProps={{ input: { disabled, readOnly } }}
      />
    ),
  ],
  [
    'Textarea',
    ({ disabled, isDisabled, isReadOnly, readOnly, showPlaceholder }) => (
      <Textarea
        label="Field"
        placeholder="Placeholder"
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        showPlaceholder={showPlaceholder}
        slotProps={{ textarea: { disabled, readOnly } }}
      />
    ),
  ],
  [
    'InputNumber',
    ({ disabled, isDisabled, isReadOnly, readOnly, showPlaceholder }) => (
      <InputNumber
        label="Field"
        placeholder="Placeholder"
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        showPlaceholder={showPlaceholder}
        slotProps={{ input: { disabled, readOnly } }}
      />
    ),
  ],
  [
    'SearchInput',
    ({ disabled, isDisabled, isReadOnly, readOnly, showPlaceholder }) => (
      <SearchInput
        label="Field"
        placeholder="Placeholder"
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        showPlaceholder={showPlaceholder}
        slotProps={{ input: { disabled, readOnly } }}
      />
    ),
  ],
  [
    'TagInput',
    ({ disabled, isDisabled, isReadOnly, readOnly, showPlaceholder }) => (
      <TagInput<{ id: string; name: string }>
        label="Field"
        placeholder="Placeholder"
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        showPlaceholder={showPlaceholder}
        slotProps={{ input: { disabled, readOnly } }}
        items={[]}
      >
        {() => null}
      </TagInput>
    ),
  ],
  [
    'Autocomplete',
    ({ disabled, isDisabled, isReadOnly, readOnly, showPlaceholder }) => (
      <Autocomplete
        label="Field"
        placeholder="Placeholder"
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        showPlaceholder={showPlaceholder}
        slotProps={{ input: { disabled, readOnly } }}
      >
        {null}
      </Autocomplete>
    ),
  ],
];

const rootReadOnlySlots: [
  string,
  (props: { isReadOnly?: boolean; showPlaceholder?: boolean }) => ReactElement,
][] = [
  [
    'Input',
    ({ isReadOnly, showPlaceholder }) => (
      <Input
        label="Field"
        placeholder="Placeholder"
        showPlaceholder={showPlaceholder}
        slotProps={{ root: { isReadOnly } }}
      />
    ),
  ],
  [
    'InputNumber',
    ({ isReadOnly, showPlaceholder }) => (
      <InputNumber
        label="Field"
        placeholder="Placeholder"
        showPlaceholder={showPlaceholder}
        slotProps={{ root: { isReadOnly } }}
      />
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

  expect(
    getAccessibleText(container.querySelector('[data-slot="select-value"]'))
  ).toContain('Placeholder');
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

  expect(
    getAccessibleText(container.querySelector('[data-slot="select-value"]'))
  ).toContain('Placeholder');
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

describe.each(nativeStateSlots)(
  '%s native state slots',
  (_name, renderField) => {
    it('hides the placeholder when the native slot sets readOnly', () => {
      const { container } = render(inProvider(renderField({ readOnly: true })));

      expect(getGroup(container)).toHaveAttribute(
        'data-placeholder-hidden',
        'true'
      );
    });

    it('keeps the placeholder when showPlaceholder is set', () => {
      const { container } = render(
        inProvider(renderField({ readOnly: true, showPlaceholder: true }))
      );

      expect(getGroup(container)).not.toHaveAttribute(
        'data-placeholder-hidden'
      );
    });

    it('keeps the placeholder when the native slot sets readOnly to false', () => {
      const { container } = render(
        inProvider(renderField({ isReadOnly: true, readOnly: false }))
      );

      expect(getGroup(container)).not.toHaveAttribute(
        'data-placeholder-hidden'
      );
    });

    it('hides the placeholder when the native slot sets disabled', () => {
      const { container } = render(inProvider(renderField({ disabled: true })));

      expect(getGroup(container)).toHaveAttribute(
        'data-placeholder-hidden',
        'true'
      );
    });

    it('keeps the placeholder when showPlaceholder is set for native disabled', () => {
      const { container } = render(
        inProvider(renderField({ disabled: true, showPlaceholder: true }))
      );

      expect(getGroup(container)).not.toHaveAttribute(
        'data-placeholder-hidden'
      );
    });

    it('keeps the placeholder when the native slot sets disabled to false', () => {
      const { container } = render(
        inProvider(renderField({ isDisabled: true, disabled: false }))
      );

      expect(getGroup(container)).not.toHaveAttribute(
        'data-placeholder-hidden'
      );
    });
  }
);

describe.each(rootReadOnlySlots)(
  '%s root read-only slot',
  (_name, renderField) => {
    it('hides the placeholder when the root slot sets isReadOnly', () => {
      const { container } = render(
        inProvider(renderField({ isReadOnly: true }))
      );

      expect(getGroup(container)).toHaveAttribute(
        'data-placeholder-hidden',
        'true'
      );
    });

    it('keeps the placeholder when the root slot overrides a read-only Form', () => {
      const { container } = render(
        inProvider(<Form isReadOnly>{renderField({ isReadOnly: false })}</Form>)
      );

      expect(getGroup(container)).not.toHaveAttribute(
        'data-placeholder-hidden'
      );
    });

    it('keeps the placeholder when showPlaceholder is set', () => {
      const { container } = render(
        inProvider(renderField({ isReadOnly: true, showPlaceholder: true }))
      );

      expect(getGroup(container)).not.toHaveAttribute(
        'data-placeholder-hidden'
      );
    });
  }
);
