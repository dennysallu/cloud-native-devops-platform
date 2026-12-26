import {
  Folder,
  FolderOpen,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2
} from 'lucide-react';

export function ProjectNavigation({
  projects = [],
  selectedProjectId = null,
  loading = false,
  mutating = false,
  error = null,
  canMutate = false,
  onSelectProject,
  onCreateProject,
  onEditProject,
  onDeleteProject,
  onRefresh
}) {
  const busy = loading || mutating;
  const actionsDisabled = busy || !canMutate;

  return (
    <section
      className="project-navigation"
      aria-label="Project management"
      aria-busy={busy}
    >
      <div className="project-nav-heading">
        <span className="workspace-label">
          PROJECTS
        </span>

        <div className="project-nav-heading-actions">
          <button
            type="button"
            className="icon-button"
            aria-label="Refresh projects"
            title="Refresh projects"
            disabled={busy}
            onClick={onRefresh}
          >
            {loading
              ? <LoaderCircle
                  size={15}
                  className="project-loading-icon"
                />
              : <RefreshCw size={15} />
            }
          </button>

          <button
            type="button"
            className="icon-button project-add-button"
            aria-label="Create project"
            title="Create project"
            disabled={actionsDisabled}
            onClick={onCreateProject}
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      {loading && (
        <p
          className="project-nav-message"
          role="status"
        >
          Loading projects...
        </p>
      )}

      {error && (
        <div
          className="project-nav-error"
          role="alert"
        >
          <p>
            {error.message || 'Unable to load projects.'}
          </p>

          <button
            type="button"
            className="text-button"
            disabled={busy}
            onClick={onRefresh}
          >
            <RefreshCw size={13} />
            Retry
          </button>
        </div>
      )}

      {!loading && !error && projects.length === 0 && (
        <div className="project-nav-empty">
          <Folder size={21} />

          <p>No projects yet.</p>

          <button
            type="button"
            className="text-button"
            disabled={actionsDisabled}
            onClick={onCreateProject}
          >
            <Plus size={14} />
            Create your first project
          </button>
        </div>
      )}

      {projects.length > 0 && (
        <nav
          className="project-nav-list"
          aria-label="Projects"
        >
          {projects.map(project => {
            const selected =
              selectedProjectId === project.id;

            const ProjectIcon = selected
              ? FolderOpen
              : Folder;

            return (
              <div
                key={project.id}
                className={
                  `project-nav-row${selected ? ' active' : ''}`
                }
              >
                <button
                  type="button"
                  className="project-select-button"
                  aria-pressed={selected}
                  title={project.name}
                  onClick={() => onSelectProject(project.id)}
                >
                  <ProjectIcon size={17} />

                  <span className="project-nav-name">
                    {project.name}
                  </span>
                </button>

                <div className="project-row-actions">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Edit project ${project.name}`}
                    title={`Edit ${project.name}`}
                    disabled={actionsDisabled}
                    onClick={() => onEditProject(project)}
                  >
                    <Pencil size={13} />
                  </button>

                  <button
                    type="button"
                    className="icon-button delete-button"
                    aria-label={`Delete project ${project.name}`}
                    title={`Delete ${project.name}`}
                    disabled={actionsDisabled}
                    onClick={() => onDeleteProject(project)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </nav>
      )}
    </section>
  );
}
