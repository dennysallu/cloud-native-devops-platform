import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock3,
  Loader2,
  RefreshCw
} from 'lucide-react';

const STAT_CARDS = [
  {
    key: 'total',
    label: 'Total tasks',
    icon: ClipboardList,
    variant: 'total'
  },
  {
    key: 'toDo',
    label: 'To Do',
    icon: Circle,
    variant: 'todo'
  },
  {
    key: 'inProgress',
    label: 'In Progress',
    icon: Clock3,
    variant: 'in-progress'
  },
  {
    key: 'completed',
    label: 'Completed',
    icon: CheckCircle2,
    variant: 'completed'
  }
];

const numberFormatter = new Intl.NumberFormat();

function formatCount(value) {
  return numberFormatter.format(value);
}

export function DashboardStatistics({
  statistics = null,
  loading = false,
  error = null,
  projectName = null,
  onRefresh
}) {
  const available =
    statistics !== null &&
    !loading &&
    !error;

  const scopeName = projectName || 'Workspace';

  const percentage = available
    ? Math.min(
        100,
        Math.max(
          0,
          statistics.completionPercentage
        )
      )
    : 0;

  return (
    <section
      className="dashboard-statistics"
      aria-label="Task statistics"
      aria-busy={loading}
    >
      <div className="dashboard-statistics-header">
        <div>
          <h2>{scopeName} overview</h2>

          <p>
            Task counts across all matching records,
            independent of list filters.
          </p>
        </div>

        <button
          type="button"
          className="dashboard-statistics-refresh"
          aria-label="Refresh statistics"
          disabled={loading || !onRefresh}
          onClick={onRefresh}
        >
          <RefreshCw
            size={16}
            aria-hidden="true"
          />

          <span>Refresh</span>
        </button>
      </div>

      {error && !loading && (
        <div
          className="dashboard-statistics-error"
          role="alert"
        >
          <AlertCircle
            size={20}
            aria-hidden="true"
          />

          <div>
            <strong>
              Unable to load statistics
            </strong>

            <p>
              {error.message ||
                'Statistics are temporarily unavailable.'}
            </p>

            {onRefresh && (
              <button
                type="button"
                className="dashboard-statistics-retry"
                onClick={onRefresh}
              >
                Retry statistics
              </button>
            )}
          </div>
        </div>
      )}

      <div className="dashboard-statistics-grid">
        {STAT_CARDS.map(card => {
          const Icon = card.icon;

          return (
            <div
              key={card.key}
              className={
                `dashboard-statistics-card ` +
                `dashboard-statistics-${card.variant}`
              }
            >
              <div className="dashboard-statistics-card-header">
                <span>{card.label}</span>

                <div className="dashboard-statistics-icon">
                  <Icon
                    size={20}
                    aria-hidden="true"
                  />
                </div>
              </div>

              <strong className="dashboard-statistics-value">
                {available
                  ? formatCount(statistics[card.key])
                  : '—'}
              </strong>
            </div>
          );
        })}
      </div>

      <div className="dashboard-statistics-summary">
        <div className="dashboard-statistics-due">
          <CalendarDays
            size={18}
            aria-hidden="true"
          />

          <span>Outstanding tasks due today</span>

          <strong>
            {available
              ? formatCount(statistics.dueToday)
              : '—'}
          </strong>
        </div>

        <div className="dashboard-statistics-completion">
          <div className="dashboard-statistics-completion-header">
            <span>Overall completion</span>

            <strong>
              {available
                ? `${percentage}%`
                : '—'}
            </strong>
          </div>

          {available ? (
            <div
              className="dashboard-statistics-progress"
              role="progressbar"
              aria-label="Overall task completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentage}
            >
              <div
                className="dashboard-statistics-progress-fill"
                style={{
                  width: `${percentage}%`
                }}
              />
            </div>
          ) : (
            <div
              className="dashboard-statistics-progress"
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {loading && (
        <div
          className="dashboard-statistics-loading"
          role="status"
        >
          <Loader2
            size={16}
            aria-hidden="true"
          />

          <span>Loading statistics...</span>
        </div>
      )}
    </section>
  );
}
