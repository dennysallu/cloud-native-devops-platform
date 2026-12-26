import {
  Filter,
  Search,
  X
} from 'lucide-react';

import {
  TASK_PRIORITIES,
  MAX_SEARCH_LENGTH
} from '../utils/taskFilters.js';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'updated', label: 'Recently updated' },
  { value: 'dueDate', label: 'Due date' },
  { value: 'title', label: 'Title (A-Z)' },
  { value: 'priority', label: 'Highest priority first' }
];

export function TaskFilterControls({
  query = '',
  priority = 'All priorities',
  sort = 'newest',
  view = 'All tasks',
  disabled = false,
  onSearchChange,
  onPriorityChange,
  onSortChange
}) {
  return (
    <div
      className="task-filter-controls"
      role="group"
      aria-label="Task filter controls"
    >
      <label className="search-box">
        <Search size={17} aria-hidden="true" />

        <input
          type="search"
          aria-label="Search tasks"
          placeholder="Search tasks..."
          maxLength={MAX_SEARCH_LENGTH}
          value={query}
          disabled={disabled}
          onChange={event =>
            onSearchChange(event.target.value)
          }
        />

        {query && (
          <button
            type="button"
            aria-label="Clear search"
            disabled={disabled}
            onClick={() => onSearchChange('')}
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </label>

      <div className="task-filter-options">
        <label className="task-filter-field">
          <span>Priority</span>

          <select
            aria-label="Filter by priority"
            value={priority}
            disabled={disabled}
            onChange={event =>
              onPriorityChange(event.target.value)
            }
          >
            {TASK_PRIORITIES.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label className="task-filter-field">
          <span>Sort by</span>

          <select
            aria-label="Sort tasks"
            value={sort}
            disabled={disabled}
            onChange={event =>
              onSortChange(event.target.value)
            }
          >
            {SORT_OPTIONS.map(option => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <span className="filter-indicator">
          <Filter size={15} aria-hidden="true" />
          {view}
        </span>
      </div>
    </div>
  );
}
