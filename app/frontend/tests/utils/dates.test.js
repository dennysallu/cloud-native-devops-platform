import {
  describe,
  expect,
  it
} from 'vitest';

import {
  isValidDateOnly,
  getTodayDateString,
  formatDueDate,
  isTaskOverdue,
  isTaskDueToday
} from '../../src/utils/dates.js';

const TODAY = '2026-12-26';

describe('Date utilities - calendar validation', () => {
  it.each([
    '2026-12-26',
    '2027-01-15',
    '2028-02-29',
    '2000-02-29',
    '0001-01-01',
    '9999-12-31'
  ])('accepts a valid calendar date: %s', value => {
    expect(isValidDateOnly(value)).toBe(true);
  });

  it.each([
    '2027-02-29',
    '1900-02-29',
    '2027-04-31',
    '2027-13-01',
    '2027-00-01',
    '2027-01-00',
    '0000-01-01',
    '10000-01-01',
    '2027-1-5',
    '15/01/2027',
    '2027-01-15T00:00:00Z',
    '',
    null,
    undefined,
    20270115
  ])('rejects an invalid calendar date: %j', value => {
    expect(isValidDateOnly(value)).toBe(false);
  });
});

describe('Date utilities - local calendar date', () => {
  it('returns the local calendar date', () => {
    const date = new Date(2026, 11, 26, 12);

    expect(getTodayDateString(date)).toBe(TODAY);
  });

  it('pads single-digit months and days', () => {
    const date = new Date(2027, 0, 5, 12);

    expect(getTodayDateString(date)).toBe(
      '2027-01-05'
    );
  });

  it('preserves the local date near midnight', () => {
    const date = new Date(2026, 11, 26, 23, 59, 59);

    expect(getTodayDateString(date)).toBe(TODAY);
  });

  it('rejects an invalid Date object', () => {
    expect(() =>
      getTodayDateString(new Date('invalid'))
    ).toThrow(TypeError);
  });

  it('rejects a non-Date input', () => {
    expect(() =>
      getTodayDateString('2026-12-26')
    ).toThrow(TypeError);
  });

  it('returns a valid date when no argument is supplied', () => {
    expect(
      isValidDateOnly(getTodayDateString())
    ).toBe(true);
  });
});

describe('Date utilities - due date formatting', () => {
  it('formats a calendar date using the requested locale', () => {
    expect(
      formatDueDate('2027-01-15', 'en-US')
    ).toBe('Jan 15, 2027');
  });

  it('preserves a valid leap-day date', () => {
    expect(
      formatDueDate('2028-02-29', 'en-US')
    ).toBe('Feb 29, 2028');
  });

  it('preserves the first day of a calendar year', () => {
    expect(
      formatDueDate('2027-01-01', 'en-US')
    ).toBe('Jan 1, 2027');
  });

  it('preserves the last day of a calendar year', () => {
    expect(
      formatDueDate('2027-12-31', 'en-US')
    ).toBe('Dec 31, 2027');
  });

  it.each([
    null,
    undefined,
    '',
    '2027-02-30',
    'invalid'
  ])('returns an empty label for an invalid date: %j', value => {
    expect(
      formatDueDate(value, 'en-US')
    ).toBe('');
  });
});

describe('Date utilities - overdue classification', () => {
  it.each([
    ['To Do', '2026-12-25', true],
    ['In Progress', '2026-12-25', true],
    ['Completed', '2026-12-25', false],
    ['To Do', TODAY, false],
    ['In Progress', TODAY, false],
    ['Completed', TODAY, false],
    ['To Do', '2026-12-27', false],
    ['In Progress', '2026-12-27', false],
    ['To Do', null, false],
    ['To Do', '', false],
    ['To Do', '2026-02-30', false],
    ['Archived', '2026-12-25', false]
  ])(
    'classifies status %s with due date %s as overdue=%s',
    (status, dueDate, expected) => {
      expect(
        isTaskOverdue({ status, dueDate }, TODAY)
      ).toBe(expected);
    }
  );

  it('handles a missing task record', () => {
    expect(
      isTaskOverdue(null, TODAY)
    ).toBe(false);
  });

  it('rejects an invalid reference date', () => {
    expect(
      isTaskOverdue({
        status: 'To Do',
        dueDate: '2026-12-25'
      }, 'invalid')
    ).toBe(false);
  });

  it('uses the current local date by default', () => {
    expect(
      isTaskOverdue({
        status: 'To Do',
        dueDate: '0001-01-01'
      })
    ).toBe(true);
  });
});

describe('Date utilities - due-today classification', () => {
  it.each([
    ['To Do', TODAY, true],
    ['In Progress', TODAY, true],
    ['Completed', TODAY, false],
    ['To Do', '2026-12-25', false],
    ['In Progress', '2026-12-25', false],
    ['To Do', '2026-12-27', false],
    ['In Progress', '2026-12-27', false],
    ['To Do', null, false],
    ['To Do', '', false],
    ['To Do', '2026-02-30', false],
    ['Archived', TODAY, false]
  ])(
    'classifies status %s with due date %s as due-today=%s',
    (status, dueDate, expected) => {
      expect(
        isTaskDueToday({ status, dueDate }, TODAY)
      ).toBe(expected);
    }
  );

  it('handles a missing task record', () => {
    expect(
      isTaskDueToday(null, TODAY)
    ).toBe(false);
  });

  it('rejects an invalid reference date', () => {
    expect(
      isTaskDueToday({
        status: 'To Do',
        dueDate: TODAY
      }, 'invalid')
    ).toBe(false);
  });

  it('uses the current local date by default', () => {
    expect(
      isTaskDueToday({
        status: 'In Progress',
        dueDate: getTodayDateString()
      })
    ).toBe(true);
  });
});
