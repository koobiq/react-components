import { useState, type ReactNode } from 'react';

import { CalendarDate, CalendarDateTime, Time } from '@internationalized/date';
import { InternationalizedDateAdapter } from '@koobiq/internationalized-date-adapter';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DatePicker } from '../../DatePicker';
import { Provider } from '../../Provider';
import { SelectNext } from '../../SelectNext';
import { TimePicker } from '../../TimePicker';
import { InlineEdit } from '../index';

const renderWithProvider = (ui: ReactNode, locale = 'en-US') =>
  render(<Provider locale={locale}>{ui}</Provider>);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('InlineEdit presets', () => {
  describe('Text', () => {
    it('shows the locale empty label and formatted view', async () => {
      const Controlled = () => {
        const [value, setValue] = useState('Spain');

        return (
          <InlineEdit label="Name" data-testid="root">
            <InlineEdit.Text
              aria-label="Name"
              value={value}
              onChange={setValue}
            />
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      expect(screen.getByText('Spain')).toBeInTheDocument();

      renderWithProvider(
        <InlineEdit label="Empty">
          <InlineEdit.Text
            aria-label="Empty"
            value=""
            onChange={() => undefined}
          />
        </InlineEdit>,
        'en-US'
      );

      expect(screen.getByText('Not filled')).toBeInTheDocument();

      renderWithProvider(
        <InlineEdit label="Empty ru">
          <InlineEdit.Text
            aria-label="Empty ru"
            value=""
            onChange={() => undefined}
          />
        </InlineEdit>,
        'ru-RU'
      );

      expect(screen.getByText('Не заполнено')).toBeInTheDocument();
    });

    it('keeps the view on the opened value until save', async () => {
      const Controlled = () => {
        const [value, setValue] = useState('Spain');

        return (
          <InlineEdit label="Name" data-testid="root">
            <InlineEdit.Text
              aria-label="Name"
              value={value}
              onChange={setValue}
            />
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const input = await screen.findByRole('textbox', { name: 'Name' });

      fireEvent.change(input, { target: { value: 'Portugal' } });

      expect(screen.getByText('Spain')).toBeInTheDocument();
      expect(screen.queryByText('Portugal')).not.toBeInTheDocument();

      await userEvent.type(input, '{Enter}');

      await waitFor(() => {
        expect(screen.getByText('Portugal')).toBeInTheDocument();
      });
    });

    it('uses renderView from InlineEdit instead of the preset view', () => {
      renderWithProvider(
        <InlineEdit
          label="Custom"
          renderView={(value) => <span>Custom {String(value)}</span>}
        >
          <InlineEdit.Text
            aria-label="Name"
            value="Hidden"
            onChange={() => undefined}
          />
        </InlineEdit>
      );

      expect(screen.getByText('Custom Hidden')).toBeInTheDocument();
      expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
    });
  });

  describe('Textarea', () => {
    it('defaults showActions and keeps line breaks in View Mode', async () => {
      const Controlled = () => {
        const [value, setValue] = useState('Line one\nLine two');

        return (
          <InlineEdit label="Notes" data-testid="root">
            <InlineEdit.Textarea
              aria-label="Notes"
              value={value}
              onChange={setValue}
            />
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      expect(screen.getByText(/Line one/)).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));

      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();

      const textarea = screen.getByRole('textbox', { name: 'Notes' });

      await userEvent.type(textarea, '{Enter}Extra');

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'edit');
    });
  });

  describe('Select', () => {
    it('shows the option label and commits on single selection', async () => {
      const Controlled = () => {
        const [value, setValue] = useState('alpha');

        return (
          <InlineEdit label="Role" data-testid="root">
            <InlineEdit.Select
              aria-label="Role"
              value={value}
              onChange={(next) => setValue(next as string)}
            >
              <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
              <SelectNext.Item id="beta">Beta</SelectNext.Item>
            </InlineEdit.Select>
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      expect(screen.getByText('Alpha')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));

      const option = await screen.findByRole('option', { name: 'Beta' });

      await userEvent.click(option);

      await waitFor(() => {
        expect(screen.getByText('Beta')).toBeInTheDocument();
      });

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'view');
    });

    it('shows badges for multiple selection without closing', async () => {
      const Controlled = () => {
        const [value, setValue] = useState(['alpha']);

        return (
          <InlineEdit label="Roles" data-testid="root">
            <InlineEdit.Select
              aria-label="Roles"
              selectionMode="multiple"
              value={value}
              onChange={(next) => setValue(next as string[])}
            >
              <SelectNext.Item id="alpha">Alpha</SelectNext.Item>
              <SelectNext.Item id="beta">Beta</SelectNext.Item>
            </InlineEdit.Select>
          </InlineEdit>
        );
      };

      renderWithProvider(<Controlled />);

      expect(screen.getByText('Alpha')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Edit' }));

      const beta = await screen.findByRole('option', { name: 'Beta' });

      await userEvent.click(beta);

      expect(screen.getByTestId('root')).toHaveAttribute('data-mode', 'edit');
      expect(screen.getAllByText('Alpha').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Beta').length).toBeGreaterThan(0);
    });
  });

  describe('Date', () => {
    it('formats with absoluteLongDate', () => {
      const value = new CalendarDate(2015, 3, 7);

      renderWithProvider(
        <InlineEdit label="Day">
          <InlineEdit.Date
            aria-label="Day"
            label="Day"
            value={value}
            onChange={() => undefined}
          />
        </InlineEdit>
      );

      expect(screen.getByText(/March\s+7,\s+2015/)).toBeInTheDocument();
    });

    it('omits the year for the current year', () => {
      const value = new CalendarDate(2026, 6, 15);

      vi.spyOn(InternationalizedDateAdapter.prototype, 'today').mockReturnValue(
        new CalendarDateTime(2026, 6, 15, 0, 0)
      );

      renderWithProvider(
        <InlineEdit label="Day">
          <InlineEdit.Date
            aria-label="Day"
            label="Day"
            value={value}
            onChange={() => undefined}
          />
        </InlineEdit>
      );

      expect(screen.getByText(/June\s+15/)).toBeInTheDocument();
      expect(screen.queryByText(/2026/)).not.toBeInTheDocument();
    });
  });

  describe('Date-time', () => {
    it('formats combined date-time and keeps Displayed Value while a part is empty', async () => {
      const when = new CalendarDateTime(2015, 3, 7, 9, 5, 3);

      const Filled = () => {
        const [day, setDay] = useState<CalendarDate | null>(
          new CalendarDate(when.year, when.month, when.day)
        );

        const [time, setTime] = useState<Time | null>(
          new Time(when.hour, when.minute, when.second, when.millisecond)
        );

        return (
          <InlineEdit label="When" data-testid="root-filled">
            <InlineEdit.DateTime>
              <DatePicker
                aria-label="Date"
                label="Date"
                value={day}
                onChange={setDay}
              />
              <TimePicker
                aria-label="Time"
                label="Time"
                value={time}
                onChange={setTime}
              />
            </InlineEdit.DateTime>
          </InlineEdit>
        );
      };

      renderWithProvider(<Filled />);

      expect(
        screen.getByText(/March\s+7,\s+2015,\s+09:05/)
      ).toBeInTheDocument();

      const MissingTime = () => {
        const [day, setDay] = useState<CalendarDate | null>(
          new CalendarDate(when.year, when.month, when.day)
        );

        const [time, setTime] = useState<Time | null>(null);

        return (
          <InlineEdit label="When" data-testid="root-missing">
            <InlineEdit.DateTime>
              <DatePicker
                aria-label="Date"
                label="Date"
                value={day}
                onChange={setDay}
              />
              <TimePicker
                aria-label="Time"
                label="Time"
                value={time}
                onChange={setTime}
              />
            </InlineEdit.DateTime>
          </InlineEdit>
        );
      };

      const view = renderWithProvider(<MissingTime />);

      expect(screen.getByText('Not filled')).toBeInTheDocument();

      await userEvent.click(
        within(view.getByTestId('root-missing')).getByRole('button', {
          name: 'Edit',
        })
      );

      await act(async () => {
        fireEvent.pointerDown(document.body, { button: 0 });
        fireEvent.click(document.body);
      });

      expect(view.getByTestId('root-missing')).toHaveAttribute(
        'data-mode',
        'edit'
      );
    });
  });
});
