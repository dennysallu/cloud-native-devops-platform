// Validate a calendar date without interpreting it as a timestamp.
export function isValidDateOnly(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const [year, month, day] = value
    .split('-')
    .map(Number);

  if (
    year < 1 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1
  ) {
    return false;
  }

  const leapYear =
    year % 4 === 0 &&
    (year % 100 !== 0 || year % 400 === 0);

  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31
  ];

  return day <= daysInMonth[month - 1];
}

// Return today's calendar date in the user's local timezone.
export function getTodayDateString(now = new Date()) {
  if (
    !(now instanceof Date) ||
    Number.isNaN(now.getTime())
  ) {
    throw new TypeError('A valid Date object is required.');
  }

  const year = String(
    now.getFullYear()
  ).padStart(4, '0');

  const month = String(
    now.getMonth() + 1
  ).padStart(2, '0');

  const day = String(
    now.getDate()
  ).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

// Format a date-only value without shifting its calendar day.
export function formatDueDate(value, locale) {
  if (!isValidDateOnly(value)) {
    return '';
  }

  const date = new Date(
    `${value}T00:00:00.000Z`
  );

  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

// Only unfinished tasks can be overdue.
export function isTaskOverdue(
  task,
  today = getTodayDateString()
) {
  if (
    !task ||
    !['To Do', 'In Progress'].includes(task.status) ||
    !isValidDateOnly(task.dueDate) ||
    !isValidDateOnly(today)
  ) {
    return false;
  }

  return task.dueDate < today;
}

// Only unfinished tasks contribute to the due-today count.
export function isTaskDueToday(
  task,
  today = getTodayDateString()
) {
  if (
    !task ||
    !['To Do', 'In Progress'].includes(task.status) ||
    !isValidDateOnly(task.dueDate) ||
    !isValidDateOnly(today)
  ) {
    return false;
  }

  return task.dueDate === today;
}
