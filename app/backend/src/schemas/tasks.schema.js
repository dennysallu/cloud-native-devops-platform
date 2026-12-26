import { z } from 'zod';

// PostgreSQL INTEGER maximum value.
const MAX_INTEGER_ID = 2147483647;

// Shared numeric ID validation for JSON request bodies.
const integerIdSchema = z
  .number()
  .int()
  .positive()
  .max(MAX_INTEGER_ID);

// Validate positive integers received as URL strings.
function positiveIntegerStringSchema(maximum) {
  return z
    .string()
    .regex(/^[1-9]\d*$/, 'Expected a positive integer')
    .transform(Number)
    .pipe(
      z.number()
        .int()
        .positive()
        .max(maximum)
    );
}

// Validate task IDs received through URL parameters.
export const taskIdSchema =
  positiveIntegerStringSchema(MAX_INTEGER_ID);

// Shared task field validation.
const taskTitleSchema = z
  .string()
  .trim()
  .min(1, 'Task title is required')
  .max(120, 'Task title must not exceed 120 characters')
  .refine(
    (value) => !value.includes('\u0000'),
    'Task title contains an invalid character'
  );

const taskDescriptionSchema = z
  .string()
  .trim()
  .max(500, 'Description must not exceed 500 characters')
  .refine(
    (value) => !value.includes('\u0000'),
    'Description contains an invalid character'
  );

const taskPrioritySchema = z.enum([
  'Low',
  'Medium',
  'High'
]);

const taskStatusSchema = z.enum([
  'To Do',
  'In Progress',
  'Completed'
]);

// Validate calendar dates without timezone conversion.
const calendarDateSchema = z
  .iso.date()
  .refine(
    (value) => value.slice(0, 4) !== '0000',
    'Year must be between 0001 and 9999'
  );

// A null value represents a task without a due date.
const taskDueDateSchema = calendarDateSchema.nullable();

// Validate requests for creating tasks.
export const createTaskSchema = z.strictObject({
  projectId: integerIdSchema,

  title: taskTitleSchema,

  description: taskDescriptionSchema.default(''),

  priority: taskPrioritySchema.default('Medium'),

  status: taskStatusSchema.default('To Do'),

  dueDate: taskDueDateSchema.default(null)
});

// Validate requests for partially updating tasks.
export const updateTaskSchema = z.strictObject({
  projectId: integerIdSchema.optional(),

  title: taskTitleSchema.optional(),

  description: taskDescriptionSchema.optional(),

  priority: taskPrioritySchema.optional(),

  status: taskStatusSchema.optional(),

  dueDate: taskDueDateSchema.optional()
}).refine(
  (data) => Object.values(data).some(
    (value) => value !== undefined
  ),
  {
    message: 'At least one task field must be provided'
  }
);

// Validate case-insensitive search input.
const taskSearchSchema = z
  .string()
  .trim()
  .min(1, 'Search must not be empty')
  .max(120, 'Search must not exceed 120 characters')
  .refine(
    (value) => !value.includes('\u0000'),
    'Search contains an invalid character'
  );

// Allowlisted sorting fields.
const taskSortBySchema = z.enum([
  'createdAt',
  'updatedAt',
  'dueDate',
  'title',
  'priority'
]);

const taskSortOrderSchema = z.enum([
  'asc',
  'desc'
]);

// Validate task listing, filtering and pagination.
export const listTasksQuerySchema = z.strictObject({
  projectId: positiveIntegerStringSchema(
    MAX_INTEGER_ID
  ).optional(),

  status: taskStatusSchema.optional(),

  priority: taskPrioritySchema.optional(),

  search: taskSearchSchema.optional(),

  dueDate: calendarDateSchema.optional(),

  sortBy: taskSortBySchema.default('createdAt'),

  sortOrder: taskSortOrderSchema.default('desc'),

  page: positiveIntegerStringSchema(10000)
    .default(1),

  limit: positiveIntegerStringSchema(100)
    .default(20)
});
