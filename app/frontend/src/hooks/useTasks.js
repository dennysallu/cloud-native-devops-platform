import {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';

import {
  buildTaskQuery,
  listTasks,
  createTask,
  updateTask,
  deleteTask
} from '../api/tasks.js';

const INITIAL_PAGINATION = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0
};

export function useTasks(filters = {}) {
  // Use a stable query string instead of object identity.
  const queryKey = buildTaskQuery({
    ...filters,
    page: filters.page ?? 1,
    limit: filters.limit ?? 20
  });

  const [tasks, setTasks] = useState([]);

  // Identify the query associated with the loaded records.
  const [resolvedQuery, setResolvedQuery] = useState(null);

  const [pagination, setPagination] = useState(
    INITIAL_PAGINATION
  );

  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);

  const mountedRef = useRef(false);
  const initializedRef = useRef(false);
  const readControllerRef = useRef(null);
  const mutationLockRef = useRef(false);
  const latestQueryRef = useRef(queryKey);
  const queryRevisionRef = useRef(0);

  // Retrieve the latest filtered task list.
  const loadTasks = useCallback(async () => {
    if (!mountedRef.current) return undefined;

    readControllerRef.current?.abort();

    const controller = new AbortController();

    readControllerRef.current = controller;

    const requestedQuery = latestQueryRef.current;
    const requestedRevision = queryRevisionRef.current;

    setLoading(true);
    setError(null);

    try {
      const requestedFilters = Object.fromEntries(
        new URLSearchParams(requestedQuery)
      );

      const result = await listTasks(
        requestedFilters,
        { signal: controller.signal }
      );

      // Ignore obsolete or cancelled responses.
      if (
        !mountedRef.current ||
        controller.signal.aborted ||
        readControllerRef.current !== controller ||
        latestQueryRef.current !== requestedQuery ||
        queryRevisionRef.current !== requestedRevision
      ) {
        return undefined;
      }

      setTasks(result.data);
      setPagination(result.pagination);
      setResolvedQuery(requestedQuery);

      initializedRef.current = true;
      setInitialized(true);

      return result;
    } catch (requestError) {
      if (
        mountedRef.current &&
        !controller.signal.aborted &&
        readControllerRef.current === controller &&
        latestQueryRef.current === requestedQuery &&
        queryRevisionRef.current === requestedRevision
      ) {
        setError(requestError);
      }

      return undefined;
    } finally {
      if (readControllerRef.current === controller) {
        readControllerRef.current = null;

        if (mountedRef.current) {
          setLoading(false);
        }
      }
    }
  }, []);

  // Track component lifecycle.
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      readControllerRef.current?.abort();
      readControllerRef.current = null;
    };
  }, []);

  // Reload tasks when the actual query parameters change.
  useEffect(() => {
    if (latestQueryRef.current !== queryKey) {
      latestQueryRef.current = queryKey;
      queryRevisionRef.current += 1;
    }

    if (mutationLockRef.current) {
      readControllerRef.current?.abort();
      readControllerRef.current = null;
      return;
    }

    void loadTasks();

    return () => {
      readControllerRef.current?.abort();
      readControllerRef.current = null;
    };
  }, [queryKey, loadTasks]);

  // Manual refresh is blocked during mutations.
  const refreshTasks = useCallback(async () => {
    if (
      !mountedRef.current ||
      mutationLockRef.current
    ) {
      return undefined;
    }

    return loadTasks();
  }, [loadTasks]);

  // Reconcile task records using the latest selected filters.
  // If filters change during retrieval, repeat the read
  // with the latest query before releasing the mutation lock.
  const reconcileTasks = useCallback(async () => {
    while (mountedRef.current) {
      const requestedRevision = queryRevisionRef.current;

      await loadTasks();

      if (!mountedRef.current) {
        return;
      }

      if (queryRevisionRef.current === requestedRevision) {
        return;
      }
    }
  }, [loadTasks]);

  // Execute one mutation at a time.
  const runMutation = useCallback(async (operation) => {
    if (
      !mountedRef.current ||
      !initializedRef.current ||
      mutationLockRef.current
    ) {
      return undefined;
    }

    mutationLockRef.current = true;

    // Prevent an older read from overwriting newer data.
    readControllerRef.current?.abort();
    readControllerRef.current = null;

    setLoading(false);
    setMutating(true);
    setMutationError(null);

    try {
      const result = await operation();

      // Reload from the server after a confirmed mutation.
      // The latest filters are used, including changes
      // made while the mutation was in progress.
      if (mountedRef.current) {
        await reconcileTasks();
      }

      return result;
    } catch (requestError) {
      if (mountedRef.current) {
        setMutationError(requestError);

        // Reconcile the list even if the mutation fails.
        await reconcileTasks();
      }

      throw requestError;
    } finally {
      mutationLockRef.current = false;

      if (mountedRef.current) {
        setMutating(false);
      }
    }
  }, [reconcileTasks]);

  const addTask = useCallback(
    (data) => runMutation(
      () => createTask(data)
    ),
    [runMutation]
  );

  const editTask = useCallback(
    (id, data) => runMutation(
      () => updateTask(id, data)
    ),
    [runMutation]
  );

  const removeTask = useCallback(
    (id) => runMutation(
      () => deleteTask(id)
    ),
    [runMutation]
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const clearMutationError = useCallback(() => {
    setMutationError(null);
  }, []);

  // Previously loaded records must not be treated as
  // current while a different query is being requested.
  const dataCurrent =
    initialized &&
    resolvedQuery === queryKey &&
    !loading &&
    !error;

  return {
    tasks,
    pagination,
    initialized,
    dataCurrent,
    loading,
    mutating,
    error,
    mutationError,
    refreshTasks,
    addTask,
    editTask,
    removeTask,
    clearError,
    clearMutationError
  };
}
