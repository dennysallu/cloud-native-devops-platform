import { AppError } from '../middleware/error-handler.js';

// Map database column names to the public API format.
const PROJECT_COLUMNS = `
  id,
  name,
  description,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

function projectNotFound() {
  return new AppError(
    404,
    'PROJECT_NOT_FOUND',
    'Project not found'
  );
}

// Translate known PostgreSQL constraint violations.
function translateProjectError(error, operation) {
  if (
    error.code === '23505' &&
    error.constraint === 'projects_name_key'
  ) {
    return new AppError(
      409,
      'PROJECT_NAME_CONFLICT',
      'A project with this name already exists'
    );
  }

  if (
    operation === 'delete' &&
    error.code === '23503' &&
    error.constraint === 'tasks_project_fk'
  ) {
    return new AppError(
      409,
      'PROJECT_HAS_TASKS',
      'Cannot delete a project containing tasks'
    );
  }

  return error;
}

export function createProjectsService(pool) {
  // Retrieve all projects in a deterministic order.
  async function listProjects() {
    const result = await pool.query(`
      SELECT ${PROJECT_COLUMNS}
      FROM public.projects
      ORDER BY id ASC
    `);

    return result.rows;
  }

  // Retrieve a project by its database ID.
  async function getProjectById(id) {
    const result = await pool.query(
      `
        SELECT ${PROJECT_COLUMNS}
        FROM public.projects
        WHERE id = $1
      `,
      [id]
    );

    if (result.rowCount === 0) {
      throw projectNotFound();
    }

    return result.rows[0];
  }

  // Create a new project.
  async function createProject(data) {
    try {
      const result = await pool.query(
        `
          INSERT INTO public.projects (
            name,
            description
          )
          VALUES ($1, $2)
          RETURNING ${PROJECT_COLUMNS}
        `,
        [data.name, data.description]
      );

      return result.rows[0];
    } catch (error) {
      throw translateProjectError(error, 'create');
    }
  }

  // Update only the fields supplied by the client.
  async function updateProject(id, data) {
    const assignments = [];
    const values = [];

    if (data.name !== undefined) {
      values.push(data.name);
      assignments.push(`name = $${values.length}`);
    }

    if (data.description !== undefined) {
      values.push(data.description);
      assignments.push(`description = $${values.length}`);
    }

    if (assignments.length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'At least one project field must be provided'
      );
    }

    values.push(id);

    try {
      const result = await pool.query(
        `
          UPDATE public.projects
          SET ${assignments.join(', ')}
          WHERE id = $${values.length}
          RETURNING ${PROJECT_COLUMNS}
        `,
        values
      );

      if (result.rowCount === 0) {
        throw projectNotFound();
      }

      return result.rows[0];
    } catch (error) {
      throw translateProjectError(error, 'update');
    }
  }

  // Delete a project only when no tasks reference it.
  async function deleteProject(id) {
    try {
      const result = await pool.query(
        `
          DELETE FROM public.projects
          WHERE id = $1
          RETURNING id
        `,
        [id]
      );

      if (result.rowCount === 0) {
        throw projectNotFound();
      }
    } catch (error) {
      throw translateProjectError(error, 'delete');
    }
  }

  return {
    listProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject
  };
}
