import { useRef, useState } from 'react';

import { CalendarDate, Time } from '@internationalized/date';
import {
  IconCircleInfo16,
  IconCircleQuestion16,
  IconEllipsisHorizontal16,
} from '@koobiq/react-icons';
import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '../Button';
import { ButtonToggle, ButtonToggleGroup } from '../ButtonToggleGroup';
import { DatePicker } from '../DatePicker';
import { DescriptionList } from '../DescriptionList';
import { DropdownMenu } from '../DropdownMenu';
import { FlexBox } from '../FlexBox';
import { IconButton } from '../IconButton';
import {
  InlineEdit,
  type InlineEditProps,
  type InlineEditSaveErrorContext,
} from '../index';
import { Input } from '../Input';
import { Link } from '../Link';
import { SelectNext } from '../SelectNext';
import { Tag } from '../Tag';
import { Textarea as TextareaComponent } from '../Textarea';
import { TimePicker } from '../TimePicker';
import { Tooltip } from '../Tooltip';

const meta = {
  title: 'Components/InlineEdit',
  component: InlineEdit,
  subcomponents: {
    'InlineEdit.Placeholder': InlineEdit.Placeholder,
    'InlineEdit.Text': InlineEdit.Text,
    'InlineEdit.Textarea': InlineEdit.Textarea,
    'InlineEdit.Select': InlineEdit.Select,
    'InlineEdit.Date': InlineEdit.Date,
    'InlineEdit.DateTime': InlineEdit.DateTime,
  },
  tags: ['status:new', 'date:2026-11-20'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof InlineEdit>;

export default meta;
type Story = StoryObj<InlineEditProps<string>>;

const selectItems = [{ name: 'Bruteforce' }, { name: 'DDoS' }, { name: 'DoS' }];

export const Controlled: Story = {
  render: function Render() {
    const [name, setName] = useState('Security team');
    const [displayName, setDisplayName] = useState(name);

    return (
      <div style={{ inlineSize: 320 }}>
        <InlineEdit
          aria-label="Name"
          label="Name"
          value={name}
          onChange={setName}
          onSaved={setDisplayName}
          renderView={() =>
            displayName || (
              <InlineEdit.Placeholder>Not filled</InlineEdit.Placeholder>
            )
          }
          renderEdit={({ value, onChange }) => (
            <Input
              aria-label="Name"
              value={value}
              onChange={onChange}
              fullWidth
            />
          )}
        />
      </div>
    );
  },
};

export const Uncontrolled: Story = {
  render: () => (
    <div style={{ inlineSize: 320 }}>
      <InlineEdit
        aria-label="Name"
        label="Name"
        defaultValue="Security team"
        renderView={(value) => value}
        renderEdit={({ value, onChange }) => (
          <Input
            aria-label="Name"
            value={value}
            onChange={onChange}
            fullWidth
          />
        )}
      />
    </div>
  ),
};

export const WithoutLabel: Story = {
  render: () => (
    <div style={{ inlineSize: 320 }}>
      <InlineEdit
        aria-label="Description"
        defaultValue="Monitors incidents"
        renderView={(value) => value}
        renderEdit={({ value, onChange }) => (
          <Input
            aria-label="Description"
            value={value}
            onChange={onChange}
            fullWidth
          />
        )}
      />
    </div>
  ),
};

export const InDescriptionList: Story = {
  parameters: { layout: 'padded' },
  render: () => (
    <DescriptionList style={{ inlineSize: 480, rowGap: 4 }} alignItems="center">
      {[
        ['country', 'Country', 'Spain'],
        ['capital', 'Capital', 'Madrid'],
        ['currency', 'Currency', 'Euro'],
      ].map(([id, name, value]) => (
        <DescriptionList.Group id={id} key={id}>
          <DescriptionList.Term>{name}</DescriptionList.Term>
          <DescriptionList.Description>
            <InlineEdit
              aria-label={name}
              defaultValue={value}
              renderView={(currentValue) => currentValue}
              renderEdit={({ value: draft, onChange }) => (
                <Input
                  aria-label={name}
                  value={draft}
                  onChange={onChange}
                  fullWidth
                />
              )}
            />
          </DescriptionList.Description>
        </DescriptionList.Group>
      ))}
    </DescriptionList>
  ),
};

export const MixedList: Story = {
  parameters: { layout: 'padded' },
  render: () => (
    <FlexBox
      direction="column"
      alignItems="stretch"
      style={{ inlineSize: 480 }}
    >
      <DescriptionList
        alignItems="center"
        columns="80px minmax(0, 1fr)"
        style={{ columnGap: 'var(--kbq-size-xxs)', rowGap: 0 }}
      >
        {[
          ['country', 'Country', 'Spain'],
          ['capital', 'Capital', 'Madrid'],
        ].map(([id, name, value]) => (
          <DescriptionList.Group id={id} key={id}>
            <DescriptionList.Term>{name}</DescriptionList.Term>
            <DescriptionList.Description>
              <InlineEdit
                aria-label={name}
                defaultValue={value}
                renderView={(currentValue) => currentValue}
                renderEdit={({ value: draft, onChange }) => (
                  <Input
                    aria-label={name}
                    value={draft}
                    onChange={onChange}
                    fullWidth
                  />
                )}
              />
            </DescriptionList.Description>
          </DescriptionList.Group>
        ))}
      </DescriptionList>
      <InlineEdit
        aria-label="Currency"
        label="Currency"
        defaultValue="Euro"
        style={{
          marginInlineStart: 'calc(80px + var(--kbq-size-xxs))',
        }}
        renderView={(value) => value}
        renderEdit={({ value, onChange }) => (
          <Input
            aria-label="Currency"
            value={value}
            onChange={onChange}
            fullWidth
          />
        )}
      />
    </FlexBox>
  ),
};

export const Placeholder: Story = {
  render: () => (
    <div style={{ inlineSize: 320 }}>
      <InlineEdit
        aria-label="Owner"
        label="Owner"
        defaultValue=""
        renderView={() => (
          <InlineEdit.Placeholder>Not assigned</InlineEdit.Placeholder>
        )}
        renderEdit={({ value, onChange }) => (
          <Input
            aria-label="Owner"
            value={value}
            onChange={onChange}
            fullWidth
          />
        )}
      />
    </div>
  ),
};

export const Textarea: Story = {
  render: function Render() {
    const [description, setDescription] = useState('Monitors incidents');
    const [displayDescription, setDisplayDescription] = useState(description);

    return (
      <FlexBox
        direction="column"
        alignItems="stretch"
        gap="s"
        style={{ inlineSize: 320 }}
      >
        <span>Press Ctrl/Cmd+Enter to save.</span>
        <InlineEdit
          aria-label="Description"
          label="Description"
          value={description}
          onChange={setDescription}
          onSaved={setDisplayDescription}
          showActions
          renderView={() => (
            <div
              data-testid="textarea-view"
              style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}
            >
              {displayDescription}
            </div>
          )}
          renderEdit={({ value, onChange }) => (
            <TextareaComponent
              aria-label="Description"
              value={value}
              onChange={onChange}
              rows={3}
              expand="auto-size"
              fullWidth
            />
          )}
        />
      </FlexBox>
    );
  },
};

export const Validation: Story = {
  render: () => (
    <div style={{ inlineSize: 320 }}>
      <InlineEdit
        aria-label="Name"
        label="Name"
        defaultValue=""
        validate={(value) => (value.trim() ? null : 'Name is required')}
        renderView={(value) =>
          value || <InlineEdit.Placeholder>Not filled</InlineEdit.Placeholder>
        }
        renderEdit={({ value, onChange, isInvalid }) => (
          <Input
            aria-label="Name"
            value={value}
            onChange={onChange}
            isInvalid={isInvalid}
            fullWidth
          />
        )}
      />
    </div>
  ),
};

const delayOptions = [100, 250, 500, 3000];

export const SaveProgress: Story = {
  render: function Render() {
    const [delay, setDelay] = useState<string | number>(500);

    return (
      <FlexBox direction="column" gap="l" style={{ inlineSize: 320 }}>
        <FlexBox
          direction="column"
          gap="xs"
          style={{ alignSelf: 'flex-start' }}
        >
          <span>Server response time</span>
          <ButtonToggleGroup selectedKey={delay} onSelectionChange={setDelay}>
            {delayOptions.map((option) => (
              <ButtonToggle id={option} key={option}>
                {option} ms
              </ButtonToggle>
            ))}
          </ButtonToggleGroup>
        </FlexBox>
        <InlineEdit
          aria-label="Name"
          label="Name"
          defaultValue="Security team"
          showActions
          style={{ inlineSize: '100%' }}
          onSave={() =>
            new Promise((resolve) => {
              setTimeout(resolve, Number(delay));
            })
          }
          renderView={(value) => value}
          renderEdit={({ value, onChange }) => (
            <Input
              aria-label="Name"
              value={value}
              onChange={onChange}
              fullWidth
            />
          )}
        />
      </FlexBox>
    );
  },
};

export const SaveError: Story = {
  render: function Render() {
    const attempts = useRef(0);
    const [name, setName] = useState('Security team');
    const [displayName, setDisplayName] = useState(name);
    const lastSavedName = useRef(name);

    const [saveError, setSaveError] =
      useState<InlineEditSaveErrorContext | null>(null);

    return (
      <FlexBox direction="column" gap="m" style={{ inlineSize: 320 }}>
        <InlineEdit
          aria-label="Name"
          label="Name"
          style={{ inlineSize: '100%' }}
          value={name}
          onChange={setName}
          showActions
          onSave={(nextValue) => {
            setDisplayName(nextValue);

            return new Promise((resolve, reject) => {
              attempts.current += 1;
              const attempt = attempts.current;

              setTimeout(
                () =>
                  attempt % 2 === 1
                    ? reject(new Error('Server is unavailable'))
                    : resolve(undefined),
                600
              );
            });
          }}
          renderView={() => displayName}
          onSaveError={setSaveError}
          onSaved={(savedValue) => {
            lastSavedName.current = savedValue;
            setSaveError(null);
          }}
          renderEdit={({ value, onChange }) => (
            <Input
              aria-label="Name"
              value={value}
              onChange={onChange}
              fullWidth
            />
          )}
        />
        <FlexBox gap="xs" role="group" aria-label="Save error actions">
          <Button
            variant="fade-contrast-filled"
            isDisabled={!saveError}
            onPress={() => saveError?.retrySave()}
          >
            Retry
          </Button>
          <Button
            variant="fade-contrast-filled"
            isDisabled={!saveError}
            onPress={() => saveError?.open()}
          >
            Edit
          </Button>
          <Button
            variant="fade-contrast-filled"
            isDisabled={!saveError}
            onPress={() => {
              saveError?.rollback();
              setDisplayName(lastSavedName.current);
              setSaveError(null);
            }}
          >
            Rollback
          </Button>
        </FlexBox>
      </FlexBox>
    );
  },
};

export const ActionMenu: Story = {
  render: () => (
    <div style={{ inlineSize: 320 }}>
      <InlineEdit
        aria-label="Name"
        label="Name"
        defaultValue="Security team"
        menuAriaLabel="Value actions"
        menu={
          <DropdownMenu>
            <IconButton
              aria-label="Value actions"
              variant="fade-contrast"
              isCompact
            >
              <IconEllipsisHorizontal16 />
            </IconButton>
            <DropdownMenu.Popover>
              <DropdownMenu.Content>
                <DropdownMenu.Item id="duplicate">Duplicate</DropdownMenu.Item>
                <DropdownMenu.Item id="archive">Archive</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Popover>
          </DropdownMenu>
        }
        renderView={(value) => value}
        renderEdit={({ value, onChange }) => (
          <Input
            aria-label="Name"
            value={value}
            onChange={onChange}
            fullWidth
          />
        )}
      />
    </div>
  ),
};

export const ActionButtons: Story = {
  render: () => (
    <div style={{ inlineSize: 320 }}>
      <InlineEdit
        aria-label="Name"
        label="Name"
        defaultValue="Security team"
        showActions
        renderView={(value) => value}
        renderEdit={({ value, onChange }) => (
          <Input
            aria-label="Name"
            value={value}
            onChange={onChange}
            fullWidth
          />
        )}
      />
    </div>
  ),
};

export const InteractiveView: Story = {
  render: () => (
    <div style={{ inlineSize: 360 }}>
      <InlineEdit
        aria-label="Team"
        label={
          <FlexBox as="span" alignItems="center" gap="xs">
            Team
            <Tooltip
              control={(props) => (
                <IconButton
                  {...props}
                  aria-label="Team information"
                  variant="fade-contrast"
                  isCompact
                  onClick={(event) => event.stopPropagation()}
                >
                  <IconCircleInfo16 />
                </IconButton>
              )}
            >
              Members of the security team
            </Tooltip>
            <Tooltip
              control={(props) => (
                <IconButton
                  {...props}
                  aria-label="Editing help"
                  variant="fade-contrast"
                  isCompact
                  onClick={(event) => event.stopPropagation()}
                >
                  <IconCircleQuestion16 />
                </IconButton>
              )}
            >
              Click the value to edit it
            </Tooltip>
          </FlexBox>
        }
        defaultValue="Security team"
        renderView={(value) => (
          <FlexBox gap="s" alignItems="center">
            <Link href="#team" target="_blank" rel="noreferrer">
              {value}
            </Link>
            <Tag allowsRemoving>On call</Tag>
          </FlexBox>
        )}
        renderEdit={({ value, onChange }) => (
          <Input
            aria-label="Team"
            value={value}
            onChange={onChange}
            fullWidth
          />
        )}
      />
    </div>
  ),
};

export const SelectBasic: Story = {
  render: () => (
    <div style={{ inlineSize: 240 }}>
      <InlineEdit
        aria-label="Attack type"
        label="Attack type"
        defaultValue="Bruteforce"
        renderView={(value) => value}
        renderEdit={({ value, commit }) => (
          <SelectNext
            aria-label="Attack type"
            items={selectItems}
            value={value}
            onChange={(next) => commit(next as string)}
            fullWidth
          >
            {(item) => (
              <SelectNext.Item id={item.name}>{item.name}</SelectNext.Item>
            )}
          </SelectNext>
        )}
      />
    </div>
  ),
};

export const SelectReset: Story = {
  render: () => (
    <div style={{ inlineSize: 240 }}>
      <InlineEdit
        aria-label="Attack type"
        label="Attack type"
        defaultValue="Bruteforce"
        renderView={(value) =>
          value === 'Not specified' ? (
            <InlineEdit.Placeholder>{value}</InlineEdit.Placeholder>
          ) : (
            value
          )
        }
        renderEdit={({ value, commit }) => (
          <SelectNext
            aria-label="Attack type"
            items={[{ name: 'Not specified' }, ...selectItems]}
            value={value}
            onChange={(next) => commit(next as string)}
            fullWidth
          >
            {(item) => (
              <SelectNext.Item id={item.name}>{item.name}</SelectNext.Item>
            )}
          </SelectNext>
        )}
      />
    </div>
  ),
};

export const SelectMultiline: Story = {
  render: () => (
    <div style={{ inlineSize: 280 }}>
      <InlineEdit
        aria-label="Attack types"
        label="Attack types"
        defaultValue={['Bruteforce']}
        renderView={(value) => value.join(', ')}
        renderEdit={({ value, onChange }) => (
          <SelectNext
            aria-label="Attack types"
            items={selectItems}
            value={value}
            onChange={(next) => onChange(next as string[])}
            selectionMode="multiple"
            selectedTagsOverflow="multiline"
            fullWidth
          >
            {(item) => (
              <SelectNext.Item id={item.name}>{item.name}</SelectNext.Item>
            )}
          </SelectNext>
        )}
      />
    </div>
  ),
};

export const Presets: Story = {
  render: function Render() {
    const roleOptions = [
      'Editor',
      'Reader',
      'Admin',
      'Owner',
      'Maintainer',
      'Developer',
      'Designer',
      'Analyst',
      'Reviewer',
      'Guest',
    ];

    const [name, setName] = useState('Editor');
    const [notes, setNotes] = useState('First line');
    const [role, setRole] = useState('editor');
    const [roles, setRoles] = useState(['Editor']);

    const [day, setDay] = useState<CalendarDate | null>(
      new CalendarDate(2026, 3, 7)
    );

    const [whenDay, setWhenDay] = useState<CalendarDate | null>(
      new CalendarDate(2026, 3, 7)
    );

    const [whenTime, setWhenTime] = useState<Time | null>(new Time(9, 30));

    return (
      <FlexBox direction="column" gap="l" style={{ inlineSize: 360 }}>
        <InlineEdit label="Name" onSave={(value) => Promise.resolve(value)}>
          <InlineEdit.Text aria-label="Name" value={name} onChange={setName} />
        </InlineEdit>
        <InlineEdit label="Notes">
          <InlineEdit.Textarea
            aria-label="Notes"
            value={notes}
            onChange={setNotes}
          />
        </InlineEdit>
        <InlineEdit label="Role">
          <InlineEdit.Select
            aria-label="Role"
            value={role}
            onChange={(value) => setRole(value as string)}
          >
            <SelectNext.Item id="editor">Editor</SelectNext.Item>
            <SelectNext.Item id="reader">Reader</SelectNext.Item>
          </InlineEdit.Select>
        </InlineEdit>
        <InlineEdit label="Roles">
          <InlineEdit.Select
            aria-label="Roles"
            selectionMode="multiple"
            isClearable
            value={roles}
            onChange={(value) => setRoles(value as string[])}
          >
            {roleOptions.map((option) => (
              <SelectNext.Item id={option} key={option}>
                {option}
              </SelectNext.Item>
            ))}
          </InlineEdit.Select>
        </InlineEdit>
        <InlineEdit label="Day">
          <InlineEdit.Date aria-label="Day" value={day} onChange={setDay} />
        </InlineEdit>
        <InlineEdit label="When">
          <InlineEdit.DateTime>
            <DatePicker
              aria-label="Date"
              label="Date"
              value={whenDay}
              onChange={setWhenDay}
            />
            <TimePicker
              aria-label="Time"
              label="Time"
              value={whenTime}
              onChange={setWhenTime}
            />
          </InlineEdit.DateTime>
        </InlineEdit>
      </FlexBox>
    );
  },
};

export const Disabled: Story = {
  render: () => (
    <div style={{ inlineSize: 320 }}>
      <InlineEdit
        aria-label="Name"
        label="Name"
        defaultValue="Security team"
        isDisabled
        renderView={(value) => value}
        renderEdit={({ value, onChange }) => (
          <Input
            aria-label="Name"
            value={value}
            onChange={onChange}
            fullWidth
          />
        )}
      />
    </div>
  ),
};

export const FixedWidth: Story = {
  render: () => (
    <FlexBox direction="column" gap="m">
      <div style={{ inlineSize: 240 }}>
        <InlineEdit
          aria-label="Default width"
          label="Default width"
          defaultValue="Security team"
          renderView={(value) => value}
          renderEdit={({ value, onChange }) => (
            <Input
              aria-label="Default width"
              value={value}
              onChange={onChange}
              fullWidth
            />
          )}
        />
      </div>
      <div style={{ inlineSize: 240 }}>
        <InlineEdit
          aria-label="Fixed width"
          label="Fixed width"
          defaultValue="Security team"
          editModeWidth={400}
          renderView={(value) => value}
          renderEdit={({ value, onChange }) => (
            <Input
              aria-label="Fixed width"
              value={value}
              onChange={onChange}
              fullWidth
            />
          )}
        />
      </div>
    </FlexBox>
  ),
};

export const ProgrammaticMode: Story = {
  render: function Render() {
    const [mode, setMode] = useState<'view' | 'edit'>('view');

    return (
      <FlexBox
        direction="column"
        alignItems="stretch"
        gap="m"
        style={{ inlineSize: 320 }}
      >
        <FlexBox gap="s">
          <Button onPress={() => setMode('edit')}>Edit</Button>
          <Button onPress={() => setMode('view')}>Close</Button>
        </FlexBox>
        <InlineEdit
          aria-label="Name"
          label="Name"
          mode={mode}
          onModeChange={setMode}
          defaultValue="Security team"
          renderView={(value) => value}
          renderEdit={({ value, onChange }) => (
            <Input
              aria-label="Name"
              value={value}
              onChange={onChange}
              fullWidth
            />
          )}
        />
      </FlexBox>
    );
  },
};
