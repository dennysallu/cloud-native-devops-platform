import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  act,
  renderHook
} from '@testing-library/react';

import {
  DEFAULT_DEBOUNCE_DELAY,
  useDebouncedValue
} from '../../src/hooks/useDebouncedValue.js';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

function advanceTime(milliseconds) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

describe('useDebouncedValue', () => {
  it('uses a default delay of 300 milliseconds', () => {
    expect(DEFAULT_DEBOUNCE_DELAY).toBe(300);
  });

  it('returns the initial value immediately', () => {
    const { result } = renderHook(() =>
      useDebouncedValue('initial')
    );

    expect(result.current).toBe('initial');
  });

  it('retains the previous value before the delay', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value),
      {
        initialProps: { value: '' }
      }
    );

    rerender({ value: 'deployment' });

    advanceTime(299);

    expect(result.current).toBe('');
  });

  it('updates the value after the default delay', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value),
      {
        initialProps: { value: '' }
      }
    );

    rerender({ value: 'deployment' });

    advanceTime(300);

    expect(result.current).toBe('deployment');
  });

  it('cancels previous updates during rapid typing', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value),
      {
        initialProps: { value: '' }
      }
    );

    rerender({ value: 'd' });
    advanceTime(100);

    rerender({ value: 'de' });
    advanceTime(100);

    rerender({ value: 'deploy' });
    advanceTime(299);

    expect(result.current).toBe('');

    advanceTime(1);

    expect(result.current).toBe('deploy');
  });

  it('supports a custom debounce delay', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 500),
      {
        initialProps: { value: 'old' }
      }
    );

    rerender({ value: 'new' });

    advanceTime(499);

    expect(result.current).toBe('old');

    advanceTime(1);

    expect(result.current).toBe('new');
  });

  it('reschedules the update when the delay changes', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) =>
        useDebouncedValue(value, delay),
      {
        initialProps: {
          value: 'old',
          delay: 300
        }
      }
    );

    rerender({
      value: 'new',
      delay: 300
    });

    advanceTime(100);

    rerender({
      value: 'new',
      delay: 500
    });

    advanceTime(499);

    expect(result.current).toBe('old');

    advanceTime(1);

    expect(result.current).toBe('new');
  });

  it('supports clearing the search value', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value),
      {
        initialProps: {
          value: 'deployment'
        }
      }
    );

    rerender({ value: '' });

    advanceTime(300);

    expect(result.current).toBe('');
  });

  it('supports non-string values', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value),
      {
        initialProps: { value: 1 }
      }
    );

    rerender({ value: 2 });

    advanceTime(300);

    expect(result.current).toBe(2);
  });

  it('clears pending timers when unmounted', () => {
    const { rerender, unmount } = renderHook(
      ({ value }) => useDebouncedValue(value),
      {
        initialProps: { value: '' }
      }
    );

    rerender({ value: 'deployment' });

    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
