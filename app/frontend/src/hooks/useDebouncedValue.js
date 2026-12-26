import {
  useEffect,
  useState
} from 'react';

export const DEFAULT_DEBOUNCE_DELAY = 300;

// Delay value updates until the input has settled.
export function useDebouncedValue(
  value,
  delay = DEFAULT_DEBOUNCE_DELAY
) {
  const [debouncedValue, setDebouncedValue] =
    useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    // Cancel the previous timer when the value changes
    // or when the component unmounts.
    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}
