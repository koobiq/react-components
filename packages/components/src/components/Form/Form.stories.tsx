import { type FormEvent, useRef, useState } from 'react';

import { Time, parseDate } from '@internationalized/date';
import type { Meta, StoryObj } from '@storybook/react';

import { Alert } from '../Alert';
import { Autocomplete } from '../Autocomplete';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import { CheckboxGroup } from '../CheckboxGroup';
import { DatePicker } from '../DatePicker';
import { FlexBox } from '../FlexBox';
import { FormField } from '../FormField';
import { useListData } from '../index';
import { Input } from '../Input';
import { InputNumber } from '../InputNumber';
import { spacing } from '../layout';
import { Radio, RadioGroup } from '../RadioGroup';
import { SearchInput } from '../SearchInput';
import { SelectNext } from '../SelectNext';
import { TagInput } from '../TagInput';
import { Textarea } from '../Textarea';
import { TimePicker } from '../TimePicker';
import { TimeRange } from '../TimeRange';
import { Toggle } from '../Toggle';
import { TreeSelect } from '../TreeSelect';
import { Typography } from '../Typography';

import { Form, type FormProps } from './index';

const meta = {
  title: 'Components/Form',
  component: Form,
  parameters: {
    layout: 'centered',
  },
  argTypes: {},
  subcomponents: {
    'Form.Group': Form.Group,
    'Form.Caption': Form.Caption,
    'Form.Actions': Form.Actions,
  },
} satisfies Meta<typeof Form>;

export default meta;
type Story = StoryObj<FormProps>;

export const Base: Story = {
  render: function Render(args) {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Fake server used in this example.
    const callServer = () =>
      new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(
            new Error(
              'Failed to sign in. Please check your login and password.'
            )
          );
        }, 400);
      });

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setIsLoading(true);
      setError(null);

      try {
        await callServer();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong');
      } finally {
        setIsLoading(false);
      }
    };

    return (
      <Form
        isDisabled={isLoading}
        style={{ width: 240 }}
        onSubmit={handleSubmit}
        labelPlacement={{ xs: 'top', m: 'side' }}
        {...args}
      >
        {error && (
          <Form.Caption>
            <Alert status="error" isCompact isColored>
              {error}
            </Alert>
          </Form.Caption>
        )}
        <Input
          type="text"
          name="login"
          label="Login"
          errorMessage="Login is required"
          slotProps={{ label: { isRequired: false } }}
          isRequired
          autoFocus
        />
        <Input
          name="password"
          type="password"
          label="Password"
          errorMessage="Password is required"
          slotProps={{ label: { isRequired: false } }}
          isRequired
        />
        <Form.Actions>
          <Button type="submit" isLoading={isLoading}>
            Submit
          </Button>
        </Form.Actions>
      </Form>
    );
  },
};

export const Events: Story = {
  render: function Render() {
    const [action, setAction] = useState<string | null>(null);

    return (
      <Form
        style={{ width: 240 }}
        onReset={() => setAction('reset')}
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));

          setAction(`submit ${JSON.stringify(data)}`);
        }}
      >
        <Input
          type="text"
          name="username"
          label="Username"
          errorMessage="Please enter a valid username"
          slotProps={{ label: { isRequired: false } }}
          isRequired
          fullWidth
        />
        <Input
          name="email"
          type="email"
          label="Email"
          errorMessage="Please enter a valid email"
          slotProps={{ label: { isRequired: false } }}
          isRequired
          fullWidth
        />
        <FlexBox gap="m" className={spacing({ mbe: 'm' })}>
          <Button type="submit">Submit</Button>
          <Button type="reset">Reset</Button>
        </FlexBox>
        {action && (
          <Typography>
            Action: <code>{action}</code>
          </Typography>
        )}
      </Form>
    );
  },
};

export const Validation: Story = {
  render: function Render() {
    // Fake server used in this example.
    function callServer() {
      return {
        errors: {
          username: 'Sorry, this username is taken.',
        },
      };
    }

    const [errors, setErrors] = useState({});

    const onSubmit = (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();

      const data = Object.fromEntries(new FormData(e.currentTarget));

      if (!data.username) {
        setErrors({ username: 'Username is required' });

        return;
      }

      const result = callServer();

      setErrors(result.errors);
    };

    return (
      <Form
        onSubmit={onSubmit}
        style={{ width: 240 }}
        validationErrors={errors}
      >
        <Input label="Username" name="username" fullWidth />
        <Button type="submit">Submit</Button>
      </Form>
    );
  },
};

export const ValidationBehavior: Story = {
  render: function Render() {
    const onSubmit = (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
    };

    return (
      <Form
        onSubmit={onSubmit}
        style={{ width: 240 }}
        validationBehavior="aria"
      >
        <Input
          type="text"
          name="username"
          label="Username"
          slotProps={{ label: { isRequired: false } }}
          validate={(value) => {
            if (value.length < 3) {
              return 'Username must be at least 3 characters long';
            }

            return value === 'admin' ? 'Nice try!' : null;
          }}
          isRequired
        />
        <Button type="submit">Submit</Button>
      </Form>
    );
  },
};

export const LabelPlacementAlignment: Story = {
  name: 'Label placement and alignment',
  render: () => (
    <Form labelPlacement="side" style={{ width: 240 }}>
      <Input
        type="text"
        name="username"
        label="Username"
        errorMessage="Please enter a valid username"
        slotProps={{ label: { isRequired: false } }}
        fullWidth
        isRequired
      />
      <Input
        name="email"
        type="email"
        label="Email"
        errorMessage="Please enter a valid email"
        slotProps={{ label: { isRequired: false } }}
        fullWidth
        isRequired
      />
    </Form>
  ),
};

export const LabelInlineSize: Story = {
  name: 'Label inline size',
  render: () => (
    <Form labelInlineSize="1/2" labelPlacement="side" style={{ width: 240 }}>
      <Input
        type="text"
        name="username"
        label="Username"
        errorMessage="Please enter a valid username"
        slotProps={{ label: { isRequired: false } }}
        fullWidth
        isRequired
      />
      <Input
        name="email"
        type="email"
        label="Email"
        errorMessage="Please enter a valid email"
        slotProps={{ label: { isRequired: false } }}
        fullWidth
        isRequired
      />
    </Form>
  ),
};

export const ReadOnly: Story = {
  render: function Render() {
    return (
      <Form isReadOnly style={{ width: 240 }}>
        <Input
          type="text"
          name="username"
          label="Username"
          errorMessage="Please enter a valid username"
          slotProps={{ label: { isRequired: false } }}
          fullWidth
          isRequired
        />
        <Input
          name="email"
          type="email"
          label="Email"
          errorMessage="Please enter a valid email"
          slotProps={{ label: { isRequired: false } }}
          fullWidth
          isRequired
        />
      </Form>
    );
  },
};

export const Disabled: Story = {
  render: function Render() {
    return (
      <Form isDisabled style={{ width: 240 }}>
        <Input
          type="text"
          name="username"
          label="Username"
          errorMessage="Please enter a valid username"
          slotProps={{ label: { isRequired: false } }}
          fullWidth
          isRequired
        />
        <Input
          name="email"
          type="email"
          label="Email"
          errorMessage="Please enter a valid email"
          slotProps={{ label: { isRequired: false } }}
          fullWidth
          isRequired
        />
      </Form>
    );
  },
};

export const ResponsiveValues: Story = {
  parameters: {
    layout: 'padded',
  },
  render: function Render() {
    return (
      <Form labelPlacement={{ xs: 'top', l: 'side' }} style={{ maxWidth: 360 }}>
        <Input
          type="text"
          name="username"
          label="Username"
          errorMessage="Please enter a valid username"
          slotProps={{ label: { isRequired: false } }}
          fullWidth
          isRequired
        />
        <Input
          name="email"
          type="email"
          label="Email"
          errorMessage="Please enter a valid email"
          slotProps={{ label: { isRequired: false } }}
          fullWidth
          isRequired
        />
      </Form>
    );
  },
};

export const Subcomponents: Story = {
  render: function Render() {
    return (
      <div style={{ maxWidth: 400 }}>
        <Typography variant="title" as="h1">
          My form
        </Typography>
        <Form className={spacing({ mbs: 'l' })}>
          <Form.Caption>
            <Typography>
              Lorem ipsum dolor sit amet, consectetur adipisicing elit.
              Distinctio, odio?
            </Typography>
          </Form.Caption>
          <Input
            type="text"
            name="name"
            label="Name"
            errorMessage="Please enter a valid username"
            fullWidth
            isRequired
          />
          <Input
            name="email"
            type="email"
            label="Email"
            errorMessage="Please enter a valid email"
            fullWidth
            isRequired
          />
          <Form.Group>
            <Typography variant="text-normal-strong">
              Shipping details:
            </Typography>
            <Input
              name="street adress"
              label="Street adress"
              fullWidth
              isRequired
            />
            <Textarea label="Delivery notes" name="delivery notes" fullWidth />
          </Form.Group>
          <Form.Actions>
            <Button type="submit">Submit</Button>
          </Form.Actions>
        </Form>
      </div>
    );
  },
};

export const FormFields: Story = {
  parameters: {
    layout: 'padded',
  },
  name: 'All form fields',
  render: function Render() {
    const [isDisabled, setDisabled] = useState(false);
    const [isReadOnly, setReadOnly] = useState(false);
    const [showPlaceholder, setShowPlaceholder] = useState(false);

    const tags = useListData<{ id: string; name: string }>({
      initialItems: [{ id: 'react', name: 'React' }],
    });

    const emptyTags = useListData<{ id: string; name: string }>({
      initialItems: [],
    });

    const tagCounter = useRef(1);

    const createTags = (values: string[]) =>
      values.map((name) => {
        tagCounter.current += 1;

        return {
          id: `tag-${tagCounter.current}-${name}`,
          name,
        };
      });

    const addTags = (values: string[]) => tags.append(...createTags(values));

    const addEmptyTags = (values: string[]) =>
      emptyTags.append(...createTags(values));

    return (
      <>
        <FlexBox
          gap="l"
          style={{ maxWidth: 400, marginBlockEnd: 'var(--kbq-size-l)' }}
        >
          <Toggle isSelected={isDisabled} onChange={setDisabled}>
            isDisabled
          </Toggle>
          <Toggle isSelected={isReadOnly} onChange={setReadOnly}>
            isReadOnly
          </Toggle>
          <Toggle isSelected={showPlaceholder} onChange={setShowPlaceholder}>
            showPlaceholder
          </Toggle>
        </FlexBox>
        <Form
          labelPlacement={{ xs: 'top', m: 'side' }}
          labelInlineSize="2/5"
          style={{ maxWidth: 400 }}
          isDisabled={isDisabled}
          isReadOnly={isReadOnly}
          showPlaceholder={showPlaceholder}
        >
          <SelectNext
            label="Select"
            placeholder="Select an option"
            defaultValue="1"
            isClearable
          >
            <SelectNext.Item id="1">Option 1</SelectNext.Item>
            <SelectNext.Item id="2">Option 2</SelectNext.Item>
            <SelectNext.Item id="3">Option 3</SelectNext.Item>
          </SelectNext>
          <SelectNext
            label="Select (empty)"
            placeholder="Select an option"
            isClearable
          >
            <SelectNext.Item id="1">Option 1</SelectNext.Item>
            <SelectNext.Item id="2">Option 2</SelectNext.Item>
            <SelectNext.Item id="3">Option 3</SelectNext.Item>
          </SelectNext>
          <Input
            label="Input"
            placeholder="Type a word..."
            defaultValue="Some text"
            isClearable
          />
          <Input
            label="Input (empty)"
            placeholder="Type a word..."
            isClearable
          />
          <TagInput<{ id: string; name: string }>
            label="Tag input"
            placeholder="Type and press Enter"
            items={tags.items}
            onAdd={addTags}
            onRemove={(keys) => tags.remove(...keys)}
          >
            {(item) => <TagInput.Tag key={item.id}>{item.name}</TagInput.Tag>}
          </TagInput>
          <TagInput<{ id: string; name: string }>
            label="Tag input (empty)"
            placeholder="Type and press Enter"
            items={emptyTags.items}
            onAdd={addEmptyTags}
            onRemove={(keys) => emptyTags.remove(...keys)}
          >
            {(item) => <TagInput.Tag key={item.id}>{item.name}</TagInput.Tag>}
          </TagInput>
          <Textarea
            label="Textarea"
            placeholder="Type a word..."
            defaultValue="Some longer text"
          />
          <InputNumber
            label="InputNumber"
            placeholder="Type a number..."
            defaultValue={42}
          />
          <SearchInput
            label="SearchInput"
            placeholder="Type a word..."
            defaultValue="best js tricks"
          />
          <TimePicker label="TimePicker" defaultValue={new Time(11, 45)} />
          <TimePicker label="TimePicker (empty)" />
          <DatePicker
            label="DatePicker"
            defaultValue={parseDate('2025-02-03')}
          />
          <DatePicker label="DatePicker (empty)" />
          <RadioGroup label="RadioGroup" defaultValue="windows">
            <Radio value="windows">Windows</Radio>
            <Radio value="macos">macOS</Radio>
            <Radio value="linux">Linux</Radio>
            <Radio value="other">Other</Radio>
          </RadioGroup>
          <Autocomplete
            label="Autocomplete"
            placeholder="Select a protocol"
            defaultSelectedKey="tls"
            isClearable
          >
            <Autocomplete.Item key="tls">TLS</Autocomplete.Item>
            <Autocomplete.Item key="ssh">SSH</Autocomplete.Item>
            <Autocomplete.Item key="pgp">PGP</Autocomplete.Item>
            <Autocomplete.Item key="ipsec">IPSec</Autocomplete.Item>
            <Autocomplete.Item key="kerberos">Kerberos</Autocomplete.Item>
          </Autocomplete>
          <TreeSelect
            label="TreeSelect"
            placeholder="Pick value"
            selectionMode="multiple"
            defaultValue={[1, 7]}
            isClearable
          >
            <TreeSelect.Item id={1} textValue="app">
              <TreeSelect.ItemContent>app</TreeSelect.ItemContent>
              <TreeSelect.Item id={2} textValue="Http">
                <TreeSelect.ItemContent>Http</TreeSelect.ItemContent>
                <TreeSelect.Item id={3} textValue="index.html">
                  <TreeSelect.ItemContent>index.html</TreeSelect.ItemContent>
                </TreeSelect.Item>
              </TreeSelect.Item>
              <TreeSelect.Item id={4} textValue="Providers">
                <TreeSelect.ItemContent>Providers</TreeSelect.ItemContent>
                <TreeSelect.Item id={5} textValue="EventServiceProvider.js">
                  <TreeSelect.ItemContent>
                    EventServiceProvider.js
                  </TreeSelect.ItemContent>
                </TreeSelect.Item>
              </TreeSelect.Item>
            </TreeSelect.Item>
            <TreeSelect.Item id={6} textValue="config">
              <TreeSelect.ItemContent>config</TreeSelect.ItemContent>
              <TreeSelect.Item id={7} textValue="app.js">
                <TreeSelect.ItemContent>app.js</TreeSelect.ItemContent>
              </TreeSelect.Item>
              <TreeSelect.Item id={8} textValue="database.js">
                <TreeSelect.ItemContent>database.js</TreeSelect.ItemContent>
              </TreeSelect.Item>
            </TreeSelect.Item>
            <TreeSelect.Item id={9} textValue="public">
              <TreeSelect.ItemContent>public</TreeSelect.ItemContent>
              <TreeSelect.Item id={10} textValue="logo.svg">
                <TreeSelect.ItemContent>logo.svg</TreeSelect.ItemContent>
              </TreeSelect.Item>
            </TreeSelect.Item>
            <TreeSelect.Item id={11} textValue=".env">
              <TreeSelect.ItemContent>.env</TreeSelect.ItemContent>
            </TreeSelect.Item>
            <TreeSelect.Item id={12} textValue=".gitignore">
              <TreeSelect.ItemContent>.gitignore</TreeSelect.ItemContent>
            </TreeSelect.Item>
            <TreeSelect.Item id={13} textValue="README.md">
              <TreeSelect.ItemContent>README.md</TreeSelect.ItemContent>
            </TreeSelect.Item>
          </TreeSelect>
          <CheckboxGroup label="CheckboxGroup" defaultValue={['one']}>
            <Checkbox value="one">One</Checkbox>
            <Checkbox value="two">Two</Checkbox>
            <Checkbox value="three">Three</Checkbox>
          </CheckboxGroup>
          <FormField>
            <FormField.Label as="span">Inputs</FormField.Label>
            <FlexBox gap="m" style={{ inlineSize: '100%' }}>
              <Input
                aria-label="first"
                placeholder="Input 1"
                defaultValue="One"
                isClearable
              />
              <Input
                aria-label="second"
                placeholder="Input 2"
                defaultValue="Two"
                isClearable
              />
            </FlexBox>
          </FormField>
          <TimeRange defaultValue={null}>
            <TimeRange.Field label="TimeRange" placeholder="Select a period" />
          </TimeRange>
        </Form>
      </>
    );
  },
};
