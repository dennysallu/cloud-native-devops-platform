import { Router } from 'express';

import {
  taskIdSchema,
  createTaskSchema,
  updateTaskSchema,
  listTasksQuerySchema
} from '../schemas/tasks.schema.js';

import {
  createTasksService
} from '../services/tasks.service.js';

export function createTasksRouter({ pool }) {
  const router = Router();

  const tasksService = createTasksService(pool);

  // GET /api/tasks
  // Retrieve tasks with search, filtering,
  // sorting and pagination.
  router.get('/', async (req, res) => {
    const query = listTasksQuerySchema.parse(req.query);

    const result = await tasksService.listTasks(query);

    return res.status(200).json(result);
  });

  // GET /api/tasks/:id
  // Retrieve a specific task.
  router.get('/:id', async (req, res) => {
    const id = taskIdSchema.parse(req.params.id);

    const task = await tasksService.getTaskById(id);

    return res.status(200).json({
      data: task
    });
  });

  // POST /api/tasks
  // Create a new task.
  router.post('/', async (req, res) => {
    const data = createTaskSchema.parse(req.body);

    const task = await tasksService.createTask(data);

    return res
      .location(`/api/tasks/${task.id}`)
      .status(201)
      .json({
        data: task
      });
  });

  // PATCH /api/tasks/:id
  // Partially update an existing task.
  router.patch('/:id', async (req, res) => {
    const id = taskIdSchema.parse(req.params.id);

    const data = updateTaskSchema.parse(req.body);

    const task = await tasksService.updateTask(
      id,
      data
    );

    return res.status(200).json({
      data: task
    });
  });

  // DELETE /api/tasks/:id
  // Delete an existing task.
  router.delete('/:id', async (req, res) => {
    const id = taskIdSchema.parse(req.params.id);

    await tasksService.deleteTask(id);

    return res.status(204).end();
  });

  return router;
}
