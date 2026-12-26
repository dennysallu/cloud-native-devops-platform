import { z } from 'zod';

// PostgreSQL INTEGER maximum value.
const MAX_PROJECT_ID = 2147483647;

// Shared project field validation.
const projectNameSchema = z
  .string()
  .trim()
  .min(1, 'Project name is required')
  .max(120, 'Project name must not exceed 120 characters')
  .refine(
    (value) => !value.includes('\u0000'),
    'Project name contains an invalid character'
  );

const projectDescriptionSchema = z
  .string()
  .trim()
  .max(500, 'Description must not exceed 500 characters')
  .refine(
    (value) => !value.includes('\u0000'),
    'Description contains an invalid character'
  );

// Validate project IDs received through URL parameters.
export const projectIdSchema = z
  .string()
  .regex(/^[1-9]\d*$/, 'Project ID must be a positive integer')
  .transform(Number)
  .pipe(
    z.number()
      .int()
      .positive()
      .max(MAX_PROJECT_ID)
  );

// Validate requests for creating projects.
export const createProjectSchema = z.strictObject({
  name: projectNameSchema,

  description: projectDescriptionSchema.default('')
});

// Validate requests for partially updating projects.
export const updateProjectSchema = z.strictObject({
  name: projectNameSchema.optional(),

  description: projectDescriptionSchema.optional()
}).refine(
  (data) =>
    data.name !== undefined ||
    data.description !== undefined,
  {
    message: 'At least one project field must be provided'
  }
);
