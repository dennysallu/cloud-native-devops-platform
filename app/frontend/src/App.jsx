import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check, CheckCheck, Circle, ClipboardList, Clock3, ListTodo,
  Plus, Sparkles, CalendarDays, Menu
} from 'lucide-react';

import { useProjects } from './hooks/useProjects.js';
import { useTasks } from './hooks/useTasks.js';
import {
  useTaskStatistics
} from './hooks/useTaskStatistics.js';
import {
  useDebouncedValue
} from './hooks/useDebouncedValue.js';
import {
  buildTaskFilters,
  normalizeTaskSearch,
  TASK_PAGE_SIZE
} from './utils/taskFilters.js';

import {
  clampTaskPage
} from './utils/pagination.js';

import {
  TaskPagination
} from './components/TaskPagination.jsx';
import { TaskForm } from './components/TaskForm.jsx';
import { TaskList } from './components/TaskList.jsx';
import {
  TaskFilterControls
} from './components/TaskFilterControls.jsx';
import { TaskDeleteDialog } from './components/TaskDeleteDialog.jsx';
import { getTodayDateString } from './utils/dates.js';
import {
  DashboardStatistics
} from './components/DashboardStatistics.jsx';
import { ProjectNavigation } from './components/ProjectNavigation.jsx';
import { ProjectForm } from './components/ProjectForm.jsx';
import { ProjectDeleteDialog } from './components/ProjectDeleteDialog.jsx';

function App() {
  const {
    projects,
    initialized: projectsInitialized,
    loading: projectsLoading,
    mutating: projectsMutating,
    error: projectsError,
    refreshProjects,
    addProject,
    editProject,
    removeProject,
    clearError: clearProjectError
  } = useProjects();

  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [projectDialog, setProjectDialog] = useState(null);

  const [filter, setFilter] = useState('All tasks');
  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState('All priorities');
  const [sort, setSort] = useState('newest');
  const [pageSelection, setPageSelection] = useState({
    filterKey: null,
    page: 1
  });
  const [taskDialog, setTaskDialog] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [statusError, setStatusError] = useState(null);

  const addTaskButtonRef = useRef(null);

  const today = getTodayDateString();

  // Workspace statistics remain independent of
  // task-list filters and project selection.
  const workspaceStats = useTaskStatistics({
    projectId: null,
    today
  });

  // Retrieve project statistics only when a
  // specific project is selected.
  const projectStats = useTaskStatistics({
    projectId: selectedProjectId,
    today,
    enabled: selectedProjectId !== null
  });

  // Reuse workspace statistics when no project
  // is selected to avoid duplicate API requests.
  const dashboardStats =
    selectedProjectId === null
      ? workspaceStats
      : projectStats;

  const normalizedSearch = normalizeTaskSearch(query);

  const debouncedSearch = useDebouncedValue(
    normalizedSearch
  );

  const searchPending =
    normalizedSearch !== debouncedSearch;

  // Identify the active filter combination independently
  // of the selected page.
  const filterKey = JSON.stringify([
    selectedProjectId,
    filter,
    debouncedSearch,
    priority,
    sort,
    filter === 'Due today' ? today : null
  ]);

  // A changed filter combination starts at page one
  // immediately, before the next API request.
  const page =
    pageSelection.filterKey === filterKey
      ? pageSelection.page
      : 1;

  // Synchronize the stored selection so returning to
  // an earlier filter does not restore an obsolete page.
  useEffect(() => {
    setPageSelection(current =>
      current.filterKey === filterKey
        ? current
        : {
            filterKey,
            page: 1
          }
    );
  }, [filterKey]);

  const taskFilters = useMemo(() =>
    buildTaskFilters({
      projectId: selectedProjectId,
      view: filter,
      search: debouncedSearch,
      priority,
      sort,
      today,
      page,
      limit: TASK_PAGE_SIZE
    }),
    [
      selectedProjectId,
      filter,
      debouncedSearch,
      priority,
      sort,
      today,
      page
    ]
  );

  const {
    tasks,
    pagination,
    initialized: tasksInitialized,
    dataCurrent: tasksDataCurrent,
    loading: tasksLoading,
    mutating: tasksMutating,
    error: tasksError,
    mutationError: taskMutationError,
    refreshTasks,
    addTask,
    editTask,
    removeTask,
    clearMutationError: clearTaskMutationError
  } = useTasks(taskFilters);

  // Only use pagination metadata belonging to
  // the currently selected query.
  const correctedPage = tasksDataCurrent
    ? clampTaskPage(page, pagination.totalPages)
    : page;

  const pageCorrectionPending =
    tasksDataCurrent &&
    correctedPage !== page;

  // Recover when the current page no longer exists,
  // including after task deletion or status changes.
  useEffect(() => {
    if (
      !pageCorrectionPending ||
      searchPending ||
      tasksMutating
    ) {
      return;
    }

    setPageSelection(current =>
      current.filterKey === filterKey &&
      current.page === page
        ? {
            filterKey,
            page: correctedPage
          }
        : current
    );
  }, [
    pageCorrectionPending,
    searchPending,
    tasksMutating,
    filterKey,
    page,
    correctedPage
  ]);

  // Prevent outdated records from being displayed
  // while a new query or corrected page is loading.
  const taskViewLoading =
    searchPending ||
    tasksLoading ||
    pageCorrectionPending ||
    (!tasksDataCurrent && !tasksError);

  const showForm = taskDialog !== null;

  // Reset selection when the selected project no longer exists.
  useEffect(() => {
    if (
      projectsInitialized &&
      selectedProjectId !== null &&
      !projects.some(project => project.id === selectedProjectId)
    ) {
      setSelectedProjectId(null);
    }
  }, [projects, projectsInitialized, selectedProjectId]);

  const canManageProjects =
    projectsInitialized &&
    !projectsLoading &&
    !projectsMutating &&
    !tasksMutating &&
    !showForm &&
    projectDialog === null;

  const selectProject = id => {
    if (
      showForm ||
      projectDialog !== null ||
      tasksMutating ||
      projectsMutating
    ) return;

    setSelectedProjectId(id);
    setFilter('All tasks');
    setStatusError(null);
    setMobileNav(false);
  };

  const openProjectDialog = (mode, project = null) => {
    if (!canManageProjects) return;

    clearProjectError();
    setProjectDialog({ mode, project });
    setMobileNav(false);
  };

  const closeProjectDialog = () => {
    setProjectDialog(null);
    clearProjectError();
  };

  const saveProject = async data => {
    if (projectDialog?.mode === 'edit') {
      const result = await editProject(
        projectDialog.project.id,
        data
      );

      if (result !== undefined) {
        await refreshTasks();
      }

      return result;
    }

    if (projectDialog?.mode === 'create') {
      return addProject(data);
    }

    return undefined;
  };

  const confirmProjectDeletion = async id => {
    if (
      projectDialog?.mode !== 'delete' ||
      projectDialog.project.id !== id
    ) {
      return undefined;
    }

    const result = await removeProject(id);

    if (result !== undefined) {
      setSelectedProjectId(current =>
        current === id ? null : current
      );
    }

    return result;
  };

  // Refresh all active statistics scopes after a task write.
  const refreshAllStatistics = async () => {
    await Promise.all([
      workspaceStats.refreshStatistics(),
      projectStats.refreshStatistics()
    ]);
  };

  // Reconcile statistics even if the write response is lost.
  const withStatisticsRefresh = async operation => {
    try {
      return await operation();
    } finally {
      await refreshAllStatistics();
    }
  };

  // The backend now returns the filtered task records.
  const visibleTasks = tasks;

  const canManageTasks =
    tasksInitialized &&
    tasksDataCurrent &&
    !taskViewLoading &&
    !tasksMutating &&
    !tasksError &&
    projectsInitialized &&
    !projectsLoading &&
    !projectsMutating &&
    !projectsError &&
    taskDialog === null &&
    projectDialog === null;

  // Navigate using the current server pagination metadata.
  const changeTaskPage = nextPage => {
    if (!canManageTasks) return;

    const validPage = clampTaskPage(
      nextPage,
      pagination.totalPages
    );

    if (validPage !== page) {
      setStatusError(null);
      setPageSelection({
        filterKey,
        page: validPage
      });
    }
  };

  const openTaskDialog = (mode, task = null) => {
    if (!canManageTasks) return;

    if (mode === 'create' && projects.length === 0) {
      return;
    }

    clearTaskMutationError();
    setStatusError(null);
    setTaskDialog({ mode, task });
    setMobileNav(false);
  };

  const openNewTask = () => {
    openTaskDialog('create');
  };

  const openEditTask = task => {
    openTaskDialog('edit', task);
  };

  const openDeleteTask = task => {
    openTaskDialog('delete', task);
  };

  const closeTaskDialog = () => {
    setTaskDialog(null);
    clearTaskMutationError();
  };

  const saveTask = async data => {
    if (taskDialog?.mode === 'create') {
      return withStatisticsRefresh(
        () => addTask(data)
      );
    }

    if (taskDialog?.mode === 'edit') {
      return withStatisticsRefresh(
        () => editTask(taskDialog.task.id, data)
      );
    }

    return undefined;
  };

  const changeTaskStatus = async (id, status) => {
    if (!canManageTasks) return;

    setStatusError(null);
    clearTaskMutationError();

    try {
      const result = await withStatisticsRefresh(
        () => editTask(id, { status })
      );

      if (result === undefined) {
        setStatusError(
          'Status update was not confirmed. Refresh and try again.'
        );
      }
    } catch (error) {
      setStatusError(
        error?.message || 'Unable to update task status.'
      );
    }
  };

  const confirmTaskDeletion = async id => {
    if (
      taskDialog?.mode !== 'delete' ||
      taskDialog.task.id !== id
    ) {
      return undefined;
    }

    return withStatisticsRefresh(
      () => removeTask(id)
    );
  };

  // Provide a fallback focus target when a deleted task
  // is no longer present in the document.
  useEffect(() => {
    if (
      taskDialog === null &&
      !tasksLoading &&
      !tasksMutating &&
      document.activeElement === document.body
    ) {
      addTaskButtonRef.current?.focus();
    }
  }, [taskDialog, tasksLoading, tasksMutating]);

  const selectedProject = projects.find(
    project => project.id === selectedProjectId
  );

  const viewName = selectedProject?.name ?? filter;

  const workspaceCounts = workspaceStats.statistics;

  const navItems = [
    {
      label: 'All tasks',
      icon: ListTodo,
      count: workspaceCounts?.total
    },
    {
      label: 'To Do',
      icon: Circle,
      count: workspaceCounts?.toDo
    },
    {
      label: 'In Progress',
      icon: Clock3,
      count: workspaceCounts?.inProgress
    },
    {
      label: 'Completed',
      icon: CheckCheck,
      count: workspaceCounts?.completed
    },
    {
      label: 'Due today',
      icon: CalendarDays
    }
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand"><div className="brand-mark"><Check size={21} strokeWidth={3} /></div><span>taskflow</span></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Task filters">
          {navItems.map(({ label, icon: Icon, count }) => (
            <button key={label} className={`nav-item ${selectedProjectId === null && filter === label ? 'active' : ''}`} onClick={() => {
                if (
                  projectDialog !== null ||
                  showForm ||
                  tasksMutating ||
                  projectsMutating
                ) return;

                setFilter(label);
                setSelectedProjectId(null);
                setMobileNav(false);
              }}>
              <Icon size={18} />
              <span>{label}</span>
              {label !== 'Due today' && (
                <span className="nav-count" aria-hidden="true">
                  {count ?? '—'}
                </span>
              )}
            </button>
          ))}
        </nav>
        <ProjectNavigation
            projects={projects}
            selectedProjectId={selectedProjectId}
            loading={projectsLoading}
            mutating={projectsMutating}
            error={projectDialog === null ? projectsError : null}
            canMutate={canManageProjects}
            onSelectProject={selectProject}
            onCreateProject={() => openProjectDialog('create')}
            onEditProject={project => openProjectDialog('edit', project)}
            onDeleteProject={project => openProjectDialog('delete', project)}
            onRefresh={() => {
              if (projectDialog === null && !showForm) {
                return refreshProjects();
              }
            }}
          />

          <div className="sidebar-bottom">
          <div className="tip-card"><div className="tip-icon"><Sparkles size={17} /></div><strong>Small steps add up.</strong><p>Focus on one task at a time. You’re making progress.</p></div>
          <div className="profile"><div className="avatar">Y</div><div><strong>My workspace</strong><span>Personal plan</span></div></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(!mobileNav)}><Menu size={20} /></button>
          <div className="breadcrumb">Workspace <span>/</span> <strong>{viewName}</strong></div>
          <div className="topbar-right"><span className="today-label"><Clock3 size={15} /> {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span><div className="avatar small-avatar">Y</div></div>
        </header>

        <section className="content">
          <div className="page-heading">
            <div><div className="eyebrow">YOUR PERSONAL SPACE</div><h1>{selectedProject ? selectedProject.name : filter === 'All tasks' ? 'Good things start here.' : filter}</h1><p className="subtitle">Keep your day clear and your priorities in focus.</p></div>
            <button
              ref={addTaskButtonRef}
              className="primary-button"
              disabled={!canManageTasks || projects.length === 0}
              onClick={openNewTask}
            ><Plus size={18} /> Add a task</button>
          </div>

          <DashboardStatistics
            statistics={dashboardStats.statistics}
            loading={dashboardStats.loading}
            error={dashboardStats.error}
            projectName={selectedProject?.name ?? null}
            onRefresh={dashboardStats.refreshStatistics}
          />

          <section className="task-panel">
            <div className="panel-heading task-panel-heading">
              <div>
                <h2>Tasks</h2>
                <p>You’ve got this. Make today count.</p>
              </div>

              <TaskFilterControls
                query={query}
                priority={priority}
                sort={sort}
                view={viewName}
                disabled={
                  tasksMutating ||
                  projectsMutating ||
                  taskDialog !== null ||
                  projectDialog !== null
                }
                onSearchChange={setQuery}
                onPriorityChange={setPriority}
                onSortChange={setSort}
              />
            </div>

            {taskViewLoading && (
              <div className="empty-state" role="status">
                <h3>
                  {searchPending
                    ? 'Searching tasks...'
                    : 'Loading tasks...'}
                </h3>
                <p>Retrieving tasks from the server.</p>
              </div>
            )}

            {tasksError && !taskViewLoading && (
              <div className="empty-state" role="alert">
                <h3>Unable to load tasks</h3>
                <p>{tasksError.message}</p>
                <button
                  type="button"
                  className="text-button"
                  disabled={tasksLoading || tasksMutating || showForm || projectDialog !== null}
                  onClick={() => void refreshTasks()}
                >
                  Retry tasks
                </button>
              </div>
            )}

            {statusError && (
              <div className="form-error" role="alert">
                {statusError}
              </div>
            )}

            {projectsInitialized &&
              !projectsLoading &&
              projects.length === 0 && (
                <div className="empty-state">
                  <h3>Create a project first</h3>
                  <p>Every task must belong to a project.</p>
                </div>
              )}

            {!taskViewLoading &&
              tasksDataCurrent &&
              !tasksError &&
              tasksInitialized &&
              visibleTasks.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon">
                    <ClipboardList size={25} />
                  </div>
                  <h3>
                    {query ? 'No matching tasks' : 'Nothing here yet'}
                  </h3>
                  <p>
                    {query
                      ? 'Try another search term.'
                      : 'Add a task and it will show up here.'}
                  </p>
                  {!query && projects.length > 0 && (
                    <button
                      className="text-button"
                      disabled={!canManageTasks}
                      onClick={openNewTask}
                    >
                      <Plus size={16} />
                      Create your first task
                    </button>
                  )}
                </div>
              )}

            {!tasksError &&
              !taskViewLoading &&
              tasksDataCurrent &&
              visibleTasks.length > 0 && (
              <TaskList
                tasks={visibleTasks}
                today={today}
                loading={tasksLoading}
                mutating={tasksMutating}
                disabled={!canManageTasks}
                onEditTask={openEditTask}
                onDeleteTask={openDeleteTask}
                onStatusChange={changeTaskStatus}
              />
            )}
            {tasksInitialized && !tasksError && (
              <TaskPagination
                pagination={pagination}
                itemCount={visibleTasks.length}
                loading={taskViewLoading}
                disabled={!canManageTasks}
                onPageChange={changeTaskPage}
              />
            )}
          </section>
          <footer className="page-footer">Made for a more focused day <span>✦</span></footer>
        </section>
      </main>

      {projectDialog !== null &&
          projectDialog.mode !== 'delete' && (
            <ProjectForm
              key={projectDialog.project?.id ?? 'create'}
              project={projectDialog.project}
              submitting={projectsMutating}
              error={projectsError}
              onClearError={clearProjectError}
              onSubmit={saveProject}
              onClose={closeProjectDialog}
            />
          )}

        {projectDialog?.mode === 'delete' && (
          <ProjectDeleteDialog
            project={projectDialog.project}
            submitting={projectsMutating}
            error={projectsError}
            onConfirm={confirmProjectDeletion}
            onClose={closeProjectDialog}
          />
        )}

        {taskDialog !== null &&
          taskDialog.mode !== 'delete' && (
            <TaskForm
              key={taskDialog.task?.id ?? 'create'}
              task={taskDialog.task}
              projects={projects}
              selectedProjectId={selectedProjectId}
              submitting={tasksMutating}
              error={taskMutationError}
              onClearError={clearTaskMutationError}
              onSubmit={saveTask}
              onClose={closeTaskDialog}
            />
          )}

        {taskDialog?.mode === 'delete' && (
          <TaskDeleteDialog
            key={taskDialog.task.id}
            task={taskDialog.task}
            submitting={tasksMutating}
            error={taskMutationError}
            onConfirm={confirmTaskDeletion}
            onClose={closeTaskDialog}
          />
        )}
    </div>
  );
}

export default App;
