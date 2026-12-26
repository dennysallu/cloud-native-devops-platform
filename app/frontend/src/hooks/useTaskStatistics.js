import {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';

import {
  getTaskStatistics
} from '../api/statistics.js';

import {
  getTodayDateString
} from '../utils/dates.js';

// Manage statistics independently of task-list filters
// and pagination.
export function useTaskStatistics({
  projectId = null,
  today = getTodayDateString(),
  enabled = true
} = {}) {
  const scopeKey = JSON.stringify([
    projectId,
    today
  ]);

  const [result, setResult] = useState(null);

  const [loading, setLoading] = useState(true);

  const [failure, setFailure] = useState(null);

  const mountedRef = useRef(false);

  const controllerRef = useRef(null);

  const requestIdRef = useRef(0);

  // Cancel any previously active statistics request.
  const cancelRequest = useCallback(() => {
    requestIdRef.current += 1;

    controllerRef.current?.abort();

    controllerRef.current = null;
  }, []);

  // Retrieve statistics for the requested scope.
  const loadStatistics = useCallback(async () => {
    if (!mountedRef.current || !enabled) {
      return undefined;
    }

    cancelRequest();

    const controller = new AbortController();

    controllerRef.current = controller;

    const requestId = requestIdRef.current;

    setLoading(true);
    setFailure(null);

    const isCurrentRequest = () =>
      mountedRef.current &&
      !controller.signal.aborted &&
      requestIdRef.current === requestId;

    try {
      const statistics = await getTaskStatistics(
        {
          projectId,
          today
        },
        {
          signal: controller.signal
        }
      );

      // Ignore obsolete or cancelled responses.
      if (!isCurrentRequest()) {
        return undefined;
      }

      setResult({
        scopeKey,
        statistics
      });

      return statistics;
    } catch (error) {
      if (!isCurrentRequest()) {
        return undefined;
      }

      // Cancel remaining parallel requests when
      // one statistics request fails.
      controller.abort();

      setFailure({
        scopeKey,
        error
      });

      return undefined;
    } finally {
      // Only the latest request may update loading.
      if (
        mountedRef.current &&
        requestIdRef.current === requestId
      ) {
        controllerRef.current = null;

        setLoading(false);
      }
    }
  }, [
    projectId,
    today,
    scopeKey,
    enabled,
    cancelRequest
  ]);

  // Track component lifecycle and cancel requests
  // when the component is unmounted.
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      cancelRequest();
    };
  }, [cancelRequest]);

  // Retrieve statistics only when this scope is enabled.
  // Clear disabled scopes so reactivation loads fresh data.
  useEffect(() => {
    if (!enabled) {
      cancelRequest();

      setResult(null);
      setFailure(null);
      setLoading(false);

      return;
    }

    void loadStatistics();

    return cancelRequest;
  }, [
    enabled,
    loadStatistics,
    cancelRequest
  ]);

  const scopeMatches =
    enabled &&
    result?.scopeKey === scopeKey;

  const error =
    enabled && failure?.scopeKey === scopeKey
      ? failure.error
      : null;

  const initialized = scopeMatches;

  const dataCurrent =
    scopeMatches &&
    !loading &&
    !error;

  // Never expose statistics belonging to a
  // previously selected project or calendar date.
  const statistics = dataCurrent
    ? result.statistics
    : null;

  const statisticsLoading =
    enabled &&
    (
      loading ||
      (!scopeMatches && !error)
    );

  return {
    statistics,
    initialized,
    dataCurrent,
    loading: statisticsLoading,
    error,
    refreshStatistics: loadStatistics
  };
}
