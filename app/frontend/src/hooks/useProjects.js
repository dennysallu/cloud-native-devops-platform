import {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';

import {
  listProjects,
  createProject,
  updateProject,
  deleteProject
} from '../api/projects.js';

export function useProjects() {
  const [projects, setProjects] = useState([]);
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState(null);

  const mountedRef = useRef(false);
  const initializedRef = useRef(false);
  const readControllerRef = useRef(null);
  const mutationLockRef = useRef(false);

  // Retrieve the latest projects from the backend.
  const refreshProjects = useCallback(async () => {
    if (!mountedRef.current || mutationLockRef.current) {
      return;
    }

    // Cancel any previous project-list request.
    readControllerRef.current?.abort();

    const controller = new AbortController();

    readControllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const data = await listProjects({
        signal: controller.signal
      });

      if (
        mountedRef.current &&
        !controller.signal.aborted
      ) {
        setProjects(data);

        // An empty project list is also a successful result.
        initializedRef.current = true;
        setInitialized(true);
      }

      return data;
    } catch (requestError) {
      if (
        mountedRef.current &&
        !controller.signal.aborted
      ) {
        setError(requestError);
      }
    } finally {
      if (readControllerRef.current === controller) {
        readControllerRef.current = null;

        if (mountedRef.current) {
          setLoading(false);
        }
      }
    }
  }, []);

  // Load projects when the hook is first mounted.
  useEffect(() => {
    mountedRef.current = true;

    refreshProjects();

    return () => {
      mountedRef.current = false;
      readControllerRef.current?.abort();
      readControllerRef.current = null;
    };
  }, [refreshProjects]);

  // Execute one project mutation at a time.
  const runMutation = useCallback(async (
    operation,
    applyResult
  ) => {
    if (
      !mountedRef.current ||
      !initializedRef.current ||
      mutationLockRef.current
    ) {
      return undefined;
    }

    mutationLockRef.current = true;

    // Prevent an older read response from replacing
    // the state after a successful mutation.
    readControllerRef.current?.abort();
    readControllerRef.current = null;

    setLoading(false);
    setMutating(true);
    setError(null);

    try {
      const result = await operation();

      if (mountedRef.current) {
        setProjects(current =>
          applyResult(current, result)
        );
      }

      return result;
    } catch (requestError) {
      if (mountedRef.current) {
        setError(requestError);
      }

      throw requestError;
    } finally {
      mutationLockRef.current = false;

      if (mountedRef.current) {
        setMutating(false);
      }
    }
  }, []);

  // Create a project and add the confirmed record.
  const addProject = useCallback(data =>
    runMutation(
      () => createProject(data),
      (current, created) => [
        ...current.filter(
          project => project.id !== created.id
        ),
        created
      ].sort((a, b) => a.id - b.id)
    ),
    [runMutation]
  );

  // Replace the existing record after a successful update.
  const editProject = useCallback((id, data) =>
    runMutation(
      () => updateProject(id, data),
      (current, updated) => current.map(
        project => project.id === updated.id
          ? updated
          : project
      )
    ),
    [runMutation]
  );

  // Remove a project only after the backend confirms deletion.
  const removeProject = useCallback(id =>
    runMutation(
      () => deleteProject(id),
      current => current.filter(
        project => project.id !== id
      )
    ),
    [runMutation]
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    projects,
    initialized,
    loading,
    mutating,
    error,
    refreshProjects,
    addProject,
    editProject,
    removeProject,
    clearError
  };
}
