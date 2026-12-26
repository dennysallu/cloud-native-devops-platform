import { Router } from 'express';

import {
  projectIdSchema,
  createProjectSchema,
  updateProjectSchema
} from '../schemas/projects.schema.js';

import {
  createProjectsService
} from '../services/projects.service.js';

export function createProjectsRouter({ pool }) {
  const router = Router();

  const projectsService = createProjectsService(pool);

  // GET /api/projects
  // Retrieve all projects.
  router.get('/', async (_req, res) => {
    const projects = await projectsService.listProjects();

    return res.status(200).json({
      data: projects
    });
  });

  // GET /api/projects/:id
  // Retrieve a specific project.
  router.get('/:id', async (req, res) => {
    const id = projectIdSchema.parse(req.params.id);

    const project = await projectsService.getProjectById(id);

    return res.status(200).json({
      data: project
    });
  });

  // POST /api/projects
  // Create a new project.
  router.post('/', async (req, res) => {
    const data = createProjectSchema.parse(req.body);

    const project = await projectsService.createProject(data);

    return res
      .location(`/api/projects/${project.id}`)
      .status(201)
      .json({
        data: project
      });
  });

  // PATCH /api/projects/:id
  // Partially update an existing project.
  router.patch('/:id', async (req, res) => {
    const id = projectIdSchema.parse(req.params.id);

    const data = updateProjectSchema.parse(req.body);

    const project = await projectsService.updateProject(
      id,
      data
    );

    return res.status(200).json({
      data: project
    });
  });

  // DELETE /api/projects/:id
  // Delete a project without associated tasks.
  router.delete('/:id', async (req, res) => {
    const id = projectIdSchema.parse(req.params.id);

    await projectsService.deleteProject(id);

    return res.status(204).end();
  });

  return router;
}
