import {
  AppError
} from '../middleware/error-handler.js';

// Shared task response fields.
//
// Format due dates explicitly as calendar dates to
// avoid JavaScript timezone conversions.
const TASK_COLUMNS = `
  t.id,
  t.project_id AS "projectId",
  p.name AS "projectName",
  t.title,
  t.description,
  t.priority,
  t.status,
  TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
  t.created_at AS "createdAt",
  t.updated_at AS "updatedAt"
`;

// Shared relationship between tasks and projects.
const TASK_FROM = `
  FROM public.tasks AS t
  INNER JOIN public.projects AS p
    ON p.id = t.project_id
`;

// Allowlisted SQL sorting expressions.
const SORT_COLUMNS = Object.freeze({
  createdAt: 't.created_at',

  updatedAt: 't.updated_at',

  dueDate: 't.due_date',

  title: 't.title',

  priority: `
    CASE t.priority
      WHEN 'Low' THEN 1
      WHEN 'Medium' THEN 2
      WHEN 'High' THEN 3
    END
  `
});

// Allowlisted fields for partial updates.
const UPDATE_COLUMNS = Object.freeze({
  projectId: 'project_id',

  title: 'title',

  description: 'description',

  priority: 'priority',

  status: 'status',

  dueDate: 'due_date'
});

function taskNotFound() {
  return new AppError(
    404,
    'TASK_NOT_FOUND',
    'Task not found'
  );
}

function projectNotFound() {
  return new AppError(
    404,
    'PROJECT_NOT_FOUND',
    'Project not found'
  );
}

// Translate known PostgreSQL constraint violations
// into application-level errors.
function translateTaskError(error) {
  if (
    error.code === '23503' &&
    error.constraint === 'tasks_project_fk'
  ) {
    return projectNotFound();
  }

  return error;
}

// Escape PostgreSQL LIKE wildcard characters so
// user-entered search text is treated literally.
function escapeLikePattern(value) {
  return value.replace(
    /[\\%_]/g,
    (character) => `\\${character}`
  );
}

// Build parameterized filtering conditions.
function buildTaskFilters(query) {
  const conditions = [];
  const values = [];

  function addFilter(column, value) {
    values.push(value);

    conditions.push(
      `${column} = $${values.length}`
    );
  }

  if (query.projectId !== undefined) {
    addFilter('t.project_id', query.projectId);
  }

  if (query.status !== undefined) {
    addFilter('t.status', query.status);
  }

  if (query.priority !== undefined) {
    addFilter('t.priority', query.priority);
  }

  if (query.dueDate !== undefined) {
    addFilter('t.due_date', query.dueDate);
  }

  if (query.search !== undefined) {
    const pattern =
      `%${escapeLikePattern(query.search)}%`;

    values.push(pattern);

    const placeholder = `$${values.length}`;

    conditions.push(`
      (
        t.title ILIKE ${placeholder}
        OR
        t.description ILIKE ${placeholder}
      )
    `);
  }

  const whereClause = conditions.length > 0
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  return {
    whereClause,
    values
  };
}

// Build a safe and deterministic sorting expression.
function buildTaskOrder(sortBy, sortOrder) {
  if (
    !Object.hasOwn(SORT_COLUMNS, sortBy) ||
    !['asc', 'desc'].includes(sortOrder)
  ) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Invalid task sorting options'
    );
  }

  const column = SORT_COLUMNS[sortBy];

  const direction = sortOrder === 'asc'
    ? 'ASC'
    : 'DESC';

  return `
    ORDER BY
      ${column} ${direction} NULLS LAST,
      t.id ${direction}
  `;
}

// Retrieve matching tasks with pagination metadata.
async function listTasks(pool, query) {
  const {
    page,
    limit,
    sortBy,
    sortOrder
  } = query;

  const {
    whereClause,
    values
  } = buildTaskFilters(query);

  const orderClause = buildTaskOrder(
    sortBy,
    sortOrder
  );

  const offset = (page - 1) * limit;

  // Count all matching records before pagination.
  const countResult = await pool.query(
    `
      SELECT COUNT(*) AS total
      ${TASK_FROM}
      ${whereClause}
    `,
    values
  );

  const total = Number(
    countResult.rows[0].total
  );

  // Add pagination values without changing
  // the original filter parameters.
  const dataValues = [
    ...values,
    limit,
    offset
  ];

  const limitPlaceholder =
    `$${values.length + 1}`;

  const offsetPlaceholder =
    `$${values.length + 2}`;

  const dataResult = await pool.query(
    `
      SELECT ${TASK_COLUMNS}
      ${TASK_FROM}
      ${whereClause}
      ${orderClause}
      LIMIT ${limitPlaceholder}
      OFFSET ${offsetPlaceholder}
    `,
    dataValues
  );

  return {
    data: dataResult.rows,

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

// Retrieve an individual task and its project name.
async function getTaskById(pool, id) {
  const result = await pool.query(
    `
      SELECT ${TASK_COLUMNS}
      ${TASK_FROM}
      WHERE t.id = $1
    `,
    [id]
  );

  if (result.rowCount === 0) {
    throw taskNotFound();
  }

  return result.rows[0];
}

// Create a new task and return its complete record.
async function createTask(pool, data) {
  try {
    const result = await pool.query(
      `
        WITH inserted_task AS (
          INSERT INTO public.tasks (
            project_id,
            title,
            description,
            priority,
            status,
            due_date
          )
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING *
        )
        SELECT ${TASK_COLUMNS}
        FROM inserted_task AS t
        INNER JOIN public.projects AS p
          ON p.id = t.project_id
      `,
      [
        data.projectId,
        data.title,
        data.description,
        data.priority,
        data.status,
        data.dueDate
      ]
    );

    return result.rows[0];
  } catch (error) {
    throw translateTaskError(error);
  }
}

// Partially update an existing task.
async function updateTask(pool, id, data) {
  const assignments = [];
  const values = [];

  for (const [field, column] of Object.entries(
    UPDATE_COLUMNS
  )) {
    if (data[field] !== undefined) {
      values.push(data[field]);

      assignments.push(
        `${column} = $${values.length}`
      );
    }
  }

  if (assignments.length === 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'At least one task field must be provided'
    );
  }

  values.push(id);

  const idPlaceholder = `$${values.length}`;

  try {
    const result = await pool.query(
      `
        WITH updated_task AS (
          UPDATE public.tasks
          SET ${assignments.join(', ')}
          WHERE id = ${idPlaceholder}
          RETURNING *
        )
        SELECT ${TASK_COLUMNS}
        FROM updated_task AS t
        INNER JOIN public.projects AS p
          ON p.id = t.project_id
      `,
      values
    );

    if (result.rowCount === 0) {
      throw taskNotFound();
    }

    return result.rows[0];
  } catch (error) {
    throw translateTaskError(error);
  }
}

// Delete an existing task.
async function deleteTask(pool, id) {
  const result = await pool.query(
    `
      DELETE FROM public.tasks
      WHERE id = $1
      RETURNING id
    `,
    [id]
  );

  if (result.rowCount === 0) {
    throw taskNotFound();
  }
}

// Expose task operations through a shared service.
export function createTasksService(pool) {
  return {
    listTasks: (query) =>
      listTasks(pool, query),

    getTaskById: (id) =>
      getTaskById(pool, id),

    createTask: (data) =>
      createTask(pool, data),

    updateTask: (id, data) =>
      updateTask(pool, id, data),

    deleteTask: (id) =>
      deleteTask(pool, id)
  };
}
